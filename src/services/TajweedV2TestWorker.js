/**
 * TajweedV2TestWorker.js — Standalone Superadmin Sandbox Worker for testing
 * Hisnlabs/tajweed-v2 (via quran-program/practice-listener-models ONNX) without
 * modifying or affecting the production Wav2Vec2 AudioAnalysisWorker.
 *
 * Pipeline:
 *  1. Configure onnxruntime-web/wasm locally (numThreads = 1, proxy = false,
 *     local bundled .wasm URL via Vite ?url asset — zero CDN requests).
 *  2. Fetch + Cache API store config.json and model-int8-matmul.onnx
 *     (primary: quran-program/practice-listener-models; fallback: 4msar/tilawah-models).
 *  3. Preprocess 16 kHz mono Float32 audio:
 *       - Pad 0.4s (6,400 zero samples) at both ends
 *       - Whisper-compatible 80-bin log-mel spectrogram:
 *           n_fft = 400, hop_length = 160, periodic Hann window, center reflect pad,
 *           Slaney 80 mel filterbank (0..8000 Hz, slaney norm & scale),
 *           log10(max(1e-10, S)), clamp to max - 8.0, (x + 4.0) / 4.0,
 *           even frame count <= 3000.
 *  4. Run ONNX Runtime Web inference with BOTH:
 *       - mel: float32 [1, 80, frames]
 *       - riwaya: int64 [1] = BigInt64Array([0n]) (Hafs)
 *  5. CTC greedy decode logprobs [1, frames/2, V]:
 *       - id === 0 is CTC blank
 *       - id k >= 1 maps to config.phonemes[k - 1]
 *       - Collapse consecutive duplicate IDs before stripping blanks
 */

import * as ort from 'onnxruntime-web/wasm';
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';

const CACHE_NAME = 'tajweed-v2-sandbox-v1';
const SAMPLE_RATE = 16000;
const EDGE_SILENCE_SAMPLES = Math.round(0.4 * SAMPLE_RATE); // 6400 samples = 0.4s
const N_FFT = 400;
const HOP_LENGTH = 160;
const N_MELS = 80;
const MAX_MEL_FRAMES = 3000;

const MODEL_CANDIDATES = [
  {
    name: 'quran-program/practice-listener-models (tajweed-v2)',
    configUrl:
      'https://huggingface.co/quran-program/practice-listener-models/resolve/main/tajweed-v2/config.json',
    modelUrl:
      'https://huggingface.co/quran-program/practice-listener-models/resolve/main/tajweed-v2/model-int8-matmul.onnx',
  },
  {
    name: '4msar/tilawah-models (tajweed fallback)',
    configUrl:
      'https://huggingface.co/4msar/tilawah-models/resolve/main/tajweed/config.json',
    modelUrl:
      'https://huggingface.co/4msar/tilawah-models/resolve/main/tajweed/model-int8.onnx',
  },
];

// Configure ONNX Runtime WASM for single-threaded local execution (no COOP/COEP or CDN needed)
function configureOrtWasm() {
  if (ort.env?.wasm) {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.wasm.simd = true;
    const resolvedWasmUrl = new URL(ortWasmUrl, self.location.origin).href;
    ort.env.wasm.wasmPaths = { wasm: resolvedWasmUrl };
  }
}

let enginePromise = null;

// Precomputed Whisper DSP tables (built lazily once inside the worker)
let cachedHannWindow = null;
let cachedDftCos = null;
let cachedDftSin = null;
let cachedSlaneyFilters = null;

function getPeriodicHannWindow(length = N_FFT) {
  if (cachedHannWindow) return cachedHannWindow;
  const win = new Float64Array(length);
  const factor = (2 * Math.PI) / length; // periodic: divide by M, not M - 1
  for (let i = 0; i < length; i++) {
    win[i] = 0.5 - 0.5 * Math.cos(i * factor);
  }
  cachedHannWindow = win;
  return win;
}

function getDftTables(nFft = N_FFT) {
  if (cachedDftCos && cachedDftSin) {
    return { cosTable: cachedDftCos, sinTable: cachedDftSin };
  }
  const numBins = Math.floor(nFft / 2) + 1; // 201
  const cosTable = new Float64Array(numBins * nFft);
  const sinTable = new Float64Array(numBins * nFft);
  const baseAngle = (-2 * Math.PI) / nFft;

  for (let k = 0; k < numBins; k++) {
    const rowOffset = k * nFft;
    for (let n = 0; n < nFft; n++) {
      const angle = baseAngle * k * n;
      cosTable[rowOffset + n] = Math.cos(angle);
      sinTable[rowOffset + n] = Math.sin(angle);
    }
  }

  cachedDftCos = cosTable;
  cachedDftSin = sinTable;
  return { cosTable, sinTable };
}

function hertzToMelSlaney(freq) {
  const minLogHertz = 1000;
  const minLogMel = 15;
  const logStep = 27 / Math.log(6.4);
  return freq >= minLogHertz
    ? minLogMel + Math.log(freq / minLogHertz) * logStep
    : (3 * freq) / 200;
}

function melToHertzSlaney(mel) {
  const minLogHertz = 1000;
  const minLogMel = 15;
  const logStep = Math.log(6.4) / 27;
  return mel >= minLogMel
    ? minLogHertz * Math.exp(logStep * (mel - minLogMel))
    : (200 * mel) / 3;
}

function getWhisperSlaneyMelFilters(
  numFreqBins = Math.floor(N_FFT / 2) + 1,
  numMels = N_MELS,
  minFreq = 0,
  maxFreq = 8000,
  sampleRate = SAMPLE_RATE
) {
  if (cachedSlaneyFilters) return cachedSlaneyFilters;

  const melMin = hertzToMelSlaney(minFreq);
  const melMax = hertzToMelSlaney(maxFreq);
  const numPoints = numMels + 2;
  const filterFreqs = new Float64Array(numPoints);
  const melStep = (melMax - melMin) / (numPoints - 1);

  for (let i = 0; i < numPoints; i++) {
    filterFreqs[i] = melToHertzSlaney(melMin + melStep * i);
  }

  const fftFreqs = new Float64Array(numFreqBins);
  const hzMax = Math.floor(sampleRate / 2);
  const hzStep = hzMax / (numFreqBins - 1);
  for (let j = 0; j < numFreqBins; j++) {
    fftFreqs[j] = hzStep * j;
  }

  const filterDiff = new Float64Array(numPoints - 1);
  for (let i = 0; i < numPoints - 1; i++) {
    filterDiff[i] = filterFreqs[i + 1] - filterFreqs[i];
  }

  // Flat [numMels * numFreqBins] Float64Array with Slaney energy normalization
  const filters = new Float64Array(numMels * numFreqBins);
  for (let m = 0; m < numMels; m++) {
    const fLow = filterFreqs[m];
    const fCenter = filterFreqs[m + 1];
    const fHigh = filterFreqs[m + 2];
    const enorm = 2 / (fHigh - fLow);
    const rowOffset = m * numFreqBins;

    for (let k = 0; k < numFreqBins; k++) {
      const f = fftFreqs[k];
      const down = (f - fLow) / filterDiff[m];
      const up = (fHigh - f) / filterDiff[m + 1];
      const tri = Math.max(0, Math.min(down, up));
      filters[rowOffset + k] = tri * enorm;
    }
  }

  cachedSlaneyFilters = filters;
  return filters;
}

function reflectIndex(idx, maxIdx) {
  if (maxIdx <= 0) return 0;
  let pos = idx;
  while (pos < 0 || pos > maxIdx) {
    if (pos < 0) pos = -pos;
    if (pos > maxIdx) pos = 2 * maxIdx - pos;
  }
  return pos;
}

function padReflectCenter(signal, padLen) {
  const len = signal.length;
  const maxIdx = len - 1;
  const out = new Float32Array(len + 2 * padLen);
  out.set(signal, padLen);

  for (let i = 1; i <= padLen; i++) {
    out[padLen - i] = signal[reflectIndex(i, maxIdx)];
    out[padLen + maxIdx + i] = signal[reflectIndex(maxIdx - i, maxIdx)];
  }
  return out;
}

/**
 * Computes Whisper-compatible 80-bin log-mel spectrogram:
 *  - Pads 0.4s (6,400 samples) of digital silence on both ends
 *  - Reflect-pads n_fft // 2 (200 samples) on both ends (STFT center=True)
 *  - Computes floor(paddedAudio.length / 160) frames (dropping trailing frame like Whisper),
 *    clamped <= 3000 and trimmed cleanly to an even number of frames
 *  - Output Float32Array shape [1, 80, numFrames] (mel-major order: m * numFrames + t)
 */
function computeWhisperLogMel(raw16kMono) {
  // 1. Pad 0.4s silence on both ends
  const silencePadded = new Float32Array(raw16kMono.length + 2 * EDGE_SILENCE_SAMPLES);
  silencePadded.set(raw16kMono, EDGE_SILENCE_SAMPLES);

  // Whisper keeps floor(length / hop_length) frames (dropping final frame), clamped <= 3000 & even
  let numFrames = Math.min(Math.floor(silencePadded.length / HOP_LENGTH), MAX_MEL_FRAMES);
  numFrames -= numFrames % 2;
  if (numFrames < 2) {
    numFrames = 2;
  }

  // 2. Reflect-pad for centered STFT
  const centerPad = Math.floor(N_FFT / 2); // 200
  const stftSignal = padReflectCenter(silencePadded, centerPad);

  const win = getPeriodicHannWindow(N_FFT);
  const { cosTable, sinTable } = getDftTables(N_FFT);
  const melFilters = getWhisperSlaneyMelFilters();
  const numBins = Math.floor(N_FFT / 2) + 1; // 201

  // Output tensor data in [80, numFrames] layout
  const melSpec = new Float32Array(N_MELS * numFrames);
  const windowed = new Float64Array(N_FFT);
  const powerSpectrum = new Float64Array(numBins);

  for (let t = 0; t < numFrames; t++) {
    const frameStart = t * HOP_LENGTH;
    for (let n = 0; n < N_FFT; n++) {
      const s = frameStart + n < stftSignal.length ? stftSignal[frameStart + n] : 0;
      windowed[n] = s * win[n];
    }

    // Power spectrum |STFT|^2 for frequency bins 0..200
    for (let k = 0; k < numBins; k++) {
      const rowOffset = k * N_FFT;
      let re = 0;
      let im = 0;
      for (let n = 0; n < N_FFT; n++) {
        const w = windowed[n];
        re += w * cosTable[rowOffset + n];
        im += w * sinTable[rowOffset + n];
      }
      powerSpectrum[k] = re * re + im * im;
    }

    // Project onto 80 Slaney mel filters -> store directly into melSpec[m * numFrames + t]
    for (let m = 0; m < N_MELS; m++) {
      const fOffset = m * numBins;
      let energy = 0;
      for (let k = 0; k < numBins; k++) {
        energy += melFilters[fOffset + k] * powerSpectrum[k];
      }
      melSpec[m * numFrames + t] = Math.log10(Math.max(1e-10, energy));
    }
  }

  // 3. Whisper log10 dynamic-range clamp & affine normalization
  let logMax = -Infinity;
  for (let i = 0; i < melSpec.length; i++) {
    if (melSpec[i] > logMax) logMax = melSpec[i];
  }
  const threshold = logMax - 8.0;
  for (let i = 0; i < melSpec.length; i++) {
    const clamped = melSpec[i] < threshold ? threshold : melSpec[i];
    melSpec[i] = (clamped + 4.0) / 4.0;
  }

  return { melData: melSpec, numFrames };
}

function postStatus(message, extra = {}) {
  self.postMessage({ type: 'tajweed-progress', message, ...extra });
}

async function fetchWithCacheBytes(url, label, { asJson = false } = {}) {
  let cache = null;
  if (typeof caches !== 'undefined') {
    try {
      cache = await caches.open(CACHE_NAME);
      const cachedRes = await cache.match(url);
      if (cachedRes) {
        postStatus(`Loaded cached ${label}`);
        return asJson ? await cachedRes.json() : new Uint8Array(await cachedRes.arrayBuffer());
      }
    } catch {
      // Cache unavailable — continue with direct fetch
    }
  }

  postStatus(`Downloading ${label}...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${label} (${url})`);
  }

  const contentLength = Number(res.headers.get('content-length') || 0);
  let bytes;

  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks = [];
    let loaded = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      if (!asJson && contentLength > 0) {
        const pct = Math.min(99, Math.round((loaded / contentLength) * 100));
        const loadedMb = (loaded / (1024 * 1024)).toFixed(1);
        const totalMb = (contentLength / (1024 * 1024)).toFixed(1);
        postStatus(`Downloading ${label}: ${loadedMb} / ${totalMb} MB (${pct}%)`, { progress: pct });
      }
    }

    bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    chunks.length = 0;
  } else {
    const ab = await res.arrayBuffer();
    bytes = new Uint8Array(ab);
  }

  if (cache) {
    try {
      await cache.put(
        url,
        new Response(bytes, {
          status: 200,
          headers: {
            'Content-Type': asJson ? 'application/json' : 'application/octet-stream',
          },
        })
      );
    } catch {
      // Cache quota full or opaque error — non-fatal
    }
  }

  if (asJson) {
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  return bytes;
}

async function getTajweedEngine() {
  if (enginePromise) return enginePromise;

  enginePromise = (async () => {
    configureOrtWasm();
    const attemptErrors = [];

    for (const candidate of MODEL_CANDIDATES) {
      try {
        postStatus(`Checking ${candidate.name}...`);
        const config = await fetchWithCacheBytes(candidate.configUrl, `${candidate.name} config.json`, {
          asJson: true,
        });
        const modelBytes = await fetchWithCacheBytes(candidate.modelUrl, `${candidate.name} model.onnx`, {
          asJson: false,
        });

        postStatus(`Initializing ONNX session for ${candidate.name}...`);
        const session = await ort.InferenceSession.create(modelBytes, {
          executionProviders: ['wasm'],
        });

        return {
          session,
          config,
          modelSource: candidate.name,
          modelUrl: candidate.modelUrl,
          configUrl: candidate.configUrl,
        };
      } catch (err) {
        const msg = err?.message || String(err);
        console.warn(`[TajweedV2TestWorker] Failed ${candidate.name}:`, msg);
        attemptErrors.push(`${candidate.name}: ${msg}`);
      }
    }

    enginePromise = null;
    throw new Error(`All tajweed-v2 model sources failed:\n${attemptErrors.join('\n')}`);
  })();

  return enginePromise;
}

const CONFUSION_GROUPS = {
  'ح': ['ح', 'ه'],
  'ه': ['ح', 'ه'],
  'غ': ['غ', 'خ'],
  'خ': ['غ', 'خ'],
  'ض': ['ض', 'د', 'ذ'],
  'د': ['ض', 'د', 'ذ'],
  'ذ': ['ض', 'د', 'ذ', 'ظ'],
  'ظ': ['ظ', 'ذ'],
  'ع': ['ع', 'ء'],
  'ء': ['ع', 'ء'],
  'ق': ['ق', 'ك'],
  'ك': ['ق', 'ك'],
  'ص': ['ص', 'س'],
  'س': ['ص', 'س'],
  'ط': ['ط', 'ت'],
  'ت': ['ط', 'ت'],
  'َ': ['َ', 'ُ', 'ِ'],
  'ُ': ['َ', 'ُ', 'ِ'],
  'ِ': ['َ', 'ُ', 'ِ'],
};

function computeFrameSoftmax(data, offset, vocabSize) {
  let maxLogit = data[offset];
  for (let v = 1; v < vocabSize; v++) {
    if (data[offset + v] > maxLogit) maxLogit = data[offset + v];
  }
  const probs = new Float32Array(vocabSize);
  let sumExp = 0;
  for (let v = 0; v < vocabSize; v++) {
    const e = Math.exp(data[offset + v] - maxLogit);
    probs[v] = e;
    sumExp += e;
  }
  if (sumExp > 0) {
    for (let v = 0; v < vocabSize; v++) {
      probs[v] /= sumExp;
    }
  }
  return probs;
}

/**
 * Strict CTC greedy decode with per-token softmax probabilities & runner-up inspection:
 *  - logprobs shape: [1, outFrames, vocabSize]
 *  - id === 0 is blank
 *  - id k >= 1 maps to phonemes[k - 1]
 *  - Collapses consecutive duplicate IDs across frames BEFORE removing blanks
 *  - Computes softmax at each token's peak frame (plus peak non-blank probability if close)
 */
function decodeTajweedLogprobs(logprobsTensor, phonemes = []) {
  const dims = logprobsTensor?.dims || [];
  const data = logprobsTensor?.data;
  if (!data || dims.length < 3) {
    return { text: '', spacedTokens: '', tokens: [], tokenDetails: [], outFrames: 0, vocabSize: 0 };
  }

  const outFrames = dims[1];
  const vocabSize = dims[2];

  const phonemeToId = {};
  for (let i = 0; i < phonemes.length; i++) {
    phonemeToId[String(phonemes[i])] = i + 1;
  }

  // Group consecutive frames with identical argmax ID before stripping blanks
  const runs = [];
  let prevId = -1;
  let curStart = 0;
  let curPeakFrame = 0;
  let curPeakVal = -Infinity;

  for (let t = 0; t < outFrames; t++) {
    const offset = t * vocabSize;
    let bestId = 0;
    let bestVal = data[offset];

    for (let v = 1; v < vocabSize; v++) {
      const val = data[offset + v];
      if (val > bestVal) {
        bestVal = val;
        bestId = v;
      }
    }

    if (bestId !== prevId) {
      if (prevId > 0) {
        runs.push({ id: prevId, startFrame: curStart, endFrame: t - 1, peakFrame: curPeakFrame });
      }
      prevId = bestId;
      curStart = t;
      curPeakFrame = t;
      curPeakVal = bestVal;
    } else if (bestId > 0 && bestVal > curPeakVal) {
      curPeakVal = bestVal;
      curPeakFrame = t;
    }
  }
  if (prevId > 0) {
    runs.push({ id: prevId, startFrame: curStart, endFrame: outFrames - 1, peakFrame: curPeakFrame });
  }

  const tokens = [];
  const tokenDetails = [];

  for (let idx = 0; idx < runs.length; idx++) {
    const run = runs[idx];
    const phoneme = phonemes[run.id - 1];
    if (phoneme === undefined || phoneme === null) continue;

    const tokenStr = String(phoneme);
    tokens.push(tokenStr);

    // Compute exact softmax across the peak frame + capture max non-blank runner-up over run
    const peakOffset = run.peakFrame * vocabSize;
    const probs = computeFrameSoftmax(data, peakOffset, vocabSize);
    const top1Pct = Math.round(probs[run.id] * 100);

    // Find top-2 non-blank runner-up at peak frame
    let bestR2Id = -1;
    let bestR2Prob = 0;
    for (let v = 1; v < vocabSize; v++) {
      if (v === run.id) continue;
      if (probs[v] > bestR2Prob) {
        bestR2Prob = probs[v];
        bestR2Id = v;
      }
    }

    const runnerUpPct = Math.round(bestR2Prob * 100);
    const runnerUpToken = bestR2Id > 0 && phonemes[bestR2Id - 1] !== undefined ? String(phonemes[bestR2Id - 1]) : null;

    // Collect explicit confusion-partner probabilities (e.g. ح vs هـ, غ vs خ, ض vs د/ذ, vowels َ/ُ/ِ)
    const groupChars = CONFUSION_GROUPS[tokenStr] || null;
    const peers = [];
    if (groupChars) {
      for (const peerChar of groupChars) {
        if (peerChar === tokenStr) continue;
        const peerId = phonemeToId[peerChar];
        if (!peerId || peerId >= vocabSize) continue;
        // Take max softmax across the token's active frames so brief secondary cues aren't missed
        let maxPeerProb = probs[peerId];
        for (let tf = run.startFrame; tf <= run.endFrame; tf++) {
          const tfProbs = tf === run.peakFrame ? probs : computeFrameSoftmax(data, tf * vocabSize, vocabSize);
          if (tfProbs[peerId] > maxPeerProb) maxPeerProb = tfProbs[peerId];
        }
        peers.push({ token: peerChar, pct: Math.round(maxPeerProb * 100) });
      }
    }

    // Also attach runner-up if >= 5% and not already listed in peers
    if (runnerUpToken && runnerUpPct >= 5 && !peers.some(p => p.token === runnerUpToken)) {
      peers.push({ token: runnerUpToken, pct: runnerUpPct });
    }

    tokenDetails.push({
      index: tokens.length - 1,
      token: tokenStr,
      prevToken: tokens.length >= 2 ? tokens[tokens.length - 2] : '',
      top1Pct,
      runnerUp: runnerUpPct >= 5 && runnerUpToken ? { token: runnerUpToken, pct: runnerUpPct } : null,
      peers,
    });
  }

  const text = tokens.join('').replace(/\s+/g, ' ').trim();
  const spacedTokens = tokens.join(' · ');

  return { text, spacedTokens, tokens, tokenDetails, outFrames, vocabSize };
}

self.addEventListener('message', async (event) => {
  const { type, requestId, audioData } = event.data || {};

  if (type === 'warmup') {
    try {
      const engine = await getTajweedEngine();
      self.postMessage({
        type: 'ready',
        requestId,
        modelSource: engine.modelSource,
        phonemes: engine.config?.phonemes || [],
        riwayat: engine.config?.riwayat || [],
        inputNames: engine.session.inputNames || [],
        outputNames: engine.session.outputNames || [],
      });
    } catch (err) {
      self.postMessage({
        type: 'error',
        requestId,
        error: err?.message || 'tajweed-v2 initialization failed',
      });
    }
    return;
  }

  if (type === 'transcribe') {
    try {
      const engine = await getTajweedEngine();
      const t0 = performance.now();

      const samples =
        audioData instanceof Float32Array ? audioData : new Float32Array(audioData || []);

      if (samples.length === 0) {
        self.postMessage({
          type: 'result',
          requestId,
          text: '',
          spacedTokens: '',
          tokens: [],
          tokenDetails: [],
          inferenceMs: 0,
          melFrames: 0,
          outFrames: 0,
          modelSource: engine.modelSource,
          phonemes: engine.config?.phonemes || [],
          riwayat: engine.config?.riwayat || [],
        });
        return;
      }

      const { melData, numFrames } = computeWhisperLogMel(samples);

      const { session, config } = engine;
      const feeds = {};
      const melInputName = session.inputNames.includes('mel') ? 'mel' : session.inputNames[0];
      feeds[melInputName] = new ort.Tensor('float32', melData, [1, N_MELS, numFrames]);

      if (session.inputNames.includes('riwaya')) {
        // Index 0 = Hafs in config.riwayat
        feeds.riwaya = new ort.Tensor('int64', new BigInt64Array([0n]), [1]);
      }

      let outputs = null;
      let decoded;
      try {
        outputs = await session.run(feeds);
        const outputName = session.outputNames.includes('logprobs')
          ? 'logprobs'
          : session.outputNames[0];
        const logprobsTensor = outputs[outputName];
        decoded = decodeTajweedLogprobs(logprobsTensor, config?.phonemes || []);
      } finally {
        for (const tensor of Object.values(feeds)) {
          try {
            tensor?.dispose?.();
          } catch {
            // Ignore disposal errors
          }
        }
        if (outputs) {
          for (const tensor of Object.values(outputs)) {
            try {
              tensor?.dispose?.();
            } catch {
              // Ignore disposal errors
            }
          }
        }
      }

      const inferenceMs = Math.round(performance.now() - t0);

      self.postMessage({
        type: 'result',
        requestId,
        text: decoded.text,
        spacedTokens: decoded.spacedTokens,
        tokens: decoded.tokens,
        tokenDetails: decoded.tokenDetails,
        inferenceMs,
        melFrames: numFrames,
        outFrames: decoded.outFrames,
        vocabSize: decoded.vocabSize,
        modelSource: engine.modelSource,
        phonemes: config?.phonemes || [],
        riwayat: config?.riwayat || [],
      });
    } catch (err) {
      self.postMessage({
        type: 'error',
        requestId,
        error: err?.message || 'tajweed-v2 inference failed',
      });
    }
  }
});

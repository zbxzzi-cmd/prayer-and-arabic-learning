/**
 * AudioAnalysisService — Phoneme/letter-level Arabic pronunciation & Tajweed evaluator.
 *
 * Architecture:
 *  1. Resamples both user and teacher audio to 16,000 Hz mono & trims leading/trailing silence (RMS).
 *  2. Extracts 13-band MFCCs + Cepstral Mean Normalization + Dynamic Time Warping (DTW).
 *  3. Runs a lazy Web Worker (AudioAnalysisWorker.js) with an ONNX Arabic Wav2Vec2 CTC model
 *     (no auto-correcting LM) to capture raw consonant swaps (ح/هـ, ع/أ, ق/ك, ص/س, ض/د, ط/ت, ظ/ذ, Sun-Letter ال).
 *  4. Smart Mobile/iOS Fallback: Attempts Worker init inside try/catch (without rejecting undefined
 *     navigator.deviceMemory) and falls back cleanly to MFCC+DTW (+ Web Speech API when supported) on failure.
 *  5. Missing-Reference Safety: Grades using Wav2Vec2 phoneme alignment if teacher reference audio is absent.
 *  6. Fair 80% Pass Bar & precision coaching triggered by actual detected mistakes.
 */

import { buildTajweedTarget, evaluateTajweedRecognized } from '../utils/tajweedTargets.js';

const TARGET_SAMPLE_RATE = 16000;
const WORKER_TIMEOUT_MS = 120000; // Allow up to 120s for first-time ONNX model download/cache
const WAV2VEC_IDLE_TIMEOUT_MS = 30000; // Unload 95 MB Wav2Vec2 q4 after 30s idle on mobile/iOS

let workerInstance = null;
let workerFailed = false;
let pendingRequests = new Map();
let reqCounter = 0;
let wav2vecIdleTimer = null;

// Primary Arabic Tajweed phoneme worker (tajweed-v2, 25.9 MB, plain WASM)
let tajweedWorkerInstance = null;
let tajweedPendingRequests = new Map();
let tajweedReqCounter = 0;
const TAJWEED_WORKER_TIMEOUT_MS = 180000;

function clearWav2VecIdleTimer() {
  if (wav2vecIdleTimer) {
    clearTimeout(wav2vecIdleTimer);
    wav2vecIdleTimer = null;
  }
}

export function unloadWav2Vec2Worker() {
  clearWav2VecIdleTimer();
  if (!workerInstance) return;
  for (const [id, pending] of pendingRequests) {
    clearTimeout(pending.timer);
    pending.reject(new Error('Wav2Vec2 worker unloaded'));
    pendingRequests.delete(id);
  }
  try {
    workerInstance.terminate();
  } catch {
    // Ignore terminate error
  }
  workerInstance = null;
}

function scheduleWav2VecIdleUnload() {
  clearWav2VecIdleTimer();
  wav2vecIdleTimer = setTimeout(() => {
    // Only auto-unload when idle (zero active jobs) to protect iOS Safari Jetsam RAM
    if (pendingRequests.size === 0) {
      unloadWav2Vec2Worker();
    }
  }, WAV2VEC_IDLE_TIMEOUT_MS);
}

function getOrCreateTajweedWorker() {
  if (tajweedWorkerInstance) return tajweedWorkerInstance;

  const worker = new Worker(
    new URL('./TajweedV2TestWorker.js', import.meta.url),
    { type: 'module' }
  );

  worker.onmessage = (event) => {
    const msg = event.data || {};
    if (msg.type === 'tajweed-progress') {
      window.dispatchEvent(new CustomEvent('tajweed-v2-progress', { detail: msg }));
      window.dispatchEvent(
        new CustomEvent('asr-model-progress', {
          detail: {
            status: 'downloading',
            file: 'tajweed-v2',
            progress: typeof msg.progress === 'number' ? msg.progress : 0,
            message: msg.message || '',
          },
        })
      );
      return;
    }

    const pending = tajweedPendingRequests.get(msg.requestId);
    if (!pending) return;
    tajweedPendingRequests.delete(msg.requestId);
    clearTimeout(pending.timer);

    if (msg.type === 'error') {
      pending.reject(new Error(msg.error || 'tajweed-v2 worker error'));
    } else {
      pending.resolve(msg);
    }
  };

  worker.onerror = (err) => {
    const detail =
      err?.error?.message ||
      err?.message ||
      (err?.filename ? `${err.filename}:${err.lineno || 0}` : '');
    const errMsg = detail
      ? `tajweed-v2 worker failed: ${detail}`
      : 'tajweed-v2 worker crashed or failed to load';
    for (const [, pending] of tajweedPendingRequests) {
      clearTimeout(pending.timer);
      pending.reject(new Error(errMsg));
    }
    tajweedPendingRequests.clear();
    try {
      worker.terminate();
    } catch {
      // Ignore
    }
    tajweedWorkerInstance = null;
  };

  tajweedWorkerInstance = worker;
  return tajweedWorkerInstance;
}

function callTajweedWorker(type, payload = {}, transfer = []) {
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = getOrCreateTajweedWorker();
    } catch (err) {
      reject(err);
      return;
    }

    const requestId = ++tajweedReqCounter;
    const timer = setTimeout(() => {
      tajweedPendingRequests.delete(requestId);
      reject(new Error('tajweed-v2 worker timed out'));
    }, TAJWEED_WORKER_TIMEOUT_MS);

    tajweedPendingRequests.set(requestId, { resolve, reject, timer });

    try {
      worker.postMessage({ type, requestId, ...payload }, transfer);
    } catch (err) {
      clearTimeout(timer);
      tajweedPendingRequests.delete(requestId);
      reject(err);
    }
  });
}

function getOrCreateWorker() {
  if (workerFailed) return null;
  if (workerInstance) return workerInstance;

  try {
    const worker = new Worker(
      new URL('./AudioAnalysisWorker.js', import.meta.url),
      { type: 'module' }
    );

    worker.onmessage = (event) => {
      const msg = event.data || {};
      if (msg.type === 'model-progress') {
        window.dispatchEvent(new CustomEvent('asr-model-progress', { detail: msg }));
        return;
      }

      const pending = pendingRequests.get(msg.requestId);
      if (!pending) return;
      pendingRequests.delete(msg.requestId);
      clearTimeout(pending.timer);

      if (msg.type === 'error') {
        pending.reject(new Error(msg.error || 'Worker error'));
      } else {
        pending.resolve(msg);
      }
    };

    worker.onerror = (err) => {
      const detail = err?.error?.message || err?.message || 'Worker crashed or blocked';
      console.warn('[AudioAnalysisService] Wav2Vec2 worker error (will retry fresh on next take):', detail);
      // Do NOT permanently lock workerFailed = true; terminate & null so next take gets a fresh worker
      for (const [, pending] of pendingRequests) {
        clearTimeout(pending.timer);
        pending.reject(new Error(detail));
      }
      pendingRequests.clear();
      try {
        worker.terminate();
      } catch {
        // Ignore
      }
      workerInstance = null;
    };

    workerInstance = worker;
    return workerInstance;
  } catch (err) {
    console.warn('[AudioAnalysisService] Could not initialize Web Worker:', err);
    return null;
  }
}

function callWorker(type, payload = {}, transfer = []) {
  clearWav2VecIdleTimer();
  return new Promise((resolve, reject) => {
    const worker = getOrCreateWorker();
    if (!worker) {
      reject(new Error('Wav2Vec2 worker unavailable'));
      return;
    }

    const requestId = ++reqCounter;
    const timer = setTimeout(() => {
      pendingRequests.delete(requestId);
      scheduleWav2VecIdleUnload();
      reject(new Error('Wav2Vec2 worker timed out'));
    }, WORKER_TIMEOUT_MS);

    pendingRequests.set(requestId, {
      resolve: (val) => {
        scheduleWav2VecIdleUnload();
        resolve(val);
      },
      reject: (err) => {
        scheduleWav2VecIdleUnload();
        reject(err);
      },
      timer,
    });

    try {
      worker.postMessage({ type, requestId, ...payload }, transfer);
    } catch (err) {
      clearTimeout(timer);
      pendingRequests.delete(requestId);
      scheduleWav2VecIdleUnload();
      reject(err);
    }
  });
}

// ── 1. AUDIO DECODING, 16kHz MONO RESAMPLING & RMS SILENCE TRIMMING ─────────

async function decodeTo16kMono(audioCtx, source) {
  let arrayBuffer;
  if (typeof source === 'string') {
    const res = await fetch(source);
    if (!res.ok) throw new Error(`Reference audio missing (${res.status})`);
    arrayBuffer = await res.arrayBuffer();
  } else if (source instanceof Blob) {
    arrayBuffer = await source.arrayBuffer();
  } else {
    throw new Error('Invalid audio source');
  }

  const decoded = await audioCtx.decodeAudioData(arrayBuffer);
  return await resampleBufferTo16kMono(decoded);
}

async function resampleBufferTo16kMono(audioBuffer) {
  const numChannels = audioBuffer.numberOfChannels || 1;
  const length = audioBuffer.length;
  const mono = new Float32Array(length);

  for (let ch = 0; ch < numChannels; ch++) {
    const chData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      mono[i] += chData[i] / numChannels;
    }
  }

  if (audioBuffer.sampleRate === TARGET_SAMPLE_RATE) {
    return mono;
  }

  // Prefer OfflineAudioContext for high-quality anti-aliased resampling
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (OfflineCtx) {
    try {
      const targetLen = Math.max(1, Math.ceil(audioBuffer.duration * TARGET_SAMPLE_RATE));
      const offline = new OfflineCtx(1, targetLen, TARGET_SAMPLE_RATE);
      const monoBuf = offline.createBuffer(1, mono.length, audioBuffer.sampleRate);
      monoBuf.copyToChannel(mono, 0);
      const srcNode = offline.createBufferSource();
      srcNode.buffer = monoBuf;
      srcNode.connect(offline.destination);
      srcNode.start(0);
      const rendered = await offline.startRendering();
      return new Float32Array(rendered.getChannelData(0));
    } catch {
      // Fallback to linear interpolation below
    }
  }

  // Linear interpolation fallback
  const ratio = audioBuffer.sampleRate / TARGET_SAMPLE_RATE;
  const outLen = Math.max(1, Math.floor(mono.length / ratio));
  const resampled = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = mono[idx] || 0;
    const s1 = mono[Math.min(idx + 1, mono.length - 1)] || 0;
    resampled[i] = s0 + frac * (s1 - s0);
  }
  return resampled;
}

function trimSilence(samples, sampleRate = TARGET_SAMPLE_RATE) {
  const rawDurationMs = Math.round(((samples?.length || 0) / sampleRate) * 1000);
  if (!samples || samples.length === 0) {
    return {
      trimmed: new Float32Array(0),
      isSilent: true,
      duration: 0,
      rawDurationMs: 0,
      trimmedDurationMs: 0,
      maxMidPauseMs: 0,
    };
  }

  const frameLen = Math.floor(sampleRate * 0.01); // 10ms frames
  const frameRms = [];
  let peakRms = 0;

  for (let i = 0; i < samples.length; i += frameLen) {
    let sumSq = 0;
    const end = Math.min(i + frameLen, samples.length);
    for (let j = i; j < end; j++) {
      sumSq += samples[j] * samples[j];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - i));
    frameRms.push(rms);
    if (rms > peakRms) peakRms = rms;
  }

  // Absolute floor prevents silent mic hiss from passing as speech
  if (peakRms < 0.005) {
    return {
      trimmed: new Float32Array(0),
      isSilent: true,
      duration: 0,
      rawDurationMs,
      trimmedDurationMs: 0,
      maxMidPauseMs: 0,
    };
  }

  const onsetThreshold = Math.max(0.004, peakRms * 0.035);

  // Group contiguous active frames into speech islands & filter out <60ms (<6 frames) edge clicks
  const islands = [];
  let inIsland = false;
  let islandStart = -1;
  for (let f = 0; f < frameRms.length; f++) {
    if (frameRms[f] >= onsetThreshold) {
      if (!inIsland) {
        inIsland = true;
        islandStart = f;
      }
    } else if (inIsland) {
      islands.push({ start: islandStart, end: f - 1, len: f - islandStart });
      inIsland = false;
    }
  }
  if (inIsland) {
    islands.push({ start: islandStart, end: frameRms.length - 1, len: frameRms.length - islandStart });
  }

  // Filter out isolated edge clicks (<60ms) unless that's all there is
  const sustainedIslands = islands.filter(isl => isl.len >= 6);
  const activeIslands = sustainedIslands.length > 0 ? sustainedIslands : islands;

  if (activeIslands.length === 0) {
    return {
      trimmed: new Float32Array(0),
      isSilent: true,
      duration: 0,
      rawDurationMs,
      trimmedDurationMs: 0,
      maxMidPauseMs: 0,
    };
  }

  const startFrame = activeIslands[0].start;
  const lastSustainedEnd = activeIslands[activeIslands.length - 1].end;

  // Measure longest internal silent gap strictly between sustained speech onset & offset
  const gapThreshold = Math.max(0.006, peakRms * 0.05);
  let curSilentFrames = 0;
  let curSilentStart = startFrame;
  let maxSilentFrames = 0;
  let maxPauseStartFrame = startFrame;
  let maxPauseEndFrame = startFrame;
  for (let f = startFrame; f <= lastSustainedEnd; f++) {
    if (frameRms[f] < gapThreshold) {
      if (curSilentFrames === 0) curSilentStart = f;
      curSilentFrames++;
      if (curSilentFrames > maxSilentFrames) {
        maxSilentFrames = curSilentFrames;
        maxPauseStartFrame = curSilentStart;
        maxPauseEndFrame = f + 1;
      }
    } else {
      curSilentFrames = 0;
    }
  }
  const maxMidPauseMs = maxSilentFrames * 10;
  const pauseDebug = {
    peakRms: Number(peakRms.toFixed(4)),
    pauseFloor: Number(gapThreshold.toFixed(4)),
    startMs: maxPauseStartFrame * 10,
    endMs: maxPauseEndFrame * 10,
  };

  // Extend offset smoothly down to 1.5% trailing threshold so quiet endings (e.g. ـيم) never get clipped
  const tailThreshold = Math.max(0.0025, peakRms * 0.015);
  let tailEndFrame = lastSustainedEnd;
  let lowGapCount = 0;
  const maxTailScan = Math.min(frameRms.length - 1, lastSustainedEnd + 60);
  for (let f = lastSustainedEnd + 1; f <= maxTailScan; f++) {
    if (frameRms[f] >= tailThreshold) {
      tailEndFrame = f;
      lowGapCount = 0;
    } else {
      lowGapCount++;
      if (lowGapCount > 8) break; // Stop scanning once real silence settles
    }
  }

  // Safe 180ms pre-roll (keeps opening soft fricatives like ص unclipped) + 350ms trailing protection
  const padStartFrames = 18;
  const padEndFrames = 35;
  const startSample = Math.max(0, (startFrame - padStartFrames) * frameLen);
  const endSample = Math.min(samples.length, (tailEndFrame + 1 + padEndFrames) * frameLen);
  const trimmed = samples.slice(startSample, endSample);
  const trimmedDurationMs = Math.round((trimmed.length / sampleRate) * 1000);

  return {
    trimmed,
    isSilent: trimmed.length < sampleRate * 0.08,
    duration: trimmed.length / sampleRate,
    rawDurationMs,
    trimmedDurationMs,
    maxMidPauseMs,
    pauseDebug,
  };
}

/**
 * Wrap trimmed speech with a smooth 15ms cosine fade-in/out and 350ms of pure digital zeros (0.0)
 * on both ends so edge room noise cannot trigger phantom letters and CTC flushes final letters (ـيم).
 */
function padWithDigitalSilence(samples, sampleRate = TARGET_SAMPLE_RATE, padMs = 350, fadeMs = 15) {
  if (!samples || samples.length === 0) return samples;
  const fadeLen = Math.min(Math.floor(samples.length / 4), Math.round((sampleRate * fadeMs) / 1000));
  const zeroPadLen = Math.round((sampleRate * padMs) / 1000);
  const out = new Float32Array(zeroPadLen + samples.length + zeroPadLen);

  out.set(samples, zeroPadLen);
  for (let i = 0; i < fadeLen; i++) {
    const gain = 0.5 * (1 - Math.cos((Math.PI * i) / fadeLen));
    out[zeroPadLen + i] *= gain;
    out[zeroPadLen + samples.length - 1 - i] *= gain;
  }
  return out;
}

/**
 * Normalize recording loudness before feeding Wav2Vec2 so quiet vs. loud takes score evenly.
 */
function normalizeAudioGain(samples) {
  if (!samples || samples.length === 0) return samples;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }
  if (peak < 1e-4) return samples;
  const targetPeak = 0.7;
  const gain = Math.min(12, targetPeak / peak);
  if (Math.abs(gain - 1) < 0.05) return samples;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = Math.max(-1, Math.min(1, samples[i] * gain));
  }
  return out;
}

// ── 2. 13-BAND MFCC EXTRACTION + DYNAMIC TIME WARPING (DTW) ────────────────

const MFCC_FRAME_SIZE = 400; // 25ms @ 16kHz
const MFCC_HOP_SIZE = 160;   // 10ms @ 16kHz
const FFT_SIZE = 512;
const NUM_MEL_FILTERS = 26;
const NUM_MFCC_COEFFS = 13;

let cachedMelFilterbank = null;
let cachedHannWindow = null;

function getHannWindow() {
  if (cachedHannWindow) return cachedHannWindow;
  const w = new Float32Array(MFCC_FRAME_SIZE);
  for (let i = 0; i < MFCC_FRAME_SIZE; i++) {
    w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (MFCC_FRAME_SIZE - 1)));
  }
  cachedHannWindow = w;
  return w;
}

function hzToMel(hz) {
  return 2595 * Math.log10(1 + hz / 700);
}

function melToHz(mel) {
  return 700 * (Math.pow(10, mel / 2595) - 1);
}

function getMelFilterbank() {
  if (cachedMelFilterbank) return cachedMelFilterbank;
  const lowMel = hzToMel(80);
  const highMel = hzToMel(7600);
  const melPoints = [];
  for (let i = 0; i <= NUM_MEL_FILTERS + 1; i++) {
    melPoints.push(lowMel + (i * (highMel - lowMel)) / (NUM_MEL_FILTERS + 1));
  }
  const bins = melPoints.map(m =>
    Math.floor(((FFT_SIZE + 1) * melToHz(m)) / TARGET_SAMPLE_RATE)
  );

  const bank = [];
  const halfBins = FFT_SIZE / 2 + 1;
  for (let m = 1; m <= NUM_MEL_FILTERS; m++) {
    const filter = new Float32Array(halfBins);
    const left = bins[m - 1];
    const center = bins[m];
    const right = bins[m + 1];

    for (let k = left; k < center; k++) {
      if (k >= 0 && k < halfBins && center > left) {
        filter[k] = (k - left) / (center - left);
      }
    }
    for (let k = center; k <= right; k++) {
      if (k >= 0 && k < halfBins && right > center) {
        filter[k] = (right - k) / (right - center);
      }
    }
    bank.push(filter);
  }
  cachedMelFilterbank = bank;
  return bank;
}

function fftMagnitudeSq(realInput) {
  const n = FFT_SIZE;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  real.set(realInput);

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = real[i];
      real[i] = real[j];
      real[j] = tr;
    }
  }

  // Cooley-Tukey iterative FFT
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wLenR = Math.cos(ang);
    const wLenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wR = 1;
      let wI = 0;
      for (let j = 0; j < len / 2; j++) {
        const uR = real[i + j];
        const uI = imag[i + j];
        const vR = real[i + j + len / 2] * wR - imag[i + j + len / 2] * wI;
        const vI = real[i + j + len / 2] * wI + imag[i + j + len / 2] * wR;
        real[i + j] = uR + vR;
        imag[i + j] = uI + vI;
        real[i + j + len / 2] = uR - vR;
        imag[i + j + len / 2] = uI - vI;
        const nextWR = wR * wLenR - wI * wLenI;
        wI = wR * wLenI + wI * wLenR;
        wR = nextWR;
      }
    }
  }

  const power = new Float32Array(n / 2 + 1);
  for (let k = 0; k <= n / 2; k++) {
    power[k] = (real[k] * real[k] + imag[k] * imag[k]) / n;
  }
  return power;
}

function extractMFCCs(samples) {
  if (!samples || samples.length < MFCC_FRAME_SIZE) return [];

  // Pre-emphasis filter: boosts crisp high-frequency consonants (س, ص, ش, ح)
  const preEmph = new Float32Array(samples.length);
  preEmph[0] = samples[0];
  for (let i = 1; i < samples.length; i++) {
    preEmph[i] = samples[i] - 0.97 * samples[i - 1];
  }

  const win = getHannWindow();
  const melBank = getMelFilterbank();
  const frames = [];

  for (let start = 0; start + MFCC_FRAME_SIZE <= preEmph.length; start += MFCC_HOP_SIZE) {
    const frameBuf = new Float32Array(FFT_SIZE);
    for (let i = 0; i < MFCC_FRAME_SIZE; i++) {
      frameBuf[i] = preEmph[start + i] * win[i];
    }

    const power = fftMagnitudeSq(frameBuf);
    const logMel = new Float32Array(NUM_MEL_FILTERS);
    for (let m = 0; m < NUM_MEL_FILTERS; m++) {
      const f = melBank[m];
      let energy = 1e-10;
      for (let k = 0; k < power.length; k++) {
        energy += power[k] * f[k];
      }
      logMel[m] = Math.log(energy);
    }

    // DCT-II keeping coefficients 1..12 (excluding C0 volume bias)
    const coeffs = new Float32Array(NUM_MFCC_COEFFS - 1);
    for (let c = 1; c < NUM_MFCC_COEFFS; c++) {
      let sum = 0;
      for (let m = 0; m < NUM_MEL_FILTERS; m++) {
        sum += logMel[m] * Math.cos((Math.PI * c * (m + 0.5)) / NUM_MEL_FILTERS);
      }
      coeffs[c - 1] = sum;
    }
    frames.push(coeffs);
  }

  if (frames.length === 0) return [];

  // Cepstral Mean & Variance Normalization (reduces mic/EQ mismatch)
  const dim = coeffsDim(frames);
  const mean = new Float32Array(dim);
  for (const f of frames) {
    for (let d = 0; d < dim; d++) mean[d] += f[d];
  }
  for (let d = 0; d < dim; d++) mean[d] /= frames.length;

  const std = new Float32Array(dim);
  for (const f of frames) {
    for (let d = 0; d < dim; d++) {
      const diff = f[d] - mean[d];
      std[d] += diff * diff;
    }
  }
  for (let d = 0; d < dim; d++) {
    std[d] = Math.sqrt(std[d] / frames.length) || 1;
  }

  return frames.map(f => {
    const norm = new Float32Array(dim);
    for (let d = 0; d < dim; d++) {
      norm[d] = (f[d] - mean[d]) / std[d];
    }
    return norm;
  });
}

function coeffsDim(frames) {
  return frames[0]?.length || 12;
}

function frameCosineDistance(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 1;
  return 1 - dot / denom; // 0 = identical vocal tract shape, 2 = opposite
}

function compareMFCC_DTW(teacherMfccs, userMfccs) {
  const n = teacherMfccs.length;
  const m = userMfccs.length;
  if (n === 0 || m === 0) return 60;

  // Sakoe-Chiba band width allows up to ~40% tempo variation naturally
  const band = Math.max(Math.abs(n - m) + 12, Math.floor(Math.max(n, m) * 0.4));
  const INF = 1e9;

  let prev = new Float32Array(m + 1).fill(INF);
  let curr = new Float32Array(m + 1).fill(INF);
  prev[0] = 0;

  for (let i = 1; i <= n; i++) {
    curr.fill(INF);
    const expectedJ = Math.floor((i * m) / n);
    const jStart = Math.max(1, expectedJ - band);
    const jEnd = Math.min(m, expectedJ + band);

    for (let j = jStart; j <= jEnd; j++) {
      const cost = frameCosineDistance(teacherMfccs[i - 1], userMfccs[j - 1]);
      const bestPrev = Math.min(prev[j], curr[j - 1], prev[j - 1]);
      curr[j] = cost + bestPrev;
    }

    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  const avgCost = prev[m] / (n + m);
  // With CMN, clean speaker-independent matches fall around avgCost ~0.12..0.22; poor mismatch > 0.35
  const score = Math.round(Math.max(35, Math.min(100, 118 - avgCost * 195)));
  return score;
}

function computeEnergyEnvelope(samples, bins = 40) {
  if (!samples || samples.length === 0) return new Array(bins).fill(0);
  const blockSize = Math.max(1, Math.floor(samples.length / bins));
  const env = [];
  for (let i = 0; i < bins; i++) {
    const start = i * blockSize;
    let sum = 0;
    for (let j = 0; j < blockSize && start + j < samples.length; j++) {
      sum += Math.abs(samples[start + j]);
    }
    env.push(sum / blockSize);
  }
  const max = Math.max(...env) || 1;
  return env.map(v => v / max);
}

function compareTrimmedRhythm(tSamples, uSamples) {
  const tEnv = computeEnergyEnvelope(tSamples, 40);
  const uEnv = computeEnergyEnvelope(uSamples, 40);
  let diffSum = 0;
  for (let i = 0; i < tEnv.length; i++) {
    diffSum += Math.abs(tEnv[i] - uEnv[i]);
  }
  return Math.max(40, Math.round(100 - (diffSum / tEnv.length) * 180));
}

function compareDuration(tDur, uDur) {
  if (!tDur || tDur <= 0) return 85;
  const ratio = uDur / tDur;
  // Beginners reciting slowly/carefully shouldn't be penalized
  if (ratio >= 0.8 && ratio <= 1.8) return 100;
  if (ratio >= 0.65 && ratio <= 2.2) return 85;
  return 65;
}

// ── 3. ARABIC NORMALIZATION & CONFUSION MATRIX ──────────────────────────────

const SUN_LETTERS = new Set(['ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن']);
const MOON_LETTERS = new Set(['أ', 'ا', 'ب', 'ج', 'ح', 'خ', 'ع', 'غ', 'ف', 'ق', 'ك', 'م', 'ه', 'و', 'ي']);

const TASHKEEL_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const NON_ARABIC_LETTERS_REGEX = /[^\u0621-\u064A]/g;

function normalizeArabicText(text, { preserveHamza = false } = {}) {
  if (!text) return '';
  let clean = text.replace(TASHKEEL_REGEX, '');
  // Normalize Alef Wasla (ٱ) -> ا, Alef Maksura -> ي, Ta Marbuta -> ه
  clean = clean.replace(/ٱ/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  if (!preserveHamza) {
    clean = clean.replace(/[أإآ]/g, 'ا');
  }
  return clean.replace(NON_ARABIC_LETTERS_REGEX, '');
}

/**
 * Normalize text for fair accuracy scoring while keeping EVERY distinct Arabic consonant
 * strict (never collapsing ح/هـ, ع/أ, ق/ك, ص/س, ط/ت, ض/د, ذ/ز).
 */
function normalizeForSkeleton(text) {
  let clean = normalizeArabicText(text);
  // Collapse doubled identical letters (e.g. الله -> اله when comparing CTC duplicates)
  clean = clean.replace(/(.)\1+/g, '$1');
  // Normalize common equivalent orthographic ASR forms
  clean = clean
    .replace(/بسماله/g, 'بسمله')
    .replace(/الرحمان/g, 'الرحمن');
  return clean;
}

/**
 * Derive expected phonetic character sequence from target Arabic,
 * applying Sun-Letter assimilation so "الرحمن" expects "ارحمن" (no L sound)
 * rather than punishing the learner for correctly dropping the Lam!
 */
function buildPhoneticTarget(rawArabic) {
  const norm = normalizeArabicText(rawArabic);
  let out = '';
  const sunWords = [];
  const moonWords = [];

  const words = (rawArabic || '').split(/\s+/).filter(Boolean);
  for (const w of words) {
    const cleanW = normalizeArabicText(w);
    if (cleanW.startsWith('ال') && cleanW.length > 2) {
      const nextChar = cleanW[2];
      if (SUN_LETTERS.has(nextChar)) {
        sunWords.push({ word: w, clean: cleanW, nextChar });
        // Phonetic target drops silent Lam before Sun letter
        out += 'ا' + cleanW.slice(2);
        continue;
      }
      if (MOON_LETTERS.has(nextChar)) {
        moonWords.push({ word: w, clean: cleanW, nextChar });
      }
    }
    out += cleanW;
  }

  return {
    phoneticTarget: out || norm,
    orthographicTarget: norm,
    sunWords,
    moonWords,
  };
}

function alignCharacters(targetStr, actualStr) {
  const t = [...targetStr];
  const a = [...actualStr];
  const n = t.length;
  const m = a.length;

  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = t[i - 1] === a[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,      // deletion
        dp[i][j - 1] + 1,      // insertion
        dp[i - 1][j - 1] + cost // match/sub
      );
    }
  }

  // Backtrack substitutions and deletions
  const substitutions = [];
  const deletions = [];
  let i = n;
  let j = m;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (t[i - 1] === a[j - 1] ? 0 : 1)) {
      if (t[i - 1] !== a[j - 1]) {
        substitutions.push({ expected: t[i - 1], actual: a[j - 1], pos: i - 1 });
      }
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      deletions.push({ expected: t[i - 1], pos: i - 1 });
      i--;
    } else {
      j--;
    }
  }

  const distance = dp[n][m];
  const maxLen = Math.max(n, m, 1);
  const accuracy = Math.max(0, Math.round((1 - distance / maxLen) * 100));

  return { accuracy, distance, substitutions, deletions };
}

function analyzeArabicConfusion(recognizedRaw, targetArabic, teacherRaw = null) {
  if (!recognizedRaw || !targetArabic) {
    return null;
  }

  const recognizedLetters = normalizeArabicText(recognizedRaw);
  const targetLetters = normalizeArabicText(targetArabic);
  const teacherLetters = teacherRaw ? normalizeArabicText(teacherRaw) : '';

  if (!recognizedLetters) {
    return {
      accuracy: 0,
      recognizedLetters: '',
      targetLetters,
      teacherLetters,
      detectedMistakes: [],
      specificSwaps: [],
    };
  }

  // Strict consonant-preserving alignment against canonical target Arabic (normal ال spelling)
  const alignment = alignCharacters(targetLetters, recognizedLetters);
  const mistakeSet = new Set();
  const specificSwaps = [];

  const recordSwap = (code, expected, actual) => {
    mistakeSet.add(code);
    specificSwaps.push({ code, expected, actual });
  };

  for (const sub of alignment.substitutions) {
    const { expected, actual } = sub;
    if (expected === 'ح' && (actual === 'ه' || actual === 'خ')) {
      recordSwap('ha_confusion', expected, actual);
    } else if (expected === 'ع' && (actual === 'ا' || actual === 'ء' || actual === 'ه')) {
      recordSwap('ayn_confusion', expected, actual);
    } else if (expected === 'ق' && actual === 'ك') {
      recordSwap('qaf_kaf', expected, actual);
    } else if (expected === 'ص' && actual === 'س') {
      recordSwap('sad_sin', expected, actual);
    } else if (expected === 'ض' && actual === 'د') {
      recordSwap('dad_dal', expected, actual);
    } else if (expected === 'ط' && actual === 'ت') {
      recordSwap('ta_ta', expected, actual);
    } else if (expected === 'ظ' && (actual === 'ذ' || actual === 'ز')) {
      recordSwap('za_confusion', expected, actual);
    }
  }

  // Check dropped 'ع' in middle/end of words (common beginner mistake when skipping Ayn)
  for (const del of alignment.deletions) {
    if (del.expected === 'ع') {
      recordSwap('ayn_confusion', 'ع', '(skipped)');
    }
  }

  // Score using skeleton-normalized comparison against BOTH target Arabic AND teacher transcript
  const recSkel = normalizeForSkeleton(recognizedRaw);
  const targetSkel = normalizeForSkeleton(targetArabic);
  const targetSkelAcc = alignCharacters(targetSkel, recSkel).accuracy;

  let teacherSkelAcc = 0;
  if (teacherRaw) {
    const teacherSkel = normalizeForSkeleton(teacherRaw);
    if (teacherSkel) {
      teacherSkelAcc = alignCharacters(teacherSkel, recSkel).accuracy;
    }
  }

  const bestAccuracy = Math.max(alignment.accuracy, targetSkelAcc, teacherSkelAcc);

  return {
    accuracy: bestAccuracy,
    recognizedLetters,
    targetLetters,
    teacherLetters,
    detectedMistakes: Array.from(mistakeSet),
    specificSwaps,
  };
}

/**
 * Targeted Wav2Vec2 q4 cross-check strictly for ح -> هـ/خ on memorized Quranic phrases
 * where tajweed-v2 auto-repairs (e.g. الرحمن الرحيم). Ignores unrelated noisy spellings
 * (such as بشم/بصم) so it never introduces false alarms.
 */
function checkWav2VecHaSwapOnly(recognizedRaw, targetArabic) {
  if (!recognizedRaw || !targetArabic) return null;
  const recognizedLetters = normalizeArabicText(recognizedRaw);
  const targetLetters = normalizeArabicText(targetArabic);
  if (!recognizedLetters || !targetLetters.includes('ح')) return null;

  const alignment = alignCharacters(targetLetters, recognizedLetters);
  const swaps = [];
  for (const sub of alignment.substitutions) {
    if (sub.expected === 'ح' && (sub.actual === 'ه' || sub.actual === 'خ')) {
      swaps.push({ code: 'ha_confusion', expected: 'ح', actual: sub.actual, source: 'wav2vec2' });
    }
  }
  return swaps.length > 0 ? swaps : null;
}

// ── 4. OPTIONAL WEB SPEECH API FALLBACK (when Worker unavailable) ───────────

function isWebSpeechSupported() {
  return typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

// ── 5. PRECISION COACHING FEEDBACK BUILDER ──────────────────────────────────

function buildPrecisionFeedback({
  totalScore,
  durationScore,
  rhythmScore,
  mfccScore,
  phonemeScore,
  confusionResult,
  tajweedEval,
  noSpeechOrTooNoisy = false,
  isLongMultiClauseVerse = false,
  hasMidPhraseWasl,
  phrase,
  tDur,
  uDur,
  rawDurationMs,
  trimmedDurationMs,
  maxMidPauseMs,
  studentHeard,
  wav2vecHeard,
  expectedCanonical,
  teacherMissing,
  engineUsed,
  asrDtype,
}) {
  const details = [];
  const passed = totalScore >= 80;
  const guide = phrase?.feedback_guide || {};
  const mistakes = new Set(confusionResult?.detectedMistakes || []);
  const mistakeDetails = tajweedEval?.mistakeDetails || [];
  const hasConfusionData = Boolean(confusionResult || tajweedEval);
  const wordCount = (phrase?.arabic || '').trim().split(/\s+/).filter(Boolean).length;
  const isStrictWaslPhrase = Boolean(hasMidPhraseWasl) && !isLongMultiClauseVerse;
  const hasTimedFlowPause = !noSpeechOrTooNoisy && wordCount > 1 && maxMidPauseMs > (isLongMultiClauseVerse ? 1700 : 430);
  const hasWaslGlottalBreak = !noSpeechOrTooNoisy && Boolean(hasMidPhraseWasl) && mistakes.has('wasl_break');
  const showWaslCard = !noSpeechOrTooNoisy && ((isStrictWaslPhrase && hasTimedFlowPause) || hasWaslGlottalBreak);
  const showGentleFlowCard = !noSpeechOrTooNoisy && !isStrictWaslPhrase && (hasTimedFlowPause || mistakes.has('flow_stall'));

  // 1. Word Connection / Hamzat al-Wasl (ONLY when verse actually has mid-phrase Hamzat al-Wasl)
  if (showWaslCard) {
    if (phrase?.id?.includes('fatiha_1') || phrase?.arabic?.includes('الرَّحْمَٰنِ')) {
      details.push({
        type: 'Word Connection (Hamzat al-Wasl) 🌊',
        message: hasTimedFlowPause
          ? `We noticed a ${maxMidPauseMs}ms pause mid-phrase — let the words glide smoothly together on one breath!`
          : 'We heard a brief stop or glottal break between the connected words — try gliding straight through on one breath!',
        advice:
          'In "Bismil laher RaHmannir RaHeem", the words are not meant to be read as separate units. The connecting Alif becomes silent when you are in the middle of recitation, so you slide straight from one word into the next.\n\nTry saying it like a single smooth phrase flowing out on one breath. Imagine you are pouring water from a jug — steady and continuous, never stopping mid-pour!',
      });
    } else {
      details.push({
        type: 'Flow & Connection (Hamzat al-Wasl) 🌊',
        message: hasTimedFlowPause
          ? `A ${maxMidPauseMs}ms pause broke the flow mid-phrase — try letting the connecting words glide smoothly together.`
          : 'We heard a slight stop between connected words — try letting the words glide smoothly together.',
        advice:
          'When reciting continuously, connecting Alifs (Hamzat al-Wasl) inside a phrase become silent so you slide straight from one word into the next.\n\nImagine your voice is a single ribbon being pulled out — it should flow steadily without breaking across the connection!',
      });
    }
  } else if (showGentleFlowCard) {
    const isJarringStall = maxMidPauseMs > (isLongMultiClauseVerse ? 1700 : 800) || mistakes.has('flow_stall');
    details.push({
      type: 'Smooth Flow & Pacing 🌊',
      message: isJarringStall
        ? `We heard a longer ${maxMidPauseMs}ms pause halfway through — try reciting the phrase in one smooth, steady attempt.`
        : `Gentle tip: we noticed a brief ${maxMidPauseMs}ms breath pause mid-verse — your prayer recitation is completely valid, and keeping one calm flow will make it feel even smoother!`,
      advice:
        'A brief pause between separate clauses does not affect validity, so take your time! When you feel ready, try letting the whole phrase ride gently on one unhurried breath.',
    });
  }

  // 2. Precision Ja'fari & Tajweed Cards (ALL independent detectors — never suppress one for another!)
  const targetedCards = [];

  const vowelNameMap = {
    'َ': 'Fatha ("a")',
    'ِ': 'Kasrah ("i")',
    'ُ': 'Dammah ("u")',
  };

  // 2a. Short Vowels (Harakat: Fatha / Kasrah / Dammah)
  if (mistakes.has('wrong_harakat')) {
    const vowelM = mistakeDetails.find((m) => m.code === 'wrong_harakat');
    const wordHint = vowelM?.word ? ` on "${vowelM.word}"` : '';
    const swapDetail = vowelM?.expected && vowelM?.actual && vowelNameMap[vowelM.expected] && vowelNameMap[vowelM.actual]
      ? ` — we heard ${vowelNameMap[vowelM.actual]} where ${vowelNameMap[vowelM.expected]} belongs`
      : '';
    targetedCards.push({
      type: 'Short Vowels (Harakat) 🎯',
      message: `A short vowel sound shifted${wordHint}${swapDetail}. In prayer Arabic, keeping each short vowel crisp keeps the meaning intact.`,
      advice:
        'Arabic uses three tiny vowel marks written above or below letters: Fatha (ـَ sounds like short "a"), Kasrah (ـِ sounds like short "i"), and Dammah (ـُ sounds like short "u"). A small change in one mark can change who is speaking — for example, saying an3am-ta ("You favored") with a Fatha vs. an3am-tu ("I favored") with a Dammah.\n\nTake a calm look at the vowel mark on each syllable and hold it cleanly without letting it drift into "u" or "i".',
      video_link: {
        url: 'https://www.youtube.com/results?search_query=arabic+short+vowels+harakat+fatha+kasra+damma+tajweed',
        title: 'Online Video Bonus: Arabic Short Vowels (Harakat)',
        isOptionalOnlineBonus: true,
      },
    });
  }

  // 2b. Doubled Letters (Shaddah ّ)
  if (mistakes.has('dropped_shaddah')) {
    const shadM = mistakeDetails.find((m) => m.code === 'dropped_shaddah');
    const wordHint = shadM?.word ? ` in "${shadM.word}"` : '';
    const letterHint = shadM?.actual
      ? ` — your "${shadM.actual}" sounded single instead of a firm doubled hold`
      : '';
    targetedCards.push({
      type: 'Doubled Letters (Shaddah ّ) ✨',
      message: `The doubled letter${wordHint} sounded single${letterHint}. Give the letter with the little "w" mark (ّ) a clear two-beat hold!`,
      advice:
        'A Shaddah (ّ) works just like saying the doubled "n" in English "pen knife" or the doubled "t" in "hat trick" — you lean lightly onto the consonant and hold it twice as long before moving to the next vowel.\n\nFor example, say "Iy-yaka" with a calm two-beat hold on the "y" instead of a quick single "I-yaka" so every letter of the verse is preserved.',
      video_link: {
        url: 'https://www.youtube.com/results?search_query=how+to+pronounce+shaddah+in+quran+tajweed',
        title: 'Online Video Bonus: Mastering Doubled Letters (Shaddah)',
        isOptionalOnlineBonus: true,
      },
    });
  }

  // 2c. Long Vowel Stretch (Binding Madd Lazim on الضَّالِّينَ / Long Madd)
  if (mistakes.has('short_madd')) {
    const maddM = mistakeDetails.find((m) => m.code === 'short_madd');
    const wordHint = maddM?.word ? ` in "${maddM.word}"` : '';
    targetedCards.push({
      type: 'Long Vowel Stretch (Madd) 🎵',
      message: `Your long vowel stretch${wordHint} felt rushed — give that open "aa" sound a calm, steady hold before landing on the doubled letter!`,
      advice:
        'When a long stretched vowel runs straight into a doubled letter (like the "aaa" right before the doubled L in "walad-doll-leen"), stretching the vowel steadily for 4 to 6 calm beats prepares your tongue to land firmly on the double L.\n\nImagine pulling a smooth silk ribbon out at one steady speed — unhurried and even, rather than snapping quickly through it.',
      video_link: {
        url: 'https://www.youtube.com/results?search_query=madd+lazim+al+fatiha+walad+daalleen+tajweed',
        title: 'Online Video Bonus: Steady Long Vowel Stretch (Madd)',
        isOptionalOnlineBonus: true,
      },
    });
  }

  // 2d. Sun vs Moon Letters ('Al-') — directly triggered by tajweed-v2 detecting spoken 'ل' OR MFCC fallback
  const hasSunLetter =
    /ال[تثدذرزسشصضطظن]\u0651/.test(phrase?.arabic || '') ||
    phrase?.arabic?.includes('الرَّحْمَٰنِ') ||
    phrase?.arabic?.includes('الرَّحِيمِ') ||
    phrase?.arabic?.includes('الدِّينِ') ||
    phrase?.arabic?.includes('الصِّرَاطَ') ||
    phrase?.arabic?.includes('الضَّالِّينَ');
  const showSunMoonCard =
    mistakes.has('sun_letter_al') ||
    (!tajweedEval && !passed && hasSunLetter && (mfccScore !== null ? mfccScore < 72 : !hasConfusionData));

  if (showSunMoonCard) {
    targetedCards.push({
      type: "Sun vs Moon Letters Rule ('Al-') ☀️🌙",
      message: mistakes.has('sun_letter_al')
        ? "We heard the 'L' sound of 'Al-' before a Sun Letter — remember to skip the 'L' completely and double the next letter!"
        : "Double-check the Sun & Moon Letters rule for 'Al-' (ال) here — make sure silent Sun 'L's skip cleanly into the next letter!",
      advice:
        "Let's keep this super simple:\n\n1️⃣ SUN LETTERS: When a letter after \"Al-\" has a little \"w\" mark (Shaddah ّ) above it, skip the \"L\" completely and double the next letter — just like the silent 'k' in English \"know\" or the silent 'w' in \"write\"! Example: \"Ar-RaHman\" (not \"Al-RaHman\").\n\n2️⃣ MOON LETTERS: These letters are \"friendly\" with the \"L\", so you pronounce \"Al-\" clearly and fully. Example: \"Al-Hamdu\".",
      video_link: {
        url: 'https://www.youtube.com/watch?v=uae_6YcB31I',
        title: 'Sun & Moon Letters Explained — Full Video Lesson',
      },
    });
  }

  // 2e. Two H Letters (ح vs هـ)
  const showHaCard =
    mistakes.has('ha_confusion') ||
    (!hasConfusionData && !passed && (phrase?.arabic?.includes('ح') || phrase?.arabic?.includes('الرَّحْمَٰنِ') || phrase?.arabic?.includes('الرَّحِيمِ') || phrase?.arabic?.includes('الْحَمْدُ')));

  if (showHaCard) {
    targetedCards.push({
      type: 'The Two H Letters (ح vs هـ) 🗣️',
      message: mistakes.has('ha_confusion')
        ? "We noticed your 'ح' (sharp throat H) sounded closer to soft 'هـ' (English h). Let's sharpen that throat friction!"
        : "Watch out for the two H letters here — make sure 'ح' (H) has that warm throat friction rather than sounding like soft 'هـ' (h)!",
      advice:
        "Arabic has two H letters, and keeping them distinct makes your recitation shine:\n\n🔹 هـ (h) — The Soft H: Sounds just like the English 'h' in \"hello\" or \"house\", with no throat squeezing.\n🔸 ح (H) — The Strong Throat H: Comes from the middle of your throat with a warm, airy friction.\n\n🗣️ HOW TO PRACTICE ح:\nThink of the sound you make when breathing out to fog up a cold window or clean your glasses: a warm, airy \"hhhhh\". Gently squeeze the middle of your throat and whisper \"Haa… Haa…\" to feel it!",
      keyAudioIds: ['translit_key_H', 'translit_key_h'],
      video_link: {
        url: 'https://www.youtube.com/watch?v=GhpkMuFWOFQ',
        title: 'Arabic ح vs هـ — Pronouncing Both H Letters Correctly',
      },
    });
  }

  // 2f. Deep 'Ayn (ع)
  const showAynCard =
    mistakes.has('ayn_confusion') ||
    (!hasConfusionData && !passed && phrase?.arabic?.includes('ع'));

  if (showAynCard) {
    targetedCards.push({
      type: "Deep 'Ayn (ع / 3) Articulation 🎙️",
      message: "The letter 'ع' (3) sounded a little light or skipped — let's give it that rich, warm throat sound!",
      advice:
        "This letter doesn't exist in English, so take it easy on yourself! Instead of saying a plain 'a' vowel, gently tighten the middle of your throat (a touch deeper than ح) so words like '3alameen' and 'na3budu' have a clear, resonant depth.",
      keyAudioIds: ['translit_key_3'],
      video_link: {
        url: 'https://www.youtube.com/results?search_query=pronouncing+arabic+letter+ayn+tajweed',
        title: "Mastering the Arabic 'Ayn (ع) Sound",
      },
    });
  }

  // 2g. Heavy & Throat Consonants (Tafkheem / Ghayn): ق/ك, ص/س, ض/د, ط/ت, ظ/ذ, غ/خ
  const heavyMistakes = ['qaf_kaf', 'sad_sin', 'dad_dal', 'ta_ta', 'za_confusion', 'ghayn_confusion'].filter(m =>
    mistakes.has(m)
  );
  if (heavyMistakes.length > 0) {
    const swapLabels = {
      qaf_kaf: 'ق sounded closer to a light ك (k)',
      sad_sin: 'ص sounded closer to a light س (s)',
      dad_dal: 'ض sounded closer to a light د (d)',
      ta_ta: 'ط sounded closer to a light ت (t)',
      za_confusion: 'ظ sounded closer to a light ذ/ب (th/b)',
      ghayn_confusion: 'غ sounded closer to ك/خ (k/kh)',
    };
    targetedCards.push({
      type: 'Full-Mouth Letters (Tafkheem) ⚖️',
      message: `A distinct letter slipped: ${heavyMistakes.map(m => swapLabels[m]).join('; ')}.`,
      advice:
        'Some Arabic letters (like ق, ص, ض, ط, ظ, غ) come from deeper in the mouth or throat — gently round the back of your mouth so each letter stays rich and distinct rather than flattening out. Every practice take brings you closer! 🧘‍♂️',
    });
  }

  // Show ALL detected targeted cards together (never suppress simultaneous mistakes)
  if (!noSpeechOrTooNoisy && targetedCards.length > 0) {
    details.push(...targetedCards);
  }

  // Calm Mic / Noise Check when no clear Arabic recitation was heard (< 30% or empty)
  if (noSpeechOrTooNoisy) {
    details.push({
      type: 'Quiet Room / Mic Check 🎙️',
      message:
        "We couldn't catch the verse clearly — if a fan or TV is nearby, try moving a little closer to your mic, or listen to the teacher once more and try again!",
      advice:
        'Take a calm breath, hold your mic comfortably close, and recite steadily when you feel ready.',
    });
  } else if (!hasConfusionData && !passed) {
    // Honest fallback guidance only when no phoneme model succeeded
    details.push({
      type: 'Let’s Polish the Sound Together 🎯',
      message: 'We compared the melody and mouth-shape of your recording with the teacher, and there is just a little room to tighten it up!',
      advice:
        'Listen to the teacher recording once more, pay close attention to how long each vowel is held, and give it another relaxed try — you are doing great!',
    });
  }

  // 3. Pacing / Madd Check
  if (!noSpeechOrTooNoisy && tDur && uDur && uDur / tDur < 0.72 && !passed && !mistakes.has('short_madd')) {
    details.push({
      type: 'Take Your Time with Long Vowels 🏎️',
      message: 'Your pacing was noticeably faster than the teacher — give long vowels a calm, unhurried stretch.',
      advice:
        'Imagine pulling a ribbon slowly through your fingers — give elongated vowels a steady 2-count stretch so they feel calm and melodic.',
    });
  }

  // 4. Phrase-specific Teacher Tip (_expl) flag
  if (phrase?.id) {
    details.push({
      type: 'Teacher Tip & Practice Guide 🎧',
      message: passed
        ? "Wonderful work! You can listen to your teacher's tip or review the key points below anytime."
        : "Listen to your teacher's explanation recording and take it one gentle step at a time.",
      advice: guide.key_points?.length
        ? `Key points to keep in mind: ${guide.key_points.join(' • ')}.`
        : 'Take a calm breath and focus on one sound at a time — you’ve got this!',
      explanationPhraseId: phrase.id,
    });
  }

  // 5. Mastery Banner when passed (>= 80%)
  if (passed) {
    const acousticNote =
      totalScore < 90 && !teacherMissing && mfccScore !== null && mfccScore < 80
        ? ' Your Arabic letters and rules passed cleanly — extra steadiness on tone/rhythm (or a quieter room) will lift this into the 90%+ tier!'
        : '';
    details.unshift({
      type: 'Mastery Check ✨',
      message:
        totalScore >= 90
          ? "Masha'Allah — Beautifully Recited! 🎉"
          : "Masha'Allah — Clear & Valid! 🎉",
      advice:
        (guide.key_points?.length ? `You've done a lovely job with: ${guide.key_points.join(' • ')}. ` : '') +
        (teacherMissing
          ? 'Keep up this wonderful momentum!'
          : 'Your Arabic letters, vowels, and flow are solid. Keep practicing anytime to polish your rhythm even further! 🌟') +
        acousticNote,
    });
  }

  return {
    score: totalScore,
    passed,
    durationScore: durationScore ?? totalScore,
    rhythmScore: rhythmScore ?? phonemeScore ?? totalScore,
    clarityScore: mfccScore ?? phonemeScore ?? totalScore,
    phonemeScore: phonemeScore ?? null,
    mfccScore: mfccScore ?? null,
    rawTranscript: studentHeard || confusionResult?.recognizedLetters || null,
    detectedMistakes: Array.from(mistakes),
    mistakeDetails,
    analysisEngine: engineUsed,
    teacherMissing,
    noSpeechOrTooNoisy,
    details,
    debug: {
      tajweedScore: tajweedEval?.accuracy ?? null,
      wav2vec2Score: phonemeScore ?? null,
      mfccScore: mfccScore ?? null,
      finalScore: totalScore,
      noSpeechOrTooNoisy,
      durationScore,
      rhythmScore,
      asrDtype: asrDtype || null,
      rawDurationMs: rawDurationMs ?? null,
      trimmedDurationMs: trimmedDurationMs ?? null,
      maxMidPauseMs: maxMidPauseMs ?? 0,
      studentHeard: studentHeard || null,
      wav2vecHeard: wav2vecHeard || null,
      expectedCanonical: expectedCanonical || null,
      mistakes: Array.from(mistakes),
      mistakeDetails,
      detectedSwaps: confusionResult?.specificSwaps || mistakeDetails || [],
      recognizedLetters: tajweedEval ? (studentHeard || '') : (confusionResult?.recognizedLetters || ''),
      targetLetters: expectedCanonical || confusionResult?.targetLetters || '',
    },
  };
}

// ── 6. PUBLIC SERVICE API ────────────────────────────────────────────────────

export const AudioAnalysisService = {
  /**
   * Warm up ONLY the 25.9 MB tajweed-v2 model on mount (never preloading 95 MB Wav2Vec2 on iPhone).
   */
  warmupModel: async () => {
    try {
      await callTajweedWorker('warmup');
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Immediately terminate the 95 MB Wav2Vec2 q4 worker when leaving a cross-check phrase
   * to keep iOS Safari per-tab RAM safely below Jetsam limits.
   */
  unloadWav2Vec2Worker,

  isWebSpeechAvailable: isWebSpeechSupported,

  analyzeAudio: async (teacherSrc, userBlob, phrase = null, liveTranscriptHint = null) => {
    let audioCtx = null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtx();

      // 1. Decode & resample user recording to 16kHz mono + trim silence (with 180ms pre-roll)
      const user16k = await decodeTo16kMono(audioCtx, userBlob);
      const userTrim = trimSilence(user16k, TARGET_SAMPLE_RATE);

      if (userTrim.isSilent) {
        return {
          score: 0,
          passed: false,
          noSpeechOrTooNoisy: true,
          durationScore: 0,
          rhythmScore: 0,
          clarityScore: 0,
          debug: {
            rawDurationMs: userTrim.rawDurationMs ?? 0,
            trimmedDurationMs: 0,
            maxMidPauseMs: 0,
            recorderMode: userBlob?.recorderMode || (userBlob?.type ? `blob (${userBlob.type})` : null),
            capturedMs: userBlob?.capturedMs ?? userTrim.rawDurationMs ?? 0,
          },
          details: [
            {
              type: 'No Speech Detected 🎙️',
              message: 'We could not hear your voice clearly — the recording sounded silent or too quiet.',
              advice: 'Hold your device a little closer, speak clearly into the microphone, and press Stop right after finishing.',
            },
          ],
        };
      }

      // 2. Attempt to decode teacher reference audio (non-fatal if missing!)
      let teacherTrim = null;
      let teacherMissing = false;
      try {
        const teacher16k = await decodeTo16kMono(audioCtx, teacherSrc);
        teacherTrim = trimSilence(teacher16k, TARGET_SAMPLE_RATE);
        if (teacherTrim.isSilent) teacherMissing = true;
      } catch {
        teacherMissing = true;
      }

      // 3. Acoustic Comparison (MFCC + DTW) — strictly un-padded trimmed speech
      let mfccScore = null;
      let rhythmScore = null;
      let durationScore = null;

      if (!teacherMissing && teacherTrim) {
        const teacherMfccs = extractMFCCs(teacherTrim.trimmed);
        const userMfccs = extractMFCCs(userTrim.trimmed);
        mfccScore = compareMFCC_DTW(teacherMfccs, userMfccs);
        rhythmScore = compareTrimmedRhythm(teacherTrim.trimmed, userTrim.trimmed);
        durationScore = compareDuration(teacherTrim.duration, userTrim.duration);
      }

      // 4. Primary Phoneme Evaluation via tajweed-v2 (25.9 MB plain WASM, solo by default)
      const targetMeta = phrase?.arabic ? buildTajweedTarget(phrase.arabic, phrase) : null;
      let tajweedEval = null;
      let confusionResult = null;
      let phonemeScore = null;
      let engineUsed = 'mfcc+dtw';
      let asrDtype = null;
      let workerError = null;
      let studentHeard = null;
      let wav2vecHeard = null;
      const mergedMistakes = new Set();

      if (targetMeta && targetMeta.units.length > 0) {
        try {
          const tjCopy = new Float32Array(userTrim.trimmed);
          const tjRes = await callTajweedWorker('transcribe', { audioData: tjCopy }, [tjCopy.buffer]);
          if (tjRes?.text !== undefined) {
            studentHeard = tjRes.text.trim();
            asrDtype = 'tajweed-v2';
            tajweedEval = evaluateTajweedRecognized(studentHeard, targetMeta);
            phonemeScore = tajweedEval.accuracy;
            tajweedEval.detectedMistakes.forEach((m) => mergedMistakes.add(m));
            engineUsed = teacherMissing ? 'tajweed-v2-only' : 'tajweed-v2+mfcc';
          }
        } catch (err) {
          workerError = err?.message || 'tajweed-v2 failed';
          console.warn('[AudioAnalysisService] tajweed-v2 unavailable, falling back:', workerError);
        }
      }

      const noSpeechOrTooNoisy = Boolean(
        tajweedEval && (!studentHeard || studentHeard === '(none)' || studentHeard === '(empty)' || (tajweedEval.accuracy ?? 0) < 30)
      );
      if (noSpeechOrTooNoisy) {
        mergedMistakes.clear();
      }

      // 4b. Timed pause detector:
      // - Mid-phrase Hamzat al-Wasl verses (e.g. Bismillah / Al-Hamdu / Rabbil-3alameen): > 430ms triggers strict wasl_break (< 80%)
      // - Non-Wasl verses (e.g. Fatiha 1:5 Iyyaka na'budu wa iyyaka nasta'een): brief clause breaths <= 800ms do NOT invalidate prayer;
      //   only a jarring > 800ms stall triggers a flow_stall cap (< 80%), while 431-800ms shows a gentle tip without capping.
      const wordCount = (targetMeta?.words?.length || (phrase?.arabic || '').trim().split(/\s+/).filter(Boolean).length);
      const hasMidPhraseWasl = (targetMeta?.waslBoundaries?.length || 0) > 0;
      const isLongMultiClauseVerse = wordCount >= 8;
      if (!noSpeechOrTooNoisy && wordCount > 1 && hasMidPhraseWasl && !isLongMultiClauseVerse && userTrim.maxMidPauseMs > 430) {
        mergedMistakes.add('wasl_break');
      } else if (!noSpeechOrTooNoisy && wordCount > 1 && isLongMultiClauseVerse && userTrim.maxMidPauseMs > 1700) {
        mergedMistakes.add('flow_stall');
      } else if (!noSpeechOrTooNoisy && wordCount > 1 && !hasMidPhraseWasl && userTrim.maxMidPauseMs > 800) {
        mergedMistakes.add('flow_stall');
      }

      // 4c. Targeted Sequential Wav2Vec2 q4 Cross-Check ONLY on memorized ح phrases
      //     (runs even if tajweed-v2 already failed another rule like Al- so BOTH errors trigger;
      //      skips if noSpeechOrTooNoisy or if tajweed-v2 already caught ha_confusion itself).
      let wav2vecStatus = 'N/A';
      if (!noSpeechOrTooNoisy && tajweedEval && phrase?.needsWav2VecCrossCheck) {
        if (mergedMistakes.has('ha_confusion')) {
          wav2vecStatus = 'Skipped (v2 caught ح)';
        } else {
          try {
            const userNormAudio = normalizeAudioGain(userTrim.trimmed);
            const asrPadded = padWithDigitalSilence(userNormAudio, TARGET_SAMPLE_RATE, 350, 15);
            const w2Copy = new Float32Array(asrPadded);
            const w2Res = await callWorker(
              'transcribe',
              { audioData: w2Copy, sampleRate: TARGET_SAMPLE_RATE },
              [w2Copy.buffer]
            );
            const w2Text = (w2Res?.text || '').trim();
            if (w2Text) {
              wav2vecHeard = w2Text;
              asrDtype = 'tajweed-v2+q4';
              engineUsed = teacherMissing ? 'tajweed-v2+wav2vec2' : 'tajweed-v2+wav2vec2+mfcc';
              const haSwaps = checkWav2VecHaSwapOnly(wav2vecHeard, phrase.arabic);
              if (haSwaps) {
                mergedMistakes.add('ha_confusion');
                tajweedEval.mistakeDetails.push(...haSwaps);
                wav2vecStatus = 'Flagged (ح→هـ)';
              } else {
                wav2vecStatus = 'Clean';
              }
            } else {
              wav2vecStatus = 'Empty';
            }
          } catch (w2Err) {
            const reason = w2Err?.message || 'worker error';
            wav2vecStatus = `Skipped (${reason})`;
            console.warn('[AudioAnalysisService] Optional Wav2Vec2 cross-check skipped:', reason);
          }
        }
      } else if (!phrase?.needsWav2VecCrossCheck && workerInstance) {
        // Free Wav2Vec2 RAM immediately when practicing non-cross-check phrases (like Fatiha 1:7)
        unloadWav2Vec2Worker();
      }

      // 4d. Device Fallback if tajweed-v2 was unavailable: try Wav2Vec2 -> Web Speech -> MFCC-only
      if (!tajweedEval && phrase?.arabic && !workerFailed) {
        try {
          const userNormAudio = normalizeAudioGain(userTrim.trimmed);
          const asrPadded = padWithDigitalSilence(userNormAudio, TARGET_SAMPLE_RATE, 350, 15);
          const audioCopy = new Float32Array(asrPadded);
          const workerRes = await callWorker(
            'transcribe',
            { audioData: audioCopy, sampleRate: TARGET_SAMPLE_RATE },
            [audioCopy.buffer]
          );
          if (workerRes?.text !== undefined) {
            studentHeard = workerRes.text.trim();
            asrDtype = workerRes.dtype || 'q4';
            confusionResult = analyzeArabicConfusion(studentHeard, phrase.arabic, null);
            phonemeScore = confusionResult?.accuracy ?? null;
            (confusionResult?.detectedMistakes || []).forEach((m) => mergedMistakes.add(m));
            engineUsed = teacherMissing ? 'wav2vec2-only' : 'wav2vec2+mfcc';
          }
        } catch (err) {
          workerError = err?.message || 'Worker failed';
        }
      }

      if (!tajweedEval && confusionResult === null && liveTranscriptHint && phrase?.arabic) {
        studentHeard = liveTranscriptHint.trim();
        confusionResult = analyzeArabicConfusion(studentHeard, phrase.arabic, null);
        phonemeScore = confusionResult?.accuracy ?? null;
        (confusionResult?.detectedMistakes || []).forEach((m) => mergedMistakes.add(m));
        engineUsed = teacherMissing ? 'webspeech-only' : 'webspeech+mfcc';
      }

      // 5. Missing-Reference + Worker-Unavailable Safety
      if (teacherMissing && phonemeScore === null) {
        return {
          score: 0,
          passed: false,
          durationScore: 0,
          rhythmScore: 0,
          clarityScore: 0,
          details: [
            {
              type: 'Reference Audio Needed 🎧',
              message: 'No teacher recording is uploaded for this phrase yet, and offline AI speech recognition could not load on this device.',
              advice: 'Upload a teacher recording in Teacher Mode or connect to the internet once to cache the Arabic speech model.',
            },
          ],
        };
      }

      // 6. Compute Weighted Score + Strict Ja'fari Validity Cap (< 80% on any real mistake)
      let totalScore = 0;
      if (phonemeScore !== null && mfccScore !== null) {
        totalScore = Math.round(phonemeScore * 0.72 + mfccScore * 0.28);
      } else if (phonemeScore !== null) {
        totalScore = phonemeScore;
      } else {
        totalScore = Math.round(mfccScore * 0.75 + durationScore * 0.25);
      }

      const mistakeCount = mergedMistakes.size;
      if (!noSpeechOrTooNoisy && mistakeCount > 0) {
        const penalty = Math.min(28, 10 + (mistakeCount - 1) * 7);
        const maxAllowedCap = Math.max(45, 76 - (mistakeCount - 1) * 5);
        totalScore = Math.max(25, Math.min(totalScore - penalty, maxAllowedCap));
      } else if (!noSpeechOrTooNoisy && wordCount > 1 && hasMidPhraseWasl && !isLongMultiClauseVerse && userTrim.maxMidPauseMs > 430) {
        totalScore = Math.max(25, Math.min(totalScore - 10, 76));
      }

      const combinedConfusion = {
        recognizedLetters: studentHeard || confusionResult?.recognizedLetters || '',
        targetLetters: targetMeta?.canonicalText || confusionResult?.targetLetters || '',
        detectedMistakes: Array.from(mergedMistakes),
        specificSwaps: noSpeechOrTooNoisy ? [] : (tajweedEval?.mistakeDetails || confusionResult?.specificSwaps || []),
      };

      const result = buildPrecisionFeedback({
        totalScore,
        durationScore,
        rhythmScore,
        mfccScore,
        phonemeScore,
        confusionResult: combinedConfusion,
        tajweedEval,
        noSpeechOrTooNoisy,
        isLongMultiClauseVerse,
        hasMidPhraseWasl,
        phrase,
        tDur: teacherTrim?.duration || null,
        uDur: userTrim.duration,
        rawDurationMs: userTrim.rawDurationMs,
        trimmedDurationMs: userTrim.trimmedDurationMs,
        maxMidPauseMs: userTrim.maxMidPauseMs,
        studentHeard,
        wav2vecHeard,
        expectedCanonical: targetMeta?.canonicalText || null,
        teacherMissing,
        engineUsed,
        asrDtype,
      });
      if (workerError) result.debug.workerError = workerError;
      result.debug.wav2vecStatus = wav2vecStatus;
      result.debug.pauseDebug = userTrim.pauseDebug || null;
      result.debug.recorderMode =
        userBlob?.recorderMode || (userBlob?.type ? `blob (${userBlob.type})` : null);
      result.debug.capturedMs = userBlob?.capturedMs ?? userTrim.rawDurationMs ?? null;
      return result;
    } catch (err) {
      console.error('[AudioAnalysisService] Analysis failed:', err);
      return {
        score: 0,
        passed: false,
        details: [
          {
            type: 'Analysis Error',
            message: 'Could not process your microphone audio.',
            advice: 'Please ensure microphone permissions are granted and try recording again.',
          },
        ],
      };
    } finally {
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    }
  },

  /**
   * Superadmin Sandbox: Warm up tajweed-v2 ONNX worker and return config vocabulary.
   */
  warmupTajweedV2Sandbox: async () => {
    return await callTajweedWorker('warmup');
  },

  /**
   * Superadmin Sandbox: Run ANY Blob or audio URL through the standalone tajweed-v2
   * ONNX worker without modifying production Wav2Vec2/MFCC scoring or trimming speech edges.
   */
  testTajweedV2Sandbox: async (audioSource) => {
    let audioCtx = null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtx();
      const audio16k = await decodeTo16kMono(audioCtx, audioSource);
      const copy = new Float32Array(audio16k);
      return await callTajweedWorker('transcribe', { audioData: copy }, [copy.buffer]);
    } finally {
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    }
  },

  /**
   * Superadmin Sandbox (Phase 1): Run ANY Blob/URL strictly through the existing
   * Wav2Vec2 q4 worker using the same preprocessing as analyzeAudio, without
   * altering student-facing scoring.
   */
  testWav2Vec2RawSandbox: async (audioSource) => {
    let audioCtx = null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtx();
      const t0 = performance.now();
      const audio16k = await decodeTo16kMono(audioCtx, audioSource);
      const trim = trimSilence(audio16k, TARGET_SAMPLE_RATE);
      if (trim.isSilent) {
        return {
          text: '(silent)',
          dtype: null,
          rawDurationMs: trim.rawDurationMs,
          trimmedDurationMs: 0,
          maxMidPauseMs: 0,
          inferenceMs: Math.round(performance.now() - t0),
        };
      }
      const normAudio = normalizeAudioGain(trim.trimmed);
      const asrPadded = padWithDigitalSilence(normAudio, TARGET_SAMPLE_RATE, 350, 15);
      const copy = new Float32Array(asrPadded);
      const workerRes = await callWorker(
        'transcribe',
        { audioData: copy, sampleRate: TARGET_SAMPLE_RATE },
        [copy.buffer]
      );
      return {
        text: (workerRes?.text || '').trim() || '(empty)',
        dtype: workerRes?.dtype || 'q4',
        rawDurationMs: trim.rawDurationMs,
        trimmedDurationMs: trim.trimmedDurationMs,
        maxMidPauseMs: trim.maxMidPauseMs,
        inferenceMs: Math.round(performance.now() - t0),
      };
    } finally {
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    }
  },
};

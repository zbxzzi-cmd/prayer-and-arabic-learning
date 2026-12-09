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

const TARGET_SAMPLE_RATE = 16000;
const WORKER_TIMEOUT_MS = 120000; // Allow up to 120s for first-time ONNX model download/cache

let workerInstance = null;
let workerFailed = false;
let pendingRequests = new Map();
let reqCounter = 0;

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
      console.warn('[AudioAnalysisService] Worker error, switching to MFCC+DTW fallback:', err);
      workerFailed = true;
      for (const [, pending] of pendingRequests) {
        clearTimeout(pending.timer);
        pending.reject(new Error('Worker crashed or blocked'));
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
    workerFailed = true;
    return null;
  }
}

function callWorker(type, payload = {}, transfer = []) {
  return new Promise((resolve, reject) => {
    const worker = getOrCreateWorker();
    if (!worker) {
      reject(new Error('Wav2Vec2 worker unavailable'));
      return;
    }

    const requestId = ++reqCounter;
    const timer = setTimeout(() => {
      pendingRequests.delete(requestId);
      reject(new Error('Wav2Vec2 worker timed out'));
    }, WORKER_TIMEOUT_MS);

    pendingRequests.set(requestId, { resolve, reject, timer });

    try {
      worker.postMessage({ type, requestId, ...payload }, transfer);
    } catch (err) {
      clearTimeout(timer);
      pendingRequests.delete(requestId);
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
  if (!samples || samples.length === 0) {
    return { trimmed: new Float32Array(0), isSilent: true, duration: 0 };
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
  if (peakRms < 0.008) {
    return { trimmed: new Float32Array(0), isSilent: true, duration: 0 };
  }

  const threshold = Math.max(0.01, peakRms * 0.08);
  let startFrame = -1;
  let endFrame = -1;

  for (let f = 0; f < frameRms.length; f++) {
    if (frameRms[f] >= threshold) {
      if (startFrame === -1) startFrame = f;
      endFrame = f;
    }
  }

  if (startFrame === -1) {
    return { trimmed: new Float32Array(0), isSilent: true, duration: 0 };
  }

  // 50ms padding (5 frames) preserves gentle onset/offset consonants (ح, هـ, س)
  const padFrames = 5;
  const startSample = Math.max(0, (startFrame - padFrames) * frameLen);
  const endSample = Math.min(samples.length, (endFrame + 1 + padFrames) * frameLen);
  const trimmed = samples.slice(startSample, endSample);

  return {
    trimmed,
    isSilent: trimmed.length < sampleRate * 0.08,
    duration: trimmed.length / sampleRate,
  };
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
  // Typical matching utterance has avgCost ~0.06..0.16; poor mismatch > 0.35
  const score = Math.round(Math.max(35, Math.min(100, 112 - avgCost * 210)));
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

function analyzeArabicConfusion(recognizedRaw, targetArabic) {
  if (!recognizedRaw || !targetArabic) {
    return null;
  }

  const recognizedLetters = normalizeArabicText(recognizedRaw);
  const { phoneticTarget, sunWords, moonWords } = buildPhoneticTarget(targetArabic);

  if (!recognizedLetters) {
    return {
      accuracy: 0,
      recognizedLetters: '',
      targetLetters: phoneticTarget,
      detectedMistakes: [],
    };
  }

  const alignment = alignCharacters(phoneticTarget, recognizedLetters);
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

  // Check Sun-Letter assimilation mistakes (explicit 'ل' pronounced before a Sun Letter)
  for (const sw of sunWords) {
    const stem = sw.clean.slice(2, 5); // e.g., رحم from الرحمن
    if (stem && recognizedLetters.includes('ل' + stem)) {
      recordSwap('sun_letter_lam', `${sw.word} (silent ل)`, `ل${stem}`);
    }
  }

  // Check Moon-Letter Lam omission (missing 'ل' before a Moon Letter)
  for (const mw of moonWords) {
    const stem = mw.clean.slice(2, 5); // e.g., حمد from الحمد
    if (stem && !recognizedLetters.includes('ل' + stem) && recognizedLetters.includes(stem)) {
      recordSwap('moon_letter_lam', `${mw.word} (clear ل)`, stem);
    }
  }

  return {
    accuracy: alignment.accuracy,
    recognizedLetters,
    targetLetters: phoneticTarget,
    detectedMistakes: Array.from(mistakeSet),
    specificSwaps,
  };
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
  phrase,
  tDur,
  uDur,
  teacherMissing,
  engineUsed,
}) {
  const details = [];
  const passed = totalScore >= 80;
  const guide = phrase?.feedback_guide || {};
  const mistakes = new Set(confusionResult?.detectedMistakes || []);
  const hasConfusionData = Boolean(confusionResult);

  // 1. Word Connection / Wasl & Flow (only show if score < 80 AND rhythm genuinely dipped — never dock points just for pausing)
  if (!passed && rhythmScore !== null && rhythmScore < 72) {
    if (phrase?.id?.includes('fatiha_1') || phrase?.arabic?.includes('الرَّحْمَٰنِ')) {
      details.push({
        type: 'Word Connection (Hamzat al-Wasl) 🌊',
        message: 'It sounded like the words were separated instead of gliding smoothly together!',
        advice:
          'In "Bismil laher RaHmannir RaHeem", the words are not meant to be read as separate units. The connecting Alif becomes silent when you are in the middle of recitation, so you slide straight from one word into the next.\n\nTry saying it like a single smooth phrase flowing out on one breath. Imagine you are pouring water from a jug — steady and continuous, never stopping mid-pour!',
      });
    } else {
      details.push({
        type: 'Flow & Connection 🌊',
        message: 'Try letting the words flow smoothly into each other without breaking the connection.',
        advice:
          'When reciting continuously, connecting Alifs at the start of words become silent so you glide directly from one word into the next.\n\nImagine your voice is a single ribbon being pulled out — it should flow steadily without breaking in the middle!',
      });
    }
  }

  // 2. Precision Letter / Tajweed Cards
  //    - When Wav2Vec2/WebSpeech transcript is available (hasConfusionData), trigger ONLY on actual detected swaps.
  //    - When in MFCC+DTW fallback mode (!hasConfusionData) and !passed, surface the phrase's relevant Sun/Moon & Two H rules + videos.
  const targetedCards = [];

  // 2a. Two H Letters (ح vs هـ)
  const showHaCard =
    mistakes.has('ha_confusion') ||
    (!hasConfusionData && !passed && (phrase?.arabic?.includes('ح') || phrase?.arabic?.includes('الرَّحْمَٰنِ') || phrase?.arabic?.includes('الرَّحِيمِ') || phrase?.arabic?.includes('الْحَمْدُ')));

  if (showHaCard) {
    targetedCards.push({
      type: passed ? 'Gentle Polish: The Two H Letters (ح vs هـ) 🗣️' : 'The Two H Letters (ح vs هـ) 🗣️',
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

  // 2b. Deep 'Ayn (ع)
  const showAynCard =
    mistakes.has('ayn_confusion') ||
    (!hasConfusionData && !passed && phrase?.arabic?.includes('ع'));

  if (showAynCard) {
    targetedCards.push({
      type: passed ? "Gentle Polish: The Deep 'Ayn (ع / 3) 🎙️" : "Deep 'Ayn (ع / 3) Articulation 🎙️",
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

  // 2c. Sun vs Moon Letters (ال)
  const showSunMoonCard =
    mistakes.has('sun_letter_lam') ||
    mistakes.has('moon_letter_lam') ||
    (!hasConfusionData && !passed && (phrase?.arabic?.includes('ال') || phrase?.arabic?.includes('الرَّحْمَٰنِ') || phrase?.arabic?.includes('الرَّحِيمِ') || phrase?.arabic?.includes('الدِّينِ') || phrase?.arabic?.includes('الْحَمْدُ')));

  if (showSunMoonCard) {
    const msg = mistakes.has('sun_letter_lam')
      ? "In your recording, we heard the 'L' sound of 'Al-' coming through — but here it becomes completely silent because of a Sun Letter!"
      : mistakes.has('moon_letter_lam')
      ? "Make sure the 'L' sound of 'Al-' comes through clearly here, because it is followed by a Moon Letter!"
      : "Double-check the Sun & Moon Letters rule for 'Al-' (ال) in this verse — make sure silent 'L's are skipped and Moon 'L's are pronounced clearly!";

    targetedCards.push({
      type: passed ? "Gentle Polish: Sun vs Moon Letters ('Al-') ☀️🌙" : "Sun vs Moon Letters Rule ('Al-') ☀️🌙",
      message: msg,
      advice:
        "Let's keep this super simple:\n\n1️⃣ SUN LETTERS: When a letter after \"Al-\" has a little \"w\" mark (Shaddah ّ) above it, skip the \"L\" completely and double the next letter — just like the silent 'k' in English \"know\" or the silent 'w' in \"write\"! Example: \"Ar-RaHman\" (not \"Al-RaHman\").\n\n2️⃣ MOON LETTERS: These letters are \"friendly\" with the \"L\", so you pronounce \"Al-\" clearly and fully. Example: \"Al-Hamdu\".",
      video_link: {
        url: 'https://www.youtube.com/watch?v=uae_6YcB31I',
        title: 'Sun & Moon Letters Explained — Full Video Lesson',
      },
    });
  }

  // 2d. Heavy Letters (Tafkheem): ق/ك, ص/س, ض/د, ط/ت, ظ/ذ
  const heavyMistakes = ['qaf_kaf', 'sad_sin', 'dad_dal', 'ta_ta', 'za_confusion'].filter(m =>
    mistakes.has(m)
  );
  if (heavyMistakes.length > 0) {
    const swapLabels = {
      qaf_kaf: 'ق sounded closer to a light ك (k)',
      sad_sin: 'ص sounded closer to a light س (s)',
      dad_dal: 'ض sounded closer to a light د (d)',
      ta_ta: 'ط sounded closer to a light ت (t)',
      za_confusion: 'ظ sounded closer to a light ذ/ز (z)',
    };
    targetedCards.push({
      type: passed ? 'Gentle Polish: Full-Mouth Letters ⚖️' : 'Full-Mouth Letters (Tafkheem) ⚖️',
      message: `A heavy letter sounded a little light: ${heavyMistakes.map(m => swapLabels[m]).join('; ')}.`,
      advice:
        'Some Arabic letters (like ق, ص, ض, ط, ظ) are "full-mouth" letters — imagine holding a tiny bit of warm air in the back of your mouth and raising the back of your tongue so the sound feels rich and round rather than flat. Every practice session gets you closer! 🧘‍♂️',
    });
  }

  // Cap gentle polish cards to 2 when user passed (80%-94%)
  if (passed && totalScore < 95 && targetedCards.length > 0) {
    details.push(...targetedCards.slice(0, 2));
  } else if (!passed) {
    details.push(...targetedCards);
  }

  // Honest fallback guidance when Wav2Vec2/WebSpeech wasn't available
  if (!hasConfusionData && !passed) {
    details.push({
      type: 'Let’s Polish the Sound Together 🎯',
      message: 'We compared the melody and mouth-shape of your recording with the teacher, and there is just a little room to tighten it up!',
      advice:
        'Listen to the teacher recording once more, pay close attention to how long each vowel is held, and give it another relaxed try — you are doing great!',
    });
  }

  // 3. Pacing / Madd Check
  if (tDur && uDur && uDur / tDur < 0.72 && !passed) {
    details.push({
      type: 'Take Your Time with Long Vowels 🏎️',
      message: 'Whoa, speed racer! Your timing was noticeably faster than the teacher — some vowels need a little more room to breathe.',
      advice:
        'Imagine pulling a ribbon slowly through your fingers — give elongated vowels (like "Raaahmaaan" and "RaHeeem") a gentle 2-count stretch so they feel calm and melodic.',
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
    details.unshift({
      type: 'Mastery Check ✨',
      message:
        mistakes.size === 0
          ? "Masha'Allah, simply beautiful! 🎉"
          : "Masha'Allah, you passed! 🎉 Take a look at the gentle tip below if you'd like to polish it even further.",
      advice:
        (guide.key_points?.length ? `You've done a lovely job with: ${guide.key_points.join(' • ')}. ` : '') +
        (teacherMissing
          ? 'Keep up this wonderful momentum!'
          : 'Your flow and pronunciation are coming together beautifully. Keep up this incredible energy! 🌟'),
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
    rawTranscript: confusionResult ? confusionResult.recognizedLetters : null,
    detectedMistakes: Array.from(mistakes),
    analysisEngine: engineUsed,
    teacherMissing,
    details,
    debug: {
      durationScore,
      rhythmScore,
      mfccScore,
      phonemeScore,
      mistakes: Array.from(mistakes),
      recognizedLetters: confusionResult?.recognizedLetters || '',
      targetLetters: confusionResult?.targetLetters || '',
    },
  };
}

// ── 6. PUBLIC SERVICE API ────────────────────────────────────────────────────

export const AudioAnalysisService = {
  /**
   * Optional lazy pre-loader for the Wav2Vec2 worker (safe to call on PronunciationLab mount).
   */
  warmupModel: async () => {
    try {
      await callWorker('warmup');
      return true;
    } catch {
      return false;
    }
  },

  isWebSpeechAvailable: isWebSpeechSupported,

  analyzeAudio: async (teacherSrc, userBlob, phrase = null, liveTranscriptHint = null) => {
    let audioCtx = null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtx();

      // 1. Decode & resample user recording to 16kHz mono + trim silence
      const user16k = await decodeTo16kMono(audioCtx, userBlob);
      const userTrim = trimSilence(user16k, TARGET_SAMPLE_RATE);

      if (userTrim.isSilent) {
        return {
          score: 0,
          passed: false,
          durationScore: 0,
          rhythmScore: 0,
          clarityScore: 0,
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

      // 3. Acoustic Comparison (MFCC + DTW) if teacher audio exists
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

      // 4. Raw Phoneme/Letter Recognition via Wav2Vec2 Web Worker (lazy try/catch)
      let confusionResult = null;
      let phonemeScore = null;
      let engineUsed = 'mfcc+dtw';
      let workerError = null;

      if (phrase?.arabic && !workerFailed) {
        try {
          // Clone trimmed Float32Array so we can transfer cleanly without detaching userTrim
          const audioCopy = new Float32Array(userTrim.trimmed);
          const workerRes = await callWorker(
            'transcribe',
            { audioData: audioCopy, sampleRate: TARGET_SAMPLE_RATE },
            [audioCopy.buffer]
          );

          if (workerRes?.text !== undefined) {
            confusionResult = analyzeArabicConfusion(workerRes.text, phrase.arabic);
            phonemeScore = confusionResult?.accuracy ?? null;
            engineUsed = teacherMissing ? 'wav2vec2-only' : 'wav2vec2+mfcc';
          }
        } catch (err) {
          workerError = err?.message || 'Worker failed';
          console.warn('[AudioAnalysisService] Wav2Vec2 unavailable, using MFCC+DTW fallback:', workerError);
        }
      }

      // 4b. If Wav2Vec2 worker failed/timed out and a Web Speech API live transcript hint was provided, use it!
      if (confusionResult === null && liveTranscriptHint && phrase?.arabic) {
        confusionResult = analyzeArabicConfusion(liveTranscriptHint, phrase.arabic);
        phonemeScore = confusionResult?.accuracy ?? null;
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

      // 6. Compute Weighted Score (never dock points for natural pauses!)
      let totalScore = 0;
      if (phonemeScore !== null && mfccScore !== null) {
        // Best mode: Wav2Vec2 Phoneme Recognition (70%) + Teacher MFCC Vocal Match (30%)
        totalScore = Math.round(phonemeScore * 0.7 + mfccScore * 0.3);
      } else if (phonemeScore !== null) {
        // Teacher reference audio missing -> grade directly from Wav2Vec2 phoneme match
        totalScore = phonemeScore;
      } else {
        // Fallback mode: MFCC + DTW (75%) + Duration (25%) — no pause penalty!
        totalScore = Math.round(mfccScore * 0.75 + durationScore * 0.25);
      }

      const result = buildPrecisionFeedback({
        totalScore,
        durationScore,
        rhythmScore,
        mfccScore,
        phonemeScore,
        confusionResult,
        phrase,
        tDur: teacherTrim?.duration || null,
        uDur: userTrim.duration,
        teacherMissing,
        engineUsed,
      });
      if (workerError) result.debug.workerError = workerError;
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
};

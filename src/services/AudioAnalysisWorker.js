/**
 * AudioAnalysisWorker.js — Web Worker for in-browser Arabic Wav2Vec2 CTC phoneme/letter decoding.
 *
 * Uses @huggingface/transformers directly with AutoFeatureExtractor + AutoModelForCTC
 * and vocab.json greedy CTC decoding (bypassing AutoTokenizer/pipeline, since this
 * model uses vocab.json + preprocessor_config.json instead of tokenizer.json).
 */

import { AutoFeatureExtractor, AutoModelForCTC, env } from '@huggingface/transformers';

export const ARABIC_ASR_MODEL_ID =
  'onnx-community/wav2vec2-base-arabic-without-reused-en-token-ids-v1-ONNX';
const VOCAB_URL = `https://huggingface.co/onnx-community/wav2vec2-base-arabic-without-reused-en-token-ids-v1-ONNX/resolve/main/vocab.json`;

env.allowLocalModels = false;
env.useBrowserCache = true;
if (env.backends?.onnx?.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.proxy = false;
}

let enginePromise = null;
let workerFailedPermanently = false;

async function fetchVocabMap() {
  let vocabJson = null;

  // Try Cache API first so vocab.json is available offline after first load
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open('arabic-asr-vocab-v1');
      const cachedRes = await cache.match(VOCAB_URL);
      if (cachedRes) {
        vocabJson = await cachedRes.json();
      } else {
        const netRes = await fetch(VOCAB_URL);
        if (!netRes.ok) throw new Error(`Failed to fetch vocab.json (${netRes.status})`);
        await cache.put(VOCAB_URL, netRes.clone());
        vocabJson = await netRes.json();
      }
    } catch {
      // Fallback to direct fetch below
    }
  }

  if (!vocabJson) {
    const res = await fetch(VOCAB_URL);
    if (!res.ok) throw new Error(`Failed to fetch vocab.json (${res.status})`);
    vocabJson = await res.json();
  }

  const idToChar = {};
  for (const [token, id] of Object.entries(vocabJson)) {
    idToChar[Number(id)] = token;
  }

  const padId = vocabJson['<pad>'] ?? vocabJson['[PAD]'] ?? 0;
  return { idToChar, padId };
}

async function getCTCEngine() {
  if (workerFailedPermanently) {
    throw new Error('Wav2Vec2 worker unavailable on this device');
  }
  if (enginePromise) return enginePromise;

  const progress_callback = (info) => {
    self.postMessage({
      type: 'model-progress',
      status: info?.status || 'downloading',
      file: info?.file || '',
      progress: typeof info?.progress === 'number' ? Math.round(info.progress) : null,
    });
  };

  enginePromise = (async () => {
    try {
      const [{ idToChar, padId }, featureExtractor] = await Promise.all([
        fetchVocabMap(),
        AutoFeatureExtractor.from_pretrained(ARABIC_ASR_MODEL_ID, { progress_callback }),
      ]);

      const activeDtype = 'q4';
      const model = await AutoModelForCTC.from_pretrained(ARABIC_ASR_MODEL_ID, {
        dtype: 'q4',
        device: 'wasm',
        progress_callback,
      });

      return { featureExtractor, model, idToChar, padId, dtype: activeDtype };
    } catch (err) {
      workerFailedPermanently = true;
      enginePromise = null;
      throw err;
    }
  })();

  return enginePromise;
}

function greedyCTCDecode(logits, idToChar, padId) {
  const dims = logits?.dims || [];
  const data = logits?.data;
  if (!data || dims.length < 3) return '';

  const numFrames = dims[1];
  const vocabSize = dims[2];
  const skipTokens = new Set(['<pad>', '<unk>', '<s>', '</s>', '[PAD]', '[UNK]', '[CLS]', '[SEP]']);

  let prevId = -1;
  let out = '';

  for (let t = 0; t < numFrames; t++) {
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
      if (bestId !== padId) {
        const token = idToChar[bestId];
        if (token && !skipTokens.has(token)) {
          out += token === '|' ? ' ' : token;
        }
      }
      prevId = bestId;
    }
  }

  return out.replace(/\s+/g, ' ').trim();
}

self.addEventListener('message', async (event) => {
  const { type, requestId, audioData } = event.data || {};

  if (type === 'warmup') {
    try {
      const engine = await getCTCEngine();
      self.postMessage({ type: 'ready', requestId, modelId: ARABIC_ASR_MODEL_ID, dtype: engine.dtype });
    } catch (err) {
      self.postMessage({
        type: 'error',
        requestId,
        error: err?.message || 'Model initialization failed',
      });
    }
    return;
  }

  if (type === 'transcribe') {
    try {
      const { featureExtractor, model, idToChar, padId, dtype } = await getCTCEngine();
      const samples =
        audioData instanceof Float32Array ? audioData : new Float32Array(audioData || []);

      if (samples.length === 0) {
        self.postMessage({
          type: 'result',
          requestId,
          text: '',
          modelId: ARABIC_ASR_MODEL_ID,
          dtype,
        });
        return;
      }

      let inputs = null;
      let outputs = null;
      let rawText = '';
      try {
        inputs = await featureExtractor(samples);
        outputs = await model(inputs);
        rawText = greedyCTCDecode(outputs.logits, idToChar, padId);
      } finally {
        if (inputs) {
          for (const val of Object.values(inputs)) {
            try {
              val?.ort_tensor?.dispose?.();
              val?.dispose?.();
            } catch {
              // Ignore disposal errors
            }
          }
        }
        if (outputs) {
          for (const val of Object.values(outputs)) {
            try {
              val?.ort_tensor?.dispose?.();
              val?.dispose?.();
            } catch {
              // Ignore disposal errors
            }
          }
        }
      }

      self.postMessage({
        type: 'result',
        requestId,
        text: rawText,
        modelId: ARABIC_ASR_MODEL_ID,
        dtype,
      });
    } catch (err) {
      self.postMessage({
        type: 'error',
        requestId,
        error: err?.message || 'Wav2Vec2 transcription failed',
      });
    }
  }
});

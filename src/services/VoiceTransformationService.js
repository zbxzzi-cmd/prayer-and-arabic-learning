/**
 * VoiceTransformationService — Client-Side Pitch & Formant Voice Transformation
 *
 * Transforms teacher recitation audio between Brother (Male) and Sister (Female) voices
 * while preserving 100% of the original Tajweed, pronunciation, timing, speed,
 * vowel elongations (Madd), stops (Waqf), and pauses.
 *
 * Uses Granular SOLA (Synchronized Overlap-Add) with Hann windowing for time-invariant
 * pitch shifting, paired with parametric Biquad formant filters to simulate
 * natural vocal tract resonances (chest resonance vs head voice clarity).
 */

const STORAGE_KEY_STUDENT_VOICE = 'salat-student-reciter-voice';
const STORAGE_KEY_TEACHER_BASE = 'salat-teacher-base-gender';

export const VOICE_TYPES = {
  BROTHER: 'brother', // Male voice
  SISTER: 'sister'    // Female voice
};

export const TEACHER_BASE_GENDERS = {
  MALE: 'male',
  FEMALE: 'female'
};

// Preset configurations for high-fidelity voice transformation
export const VOICE_PRESETS = {
  // Male teacher -> Sister voice: +5.0 semitones, reduced chest resonance, boosted head formants
  MALE_TO_SISTER: {
    semitones: 5.0,
    formantLowShelfHz: 160,
    formantLowShelfGain: -3.5, // Remove chest rumble
    formantPeakHz: 2300,
    formantPeakGain: 3.0,      // Boost 2nd/3rd feminine formant
    formantPeakQ: 1.2,
    formantHighShelfHz: 4800,
    formantHighShelfGain: 2.0  // Airy vocal presence & Tajweed fricative clarity
  },
  // Female teacher -> Brother voice: -5.0 semitones, enhanced chest resonance, warmed lower-mids
  FEMALE_TO_BROTHER: {
    semitones: -5.0,
    formantLowShelfHz: 140,
    formantLowShelfGain: 3.5,  // Deep masculine chest resonance
    formantPeakHz: 450,
    formantPeakGain: 2.0,      // Baritone body
    formantPeakQ: 1.0,
    formantHighShelfHz: 5200,
    formantHighShelfGain: -2.0 // Smooth treble roll-off
  },
  // Subtle enhancement if already same gender
  SUBTLE_BROTHER: {
    semitones: 0,
    formantLowShelfHz: 140,
    formantLowShelfGain: 1.5,
    formantPeakHz: 400,
    formantPeakGain: 1.0,
    formantPeakQ: 1.0,
    formantHighShelfHz: 5000,
    formantHighShelfGain: 0
  },
  SUBTLE_SISTER: {
    semitones: 0,
    formantLowShelfHz: 160,
    formantLowShelfGain: -1.0,
    formantPeakHz: 2400,
    formantPeakGain: 1.5,
    formantPeakQ: 1.2,
    formantHighShelfHz: 4800,
    formantHighShelfGain: 1.0
  }
};

/**
 * Get preferred student reciter voice from localStorage.
 * Defaults to 'brother'.
 */
export function getStudentVoice() {
  try {
    const val = localStorage.getItem(STORAGE_KEY_STUDENT_VOICE);
    if (val === VOICE_TYPES.BROTHER || val === VOICE_TYPES.SISTER) {
      return val;
    }
  } catch (e) {
    console.warn('[VoiceTransformationService] Failed to read student voice:', e);
  }
  return VOICE_TYPES.BROTHER;
}

/**
 * Set preferred student reciter voice and emit global event.
 * @param {'brother'|'sister'} voice
 */
export function setStudentVoice(voice) {
  if (voice !== VOICE_TYPES.BROTHER && voice !== VOICE_TYPES.SISTER) return;
  try {
    localStorage.setItem(STORAGE_KEY_STUDENT_VOICE, voice);
    window.dispatchEvent(new CustomEvent('reciter-voice-change', { detail: { voice } }));
  } catch (e) {
    console.warn('[VoiceTransformationService] Failed to save student voice:', e);
  }
}

/**
 * Get teacher's base gender (the gender of the person recording).
 * Defaults to 'male'.
 */
export function getTeacherBaseGender() {
  try {
    const val = localStorage.getItem(STORAGE_KEY_TEACHER_BASE);
    if (val === TEACHER_BASE_GENDERS.MALE || val === TEACHER_BASE_GENDERS.FEMALE) {
      return val;
    }
  } catch (e) {
    console.warn('[VoiceTransformationService] Failed to read teacher base gender:', e);
  }
  return TEACHER_BASE_GENDERS.MALE;
}

/**
 * Set teacher's base gender.
 * @param {'male'|'female'} gender
 */
export function setTeacherBaseGender(gender) {
  if (gender !== TEACHER_BASE_GENDERS.MALE && gender !== TEACHER_BASE_GENDERS.FEMALE) return;
  try {
    localStorage.setItem(STORAGE_KEY_TEACHER_BASE, gender);
    window.dispatchEvent(new CustomEvent('teacher-base-change', { detail: { gender } }));
  } catch (e) {
    console.warn('[VoiceTransformationService] Failed to save teacher base gender:', e);
  }
}

// ── Audio DSP Algorithms ─────────────────────────────────────────────

/**
 * Encode a Float32Array of audio samples into a 16-bit PCM WAV Blob.
 */
function encodeWavBlob(channelData, sampleRate = 44100) {
  const numChannels = 1; // mono processing for clarity and speech accuracy
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = channelData.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  function writeString(offset, string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  // RIFF Chunk
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');

  // fmt subchunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true);  // AudioFormat = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample = 16

  // data subchunk
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Write PCM audio samples with clipping protection
  let offset = 44;
  for (let i = 0; i < channelData.length; i++) {
    const s = Math.max(-1, Math.min(1, channelData[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Time-invariant pitch shift using Granular SOLA with Hann windowing.
 * Preserves exact timing, syllable lengths, and pauses.
 */
function pitchShiftGranular(input, semitones, sampleRate) {
  if (Math.abs(semitones) < 0.05) {
    return new Float32Array(input);
  }

  const pitchRatio = Math.pow(2, semitones / 12);
  const grainDuration = 0.038; // 38ms optimal grain duration for vocal speech
  const grainSize = Math.floor(sampleRate * grainDuration);
  const hopSize = Math.floor(grainSize / 2); // 50% overlap

  const outputLength = input.length;
  const output = new Float32Array(outputLength);
  const windowSum = new Float32Array(outputLength);

  // Precompute Hann window
  const hann = new Float32Array(grainSize);
  for (let i = 0; i < grainSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (grainSize - 1)));
  }

  let inPos = 0;
  while (inPos + grainSize < input.length) {
    for (let i = 0; i < grainSize; i++) {
      const outIndex = inPos + i;
      if (outIndex >= outputLength) break;

      // Resample within grain around grain center
      const grainPos = (i - grainSize / 2) * pitchRatio + grainSize / 2;
      let sampleVal = 0;

      if (grainPos >= 0 && grainPos < grainSize - 1) {
        const idx = inPos + Math.floor(grainPos);
        const frac = grainPos - Math.floor(grainPos);
        if (idx + 1 < input.length) {
          sampleVal = input[idx] * (1 - frac) + input[idx + 1] * frac;
        } else if (idx < input.length) {
          sampleVal = input[idx];
        }
      }

      const w = hann[i];
      output[outIndex] += sampleVal * w;
      windowSum[outIndex] += w;
    }
    inPos += hopSize;
  }

  // Normalize by window overlap sum to prevent amplitude modulation
  for (let i = 0; i < outputLength; i++) {
    if (windowSum[i] > 1e-4) {
      output[i] /= windowSum[i];
    }
  }

  return output;
}

/**
 * Biquad filter (peaking, highshelf, lowshelf) for formant sculpting.
 */
function applyBiquad(samples, sampleRate, type, freq, gainDb, Q = 1.0) {
  if (Math.abs(gainDb) < 0.1) return samples;

  const output = new Float32Array(samples.length);
  const w0 = (2 * Math.PI * freq) / sampleRate;
  const alpha = Math.sin(w0) / (2 * Q);
  const A = Math.pow(10, gainDb / 40);

  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;

  if (type === 'peaking') {
    b0 = 1 + alpha * A;
    b1 = -2 * Math.cos(w0);
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * Math.cos(w0);
    a2 = 1 - alpha / A;
  } else if (type === 'highshelf') {
    const sqrtA = Math.sqrt(A);
    b0 = A * ((A + 1) + (A - 1) * Math.cos(w0) + 2 * sqrtA * alpha);
    b1 = -2 * A * ((A - 1) + (A + 1) * Math.cos(w0));
    b2 = A * ((A + 1) + (A - 1) * Math.cos(w0) - 2 * sqrtA * alpha);
    a0 = (A + 1) - (A - 1) * Math.cos(w0) + 2 * sqrtA * alpha;
    a1 = 2 * ((A - 1) - (A + 1) * Math.cos(w0));
    a2 = (A + 1) - (A - 1) * Math.cos(w0) - 2 * sqrtA * alpha;
  } else if (type === 'lowshelf') {
    const sqrtA = Math.sqrt(A);
    b0 = A * ((A + 1) - (A - 1) * Math.cos(w0) + 2 * sqrtA * alpha);
    b1 = 2 * A * ((A - 1) - (A + 1) * Math.cos(w0));
    b2 = A * ((A + 1) - (A - 1) * Math.cos(w0) - 2 * sqrtA * alpha);
    a0 = (A + 1) + (A - 1) * Math.cos(w0) + 2 * sqrtA * alpha;
    a1 = -2 * ((A - 1) + (A + 1) * Math.cos(w0));
    a2 = (A + 1) + (A - 1) * Math.cos(w0) - 2 * sqrtA * alpha;
  }

  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const invA0 = 1 / a0;

  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) * invA0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    output[i] = y;
  }

  return output;
}

/**
 * Decode an audio Blob or ArrayBuffer into raw Float32Array channel samples.
 */
async function decodeAudioBlob(audioBlob) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioContextClass();

  try {
    const arrayBuffer = await audioBlob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

    // Mixdown to mono if multichannel
    const numChannels = audioBuffer.numberOfChannels;
    const length = audioBuffer.length;
    const sampleRate = audioBuffer.sampleRate;
    const monoSamples = new Float32Array(length);

    for (let c = 0; c < numChannels; c++) {
      const channel = audioBuffer.getChannelData(c);
      for (let i = 0; i < length; i++) {
        monoSamples[i] += channel[i] / numChannels;
      }
    }

    return { samples: monoSamples, sampleRate };
  } finally {
    if (ctx.state !== 'closed') {
      ctx.close();
    }
  }
}

/**
 * Transform an audio recording into the target voice (Brother or Sister).
 *
 * @param {Blob} audioBlob - Raw recorded audio Blob (e.g. from MediaRecorder or server)
 * @param {Object} options
 * @param {'brother'|'sister'} options.targetVoice - 'brother' or 'sister'
 * @param {'male'|'female'} [options.sourceGender] - Gender of the teacher who recorded
 * @param {number} [options.customSemitones] - Optional manual override for semitone shift
 * @returns {Promise<{ blob: Blob, url: string, duration: number }>}
 */
export async function transformVoice(audioBlob, options = {}) {
  const targetVoice = options.targetVoice || VOICE_TYPES.BROTHER;
  const sourceGender = options.sourceGender || getTeacherBaseGender();

  // Decode audio
  const { samples, sampleRate } = await decodeAudioBlob(audioBlob);

  // Determine preset
  let preset;
  if (sourceGender === TEACHER_BASE_GENDERS.MALE) {
    preset = (targetVoice === VOICE_TYPES.SISTER)
      ? { ...VOICE_PRESETS.MALE_TO_SISTER }
      : { ...VOICE_PRESETS.SUBTLE_BROTHER };
  } else {
    preset = (targetVoice === VOICE_TYPES.BROTHER)
      ? { ...VOICE_PRESETS.FEMALE_TO_BROTHER }
      : { ...VOICE_PRESETS.SUBTLE_SISTER };
  }

  // Allow manual semitone override
  if (typeof options.customSemitones === 'number') {
    preset.semitones = options.customSemitones;
  }

  // 1. Time-invariant Pitch Shift (preserves 100% of Tajweed & timing)
  let processed = pitchShiftGranular(samples, preset.semitones, sampleRate);

  // 2. Formant Sculpting: Low shelf (chest resonance adjustment)
  processed = applyBiquad(
    processed,
    sampleRate,
    'lowshelf',
    preset.formantLowShelfHz,
    preset.formantLowShelfGain
  );

  // 3. Formant Sculpting: Peaking (vocal tract resonance shift)
  processed = applyBiquad(
    processed,
    sampleRate,
    'peaking',
    preset.formantPeakHz,
    preset.formantPeakGain,
    preset.formantPeakQ
  );

  // 4. Formant Sculpting: High shelf (airiness and Tajweed fricative clarity)
  processed = applyBiquad(
    processed,
    sampleRate,
    'highshelf',
    preset.formantHighShelfHz,
    preset.formantHighShelfGain
  );

  // 5. Encode into standard 16-bit PCM WAV Blob
  const wavBlob = encodeWavBlob(processed, sampleRate);
  const objectUrl = URL.createObjectURL(wavBlob);
  const duration = processed.length / sampleRate;

  return {
    blob: wavBlob,
    url: objectUrl,
    duration
  };
}

const VoiceTransformationService = {
  VOICE_TYPES,
  TEACHER_BASE_GENDERS,
  VOICE_PRESETS,
  getStudentVoice,
  setStudentVoice,
  getTeacherBaseGender,
  setTeacherBaseGender,
  transformVoice
};

export default VoiceTransformationService;

/**
 * Shared uncompressed 16-bit PCM WAV microphone recorder.
 *
 * Why PCM WAV instead of default MediaRecorder (WebM/Opus):
 * - Avoids lossy speech compression that smears Arabic sibilants (س vs ش)
 *   and quiet trailing nasals (ـيم).
 * - Disables browser noiseSuppression / echoCancellation / autoGainControl
 *   so natural Arabic throat & fricative harmonics reach Wav2Vec2 intact.
 * - Produces a genuine RIFF PCM .wav Blob playable natively on Chrome & iOS Safari.
 */

function isIosSafariDevice() {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export async function getRawMicStream() {
  // On iOS Safari, disabling echoCancellation/autoGainControl can drop Apple's mic preamp
  // down to ~0.008 amplitude; standard { audio: true } keeps normal iPhone mic gain.
  if (isIosSafariDevice()) {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: {
        noiseSuppression: false,
        echoCancellation: false,
        autoGainControl: false,
      },
    });
  } catch {
    return await navigator.mediaDevices.getUserMedia({ audio: true });
  }
}

function writeAsciiString(view, offset, str) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function encodePcmWavBlob(chunks, sampleRate = 48000) {
  let totalSamples = 0;
  for (const chunk of chunks) {
    totalSamples += chunk.length;
  }

  const bytesPerSample = 2; // 16-bit PCM
  const dataLength = totalSamples * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  writeAsciiString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAsciiString(view, 8, 'WAVE');
  writeAsciiString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM header size
  view.setUint16(20, 1, true); // Format = PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true); // Byte rate
  view.setUint16(32, bytesPerSample, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAsciiString(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      const sample = Math.max(-1, Math.min(1, chunk[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function startMediaRecorderSession(stream, stopTracks, modeLabel = 'mediarecorder') {
  const preferredTypes = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
  const supportedType =
    typeof MediaRecorder.isTypeSupported === 'function'
      ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t))
      : '';
  const mediaRecorder = supportedType
    ? new MediaRecorder(stream, { mimeType: supportedType })
    : new MediaRecorder(stream);

  const chunks = [];
  const startedAt = performance.now();
  let stopped = false;

  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  mediaRecorder.start();

  const finalizeBlob = () => {
    const mime = mediaRecorder.mimeType || supportedType || 'audio/mp4';
    const blob = new Blob(chunks, { type: mime });
    blob.recorderMode = `${modeLabel} (${mime})`;
    blob.capturedMs = Math.max(0, Math.round(performance.now() - startedAt));
    return blob;
  };

  return {
    stream,
    stop: () =>
      new Promise((resolve) => {
        if (stopped || mediaRecorder.state === 'inactive') {
          stopTracks();
          resolve(finalizeBlob());
          return;
        }
        stopped = true;
        mediaRecorder.onstop = () => {
          // Explicitly release mic hardware tracks first so iOS restores loudspeaker playback
          stopTracks();
          resolve(finalizeBlob());
        };
        try {
          mediaRecorder.stop();
        } catch {
          stopTracks();
          resolve(finalizeBlob());
        }
      }),
    abort: () => {
      stopped = true;
      chunks.length = 0;
      try {
        mediaRecorder.onstop = null;
        if (mediaRecorder.state !== 'inactive') mediaRecorder.stop();
      } catch {
        // Ignore
      }
      stopTracks();
    },
  };
}

/**
 * Starts capturing microphone audio:
 * - On iPhone/iPad (iOS Safari): uses native MediaRecorder (audio/mp4) alone with NO competing
 *   ScriptProcessorNode/AudioContext, and explicitly stops all mic tracks on Stop to restore speaker playback.
 * - On Desktop / Android: preserves uncompressed 16-bit PCM WAV via Web Audio ScriptProcessorNode.
 * Returns { stop(): Promise<Blob>, abort(): void, stream: MediaStream }.
 */
export async function startWavRecordingSession() {
  const stream = await getRawMicStream();
  let stopped = false;

  const stopTracks = () => {
    try {
      stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore track stop error
        }
      });
    } catch {
      // Ignore
    }
  };

  // Dedicated iOS Safari path: native MediaRecorder (audio/mp4) with zero competing AudioContext
  if (isIosSafariDevice() && typeof MediaRecorder !== 'undefined') {
    try {
      return startMediaRecorderSession(stream, stopTracks, 'ios-mediarecorder');
    } catch (iosErr) {
      console.warn('[wavRecorder] iOS MediaRecorder unavailable, falling back to Web Audio:', iosErr);
    }
  }

  // Desktop / Android path: uncompressed 16-bit PCM WAV
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (AudioCtx) {
    try {
      const audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      const silenceGain = audioCtx.createGain();
      silenceGain.gain.value = 0;

      const chunks = [];
      processor.onaudioprocess = (event) => {
        if (stopped) return;
        const input = event.inputBuffer.getChannelData(0);
        if (input && input.length > 0) {
          chunks.push(new Float32Array(input));
        }
      };

      source.connect(processor);
      processor.connect(silenceGain);
      silenceGain.connect(audioCtx.destination);

      const cleanup = () => {
        stopped = true;
        try {
          processor.onaudioprocess = null;
          source.disconnect();
          processor.disconnect();
          silenceGain.disconnect();
        } catch {
          // Ignore
        }
        stopTracks();
        if (audioCtx.state !== 'closed') {
          audioCtx.close().catch(() => {});
        }
      };

      const buildPcmResult = (sampleRate) => {
        const blob = encodePcmWavBlob(chunks, sampleRate);
        let totalSamples = 0;
        for (const c of chunks) totalSamples += c.length;
        blob.recorderMode = 'desktop-pcm-wav';
        blob.capturedMs = Math.round((totalSamples / sampleRate) * 1000);
        return blob;
      };

      return {
        stream,
        stop: async () => {
          const sampleRate = audioCtx.sampleRate || 48000;
          if (stopped) return buildPcmResult(sampleRate);
          cleanup();
          return buildPcmResult(sampleRate);
        },
        abort: () => {
          chunks.length = 0;
          cleanup();
        },
      };
    } catch (pcmErr) {
      console.warn('[wavRecorder] Web Audio PCM unavailable, falling back to MediaRecorder:', pcmErr);
    }
  }

  // Fallback for environments without Web Audio ScriptProcessor
  return startMediaRecorderSession(stream, stopTracks, 'fallback-mediarecorder');
}

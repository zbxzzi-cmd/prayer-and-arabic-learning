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

export async function getRawMicStream() {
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

/**
 * Starts capturing uncompressed PCM audio from the user's microphone.
 * Returns { stop(): Promise<Blob>, abort(): void, stream: MediaStream }.
 */
export async function startWavRecordingSession() {
  const stream = await getRawMicStream();
  let stopped = false;

  const stopTracks = () => {
    try {
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      // Ignore
    }
  };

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

      return {
        stream,
        stop: async () => {
          if (stopped) return encodePcmWavBlob(chunks, audioCtx.sampleRate || 48000);
          const sampleRate = audioCtx.sampleRate || 48000;
          cleanup();
          return encodePcmWavBlob(chunks, sampleRate);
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
  const mediaRecorder = new MediaRecorder(stream);
  const chunks = [];
  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  mediaRecorder.start();

  return {
    stream,
    stop: () =>
      new Promise((resolve) => {
        if (stopped || mediaRecorder.state === 'inactive') {
          stopTracks();
          resolve(new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' }));
          return;
        }
        stopped = true;
        mediaRecorder.onstop = () => {
          stopTracks();
          resolve(new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' }));
        };
        mediaRecorder.stop();
      }),
    abort: () => {
      stopped = true;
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

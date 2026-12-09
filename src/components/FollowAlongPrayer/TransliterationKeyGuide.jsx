import React, { useState, useEffect, useRef } from 'react';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService from '../../services/VoiceTransformationService';
import AuthService from '../../services/AuthService';

const KEY_ITEMS = [
  {
    id: 'translit_key_H',
    symbol: 'H',
    arabic: 'ح',
    desc: 'Sharp throat H (from middle of throat)',
  },
  {
    id: 'translit_key_h',
    symbol: 'h',
    arabic: 'ه',
    desc: 'Soft English h',
  },
  {
    id: 'translit_key_3',
    symbol: '3',
    arabic: 'ع',
    desc: "Deep 'Ayn from throat",
  },
  {
    id: 'translit_key_shaddah',
    symbol: 'll / nn',
    arabic: 'ّ',
    isShaddah: true,
    desc: 'Shaddah — hold/stress the letter twice as long',
  },
];

const TransliterationKeyGuide = () => {
  const [audioStatus, setAudioStatus] = useState({});
  const [playingId, setPlayingId] = useState(null);
  const [recordingId, setRecordingId] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(() => AuthService.isSuperAdmin());
  const audioRef = useRef(new Audio());
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const refreshAvailability = async () => {
    const voice = VoiceTransformationService.getStudentVoice();
    const status = {};
    for (const item of KEY_ITEMS) {
      const details = await AudioManager.getRecordingDetails(item.id, voice);
      status[item.id] = !!details?.exists;
    }
    setAudioStatus(status);
  };

  useEffect(() => {
    refreshAvailability();
    const onAuthChange = () => setIsSuperAdmin(AuthService.isSuperAdmin());
    window.addEventListener('auth-state-change', onAuthChange);
    return () => {
      window.removeEventListener('auth-state-change', onAuthChange);
      audioRef.current.pause();
    };
  }, []);

  const handlePlay = async (id) => {
    if (playingId === id) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }

    const voice = VoiceTransformationService.getStudentVoice();
    const details = await AudioManager.getRecordingDetails(id, voice);
    if (!details?.exists) {
      window.dispatchEvent(
        new CustomEvent('toast-notification', {
          detail: {
            message: 'No audio recorded for this letter yet — click the mic button to record!',
            type: 'info',
          },
        })
      );
      return;
    }

    audioRef.current.src = details.url;
    audioRef.current.onended = () => setPlayingId(null);
    setPlayingId(id);
    audioRef.current.play().catch(() => setPlayingId(null));
  };

  const handleToggleRecord = async (id) => {
    if (recordingId === id && recorderRef.current) {
      recorderRef.current.stop();
      setRecordingId(null);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/wav' });
        await AudioManager.saveRecording(id, blob);
        await refreshAvailability();
        window.dispatchEvent(
          new CustomEvent('toast-notification', {
            detail: { message: 'Pronunciation explanation saved! 🎙️', type: 'success' },
          })
        );
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecordingId(id);
    } catch {
      window.dispatchEvent(
        new CustomEvent('toast-notification', {
          detail: { message: 'Microphone access is required to record.', type: 'error' },
        })
      );
    }
  };

  return (
    <div className="translit-key-guide" aria-label="Transliteration Key Guide">
      <div className="key-guide-label">
        <span className="material-symbols-outlined">translate</span>
        <span>Pronunciation Key:</span>
      </div>

      <div className="key-guide-items">
        {KEY_ITEMS.map((item) => {
          const hasAudio = audioStatus[item.id];
          const isPlaying = playingId === item.id;
          const isRec = recordingId === item.id;

          return (
            <div key={item.id} className="key-guide-pill" title={item.desc}>
              <span className={`key-symbol ${item.isShaddah ? 'shaddah-highlight' : ''}`}>{item.symbol}</span>
              <span className="key-eq">=</span>
              <span className="key-arabic">{item.arabic}</span>
              <span className="key-short-desc">{item.desc}</span>

              <button
                type="button"
                className={`key-audio-btn ${hasAudio ? 'ready' : ''} ${isPlaying ? 'playing' : ''}`}
                onClick={() => handlePlay(item.id)}
                title={hasAudio ? `Listen to ${item.symbol} (${item.arabic})` : 'Not recorded yet'}
              >
                <span className="material-symbols-outlined">
                  {isPlaying ? 'stop' : 'volume_up'}
                </span>
              </button>

              {isSuperAdmin && (
                <button
                  type="button"
                  className={`key-rec-btn ${isRec ? 'recording' : ''}`}
                  onClick={() => handleToggleRecord(item.id)}
                  title={isRec ? 'Stop recording' : `Record explanation for ${item.symbol} (${item.arabic})`}
                >
                  <span className="material-symbols-outlined">
                    {isRec ? 'stop_circle' : 'mic'}
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TransliterationKeyGuide;

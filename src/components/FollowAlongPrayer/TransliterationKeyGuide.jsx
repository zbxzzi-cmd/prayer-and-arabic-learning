import React, { useState, useEffect, useRef } from 'react';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService from '../../services/VoiceTransformationService';
import AuthService from '../../services/AuthService';

const KEY_ITEMS = [
  {
    id: 'translit_key_H',
    symbol: 'H',
    arabic: 'ح',
    desc: 'Sharp throat H (middle of throat)',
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
    desc: 'Shaddah — hold/stress twice as long',
  },
];

const VolumeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M11 5 6 9H3v6h3l5 4V5Z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
  </svg>
);

const StopIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
  </svg>
);

const MicIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
  </svg>
);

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
            detail: { message: 'Pronunciation explanation saved!', type: 'success' },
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
    <div className="translit-key-guide" aria-label="Pronunciation Key Guide">
      <div className="key-guide-header">
        <span className="key-guide-title">Pronunciation Key</span>
        <span className="key-guide-sub">Tap any sound to listen</span>
      </div>

      <div className="key-guide-list">
        {KEY_ITEMS.map((item) => {
          const hasAudio = audioStatus[item.id];
          const isPlaying = playingId === item.id;
          const isRec = recordingId === item.id;

          return (
            <div key={item.id} className="key-guide-row">
              <div className="key-guide-glyphs">
                <span className={`key-symbol ${item.isShaddah ? 'shaddah-highlight' : ''}`}>{item.symbol}</span>
                <span className="key-eq">=</span>
                <span className="key-arabic" dir="rtl">{item.arabic}</span>
              </div>

              <span className="key-short-desc">{item.desc}</span>

              <div className="key-guide-actions">
                <button
                  type="button"
                  className={`key-audio-btn ${hasAudio ? 'ready' : ''} ${isPlaying ? 'playing' : ''}`}
                  onClick={() => handlePlay(item.id)}
                  aria-label={hasAudio ? `Listen to ${item.symbol} (${item.arabic})` : `${item.symbol} not recorded yet`}
                >
                  {isPlaying ? <StopIcon /> : <VolumeIcon />}
                </button>

                {isSuperAdmin && (
                  <button
                    type="button"
                    className={`key-rec-btn ${isRec ? 'recording' : ''}`}
                    onClick={() => handleToggleRecord(item.id)}
                    aria-label={isRec ? 'Stop recording' : `Record ${item.symbol}`}
                  >
                    {isRec ? <StopIcon /> : <MicIcon />}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TransliterationKeyGuide;

import React, { useState, useEffect } from 'react';
import { AudioManager } from '../../services/AudioManager';
import VoiceTransformationService, { VOICE_TYPES } from '../../services/VoiceTransformationService';
import InlineAudioBar from './InlineAudioBar';

const ARABIC_SPEEDS = ['0.5', '0.75', '1', '1.25'];

const AudioPlayer = ({ src, initialSpeed = 1.0, phraseId, onEnded, onAvailabilityChange, listenCount, listenGoal }) => {
    const [activeSrc, setActiveSrc] = useState(null);
    const [isCustom, setIsCustom] = useState(false);
    const [loading, setLoading] = useState(true);
    const [studentVoice, setStudentVoice] = useState(() => VoiceTransformationService.getStudentVoice());

    // Listen to global voice change
    useEffect(() => {
        const handler = (e) => {
            if (e.detail && e.detail.voice) {
                setStudentVoice(e.detail.voice);
            } else {
                setStudentVoice(VoiceTransformationService.getStudentVoice());
            }
        };
        window.addEventListener('reciter-voice-change', handler);
        return () => window.removeEventListener('reciter-voice-change', handler);
    }, []);

    // Load Audio Source (Prioritize Custom Voice Recording; load as in-memory Blob URL for iOS Safari reliability)
    useEffect(() => {
        let objectUrl = null;
        let isMounted = true;
        const abortCtrl = new AbortController();

        const loadAudio = async () => {
            setLoading(true);
            onAvailabilityChange?.('loading');
            try {
                if (phraseId) {
                    const voiceKey = studentVoice === VOICE_TYPES.SISTER ? 'female' : 'male';
                    const details = await AudioManager.getRecordingDetails(phraseId, voiceKey);

                    if (!isMounted) return;

                    if (details.exists && details.url) {
                        // Check if on-the-fly client-side voice conversion is needed
                        // (e.g. if student wants sister voice, but only male/original is saved on server)
                        const teacherBase = VoiceTransformationService.getTeacherBaseGender();
                        const needsTransformation = details.isFallback && (
                            (studentVoice === VOICE_TYPES.SISTER && !details.availableVoices?.female && teacherBase === 'male') ||
                            (studentVoice === VOICE_TYPES.BROTHER && !details.availableVoices?.male && teacherBase === 'female')
                        );

                        try {
                            const audioRes = await fetch(details.url, { signal: abortCtrl.signal });
                            if (audioRes.ok) {
                                const rawBlob = await audioRes.blob();
                                if (!isMounted) return;

                                if (needsTransformation) {
                                    try {
                                        const transformed = await VoiceTransformationService.transformVoice(rawBlob, {
                                            targetVoice: studentVoice,
                                            sourceGender: teacherBase
                                        });
                                        if (isMounted) {
                                            objectUrl = transformed.url;
                                            setActiveSrc(objectUrl);
                                            setIsCustom(true);
                                            setLoading(false);
                                            onAvailabilityChange?.('ready');
                                            return;
                                        }
                                        URL.revokeObjectURL(transformed.url);
                                        return;
                                    } catch (dspErr) {
                                        console.warn('[AudioPlayer] Client DSP transformation fallback to raw audio:', dspErr);
                                    }
                                }

                                if (isMounted) {
                                    // Play from local Blob URL so iOS Safari never stalls on HTTP 206 byte-range requests
                                    objectUrl = URL.createObjectURL(rawBlob);
                                    setActiveSrc(objectUrl);
                                    setIsCustom(true);
                                    setLoading(false);
                                    onAvailabilityChange?.('ready');
                                    return;
                                }
                            }
                        } catch (blobErr) {
                            if (blobErr?.name === 'AbortError' || !isMounted) return;
                            console.warn('[AudioPlayer] Blob fetch fallback to direct URL:', blobErr);
                        }

                        if (isMounted) {
                            setActiveSrc(details.url);
                            setIsCustom(true);
                            setLoading(false);
                            onAvailabilityChange?.('ready');
                            return;
                        }
                    }
                }
            } catch (e) {
                if (e?.name === 'AbortError' || !isMounted) return;
                console.warn("Error checking custom audio:", e);
            }

            // Fallback to default
            if (isMounted) {
                setActiveSrc(src || null);
                setIsCustom(false);
                setLoading(false);
                if (!src) {
                    onAvailabilityChange?.('missing');
                }
            }
        };

        loadAudio();

        return () => {
            isMounted = false;
            abortCtrl.abort();
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [src, phraseId, studentVoice]);

    return (
        <InlineAudioBar
            src={activeSrc}
            disabled={loading || !activeSrc}
            onComplete={onEnded}
            listenCount={listenCount}
            listenGoal={listenGoal}
            speeds={ARABIC_SPEEDS}
            initialSpeed={String(initialSpeed)}
            onDecodeError={(e) => {
                const mediaErr = e?.currentTarget?.error;
                if (mediaErr?.code === 1) return; // Ignore expected abort on rapid section/phrase switch
                if (!isCustom) {
                    setActiveSrc(null); // Graceful fallback when optional default .mp3 isn't bundled yet
                    onAvailabilityChange?.('missing');
                    return;
                }
                console.warn('[AudioPlayer] Audio could not be decoded:', mediaErr?.message || mediaErr?.code || 'unknown');
            }}
        />
    );
};

export default AudioPlayer;

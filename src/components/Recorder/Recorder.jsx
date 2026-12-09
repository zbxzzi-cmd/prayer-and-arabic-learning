import React, { useState, useRef } from 'react';
import { AudioManager } from '../../services/AudioManager';
import { AudioAnalysisService } from '../../services/AudioAnalysisService';
import VoiceTransformationService from '../../services/VoiceTransformationService';
import './Recorder.css';

const Recorder = ({ phrase, onAnalysisComplete }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [mediaBlobUrl, setMediaBlobUrl] = useState(null);
    const [analysisStatus, setAnalysisStatus] = useState('idle');
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const recognitionRef = useRef(null);
    const liveTranscriptRef = useRef('');

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];
            liveTranscriptRef.current = '';

            // Optional Web Speech API parallel listener (only used as fallback if Wav2Vec2 Worker fails)
            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (SpeechRec) {
                try {
                    const rec = new SpeechRec();
                    rec.lang = 'ar-SA';
                    rec.continuous = true;
                    rec.interimResults = false;
                    rec.onresult = (evt) => {
                        let full = '';
                        for (let i = 0; i < evt.results.length; i++) {
                            full += (evt.results[i][0]?.transcript || '') + ' ';
                        }
                        liveTranscriptRef.current = full.trim();
                    };
                    rec.onerror = () => {};
                    rec.start();
                    recognitionRef.current = rec;
                } catch {
                    recognitionRef.current = null;
                }
            }

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) audioChunksRef.current.push(event.data);
            };

            mediaRecorder.onstop = () => {
                if (recognitionRef.current) {
                    try {
                        recognitionRef.current.stop();
                    } catch {
                        // Ignore
                    }
                }
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
                const audioUrl = URL.createObjectURL(audioBlob);
                setMediaBlobUrl(audioUrl);

                // Brief wait so final SpeechRecognition result can flush if active
                setTimeout(() => {
                    performRealAnalysis(audioBlob, liveTranscriptRef.current || null);
                }, 150);
            };

            mediaRecorder.start();
            setIsRecording(true);
            setAnalysisStatus('idle');
            setMediaBlobUrl(null);
        } catch (err) {
            console.error("Error accessing microphone:", err);
            window.dispatchEvent(new CustomEvent('toast-notification', {
                detail: { message: 'Could not access microphone. Please check browser permissions.', type: 'error' }
            }));
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
        }
    };

    const performRealAnalysis = async (userBlob, liveTranscriptHint = null) => {
        setAnalysisStatus('analyzing');

        // 1. Fetch teacher reference audio (custom recording first, fallback to phrase.audio)
        let comparisonSource = null;
        try {
            const voice = VoiceTransformationService.getStudentVoice();
            const customBlob = await AudioManager.getRecording(phrase.id, voice);
            comparisonSource = customBlob || phrase.audio;
        } catch {
            comparisonSource = phrase.audio;
        }

        // 2. Run Wav2Vec2 + MFCC/DTW + Confusion Matrix analysis
        const analysisResult = await AudioAnalysisService.analyzeAudio(
            comparisonSource,
            userBlob,
            phrase,
            liveTranscriptHint
        );

        setAnalysisStatus('done');
        if (onAnalysisComplete) {
            onAnalysisComplete(analysisResult);
        }
    };

    return (
        <div className="recorder-container">
            {!isRecording && !mediaBlobUrl && (
                <button className="record-btn-large" onClick={startRecording}>
                    <span className="mic-icon">🎤</span> Tap to Record
                </button>
            )}

            {isRecording && (
                <div className="recording-ui">
                    <div className="pulse-ring"></div>
                    <p>Listening...</p>
                    <button className="stop-btn" onClick={stopRecording}>Stop</button>
                </div>
            )}

            {mediaBlobUrl && (
                <div className="result-ui">
                    <audio src={mediaBlobUrl} controls className="user-audio" />

                    <div className="re-record-action">
                        <button className="text-btn" onClick={startRecording}>Record Again</button>
                    </div>

                    {analysisStatus === 'analyzing' && (
                        <div className="ai-feedback loading">
                            <span className="sc-spinner">🔄</span> Analyzing Phonetics &amp; Arabic Letters...
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Recorder;

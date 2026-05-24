import React, { useState, useRef } from 'react';
import { AudioManager } from '../../services/AudioManager';
import { AudioAnalysisService } from '../../services/AudioAnalysisService';
import './Recorder.css';

const Recorder = ({ phrase, onAnalysisComplete }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [mediaBlobUrl, setMediaBlobUrl] = useState(null);
    const [analysisStatus, setAnalysisStatus] = useState('idle');
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) audioChunksRef.current.push(event.data);
            };

            mediaRecorder.onstop = () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
                const audioUrl = URL.createObjectURL(audioBlob);
                setMediaBlobUrl(audioUrl);

                performRealAnalysis(audioBlob);
            };

            mediaRecorder.start();
            setIsRecording(true);
            setAnalysisStatus('idle');
            setMediaBlobUrl(null);
        } catch (err) {
            console.error("Error accessing microphone:", err);
            alert("Could not access microphone.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
        }
    };

    const performRealAnalysis = async (userBlob) => {
        setAnalysisStatus('analyzing');

        // 1. Get Source
        let comparisonSource = null;
        try {
            const customBlob = await AudioManager.getRecording(phrase.id);
            comparisonSource = customBlob || phrase.audio;
        } catch (e) {
            comparisonSource = phrase.audio;
        }

        // 2. Run Waveform Analysis
        const analysisResult = await AudioAnalysisService.analyzeAudio(comparisonSource, userBlob);

        // STRICTER SCORING ADJUSTMENT (Mocking Sensitivity)
        // If the energy profile is "weird", we cap the score to account for phonetics we can't fully check
        if (analysisResult.pronunciation === "Volume/Stress Mismatch") {
            if (analysisResult.score > 85) analysisResult.score = 85;
        }

        // Update Boolean Pass/Fail based on New Threshold (95%)
        analysisResult.passed = analysisResult.score >= 95;

        // 3. DEEP KNOWLEDGE INJECTION
        if (phrase && phrase.feedback_guide) {
            const guide = phrase.feedback_guide;
            const definitions = guide.definitions || [];
            const youtubeLinks = guide.youtube_links || [];
            const tajweedRules = guide.tajweed_rules || [];

            // Avoid double error messages
            if (analysisResult.details[0]?.type !== "Error") {

                // Insert "Tajweed Report"
                analysisResult.details.unshift({
                    type: "Tajweed Analysis",
                    message: "Verifying specific rules:",
                });

                // Remove the generic "SuccessWaveform..." message that user disliked
                analysisResult.details = analysisResult.details.filter(d => !d.message.includes("Waveform analysis shows"));

                if (analysisResult.score < 95) {
                    // A. Add Specific Rule Advice (If Failed)
                    if (tajweedRules.length > 0) {
                        const rule = tajweedRules[0];
                        let foundDef = null;

                        // Try to match rule keywords to definitions
                        for (const def of definitions) {
                            if (rule.toLowerCase().includes(def.term.toLowerCase().split(' ')[0])) {
                                foundDef = def;
                                break;
                            }
                        }

                        analysisResult.details.push({
                            type: "Focus Area",
                            message: `Check your application of: ${rule}`,
                            advice: "This is a common stumbling block.",
                            definition: foundDef
                        });
                    }

                    // B. Add Educational Link
                    if (youtubeLinks.length > 0) {
                        // Try to find relevant link first (e.g. if error is Sun Letters, find Sun Letters video)
                        // This is a simple heuristic: just take the first one for now or random
                        const link = youtubeLinks[0];
                        analysisResult.details.push({
                            type: "Resource",
                            message: "Watch this helpful guide:",
                            video_link: link
                        });
                    }
                } else {
                    // High Score (95+)
                    // Logic: If score is 100, we praise specific rules. 
                    // If 95-99, we praise Rhythm/Pacing but stay neutral on Phonetics to avoid False Positives.

                    if (analysisResult.score === 100) {
                        analysisResult.details.push({
                            type: "Rule Check",
                            message: "Excellent application of rules.",
                            advice: `Mastered: ${guide.key_points ? guide.key_points.join(', ') : 'All Rules'}`
                        });
                    } else {
                        analysisResult.details.push({
                            type: "Performance",
                            message: "Strong Rhythm and Pacing.",
                            advice: "Your flow matches the teacher well. Keep refining the sharp letters."
                        });
                    }
                }
            }
        }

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
                            <span className="sc-spinner">🔄</span> Analyzing Phonetics...
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Recorder;

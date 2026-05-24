import React, { useState, useEffect } from 'react';
import { AudioManager } from '../../services/AudioManager';
import phrasesData from '../../data/phrases.json';
import './TeacherDashboard.css';

const TeacherDashboard = ({ onBack }) => {
    const [selectedSection, setSelectedSection] = useState('all');
    const [recordingsStatus, setRecordingsStatus] = useState({});
    const [recordingId, setRecordingId] = useState(null); // id currently being recorded
    const [currentMode, setCurrentMode] = useState(null); // 'main' or 'expl'

    useEffect(() => {
        checkRecordings();
    }, []);

    const checkRecordings = async () => {
        const status = {};
        for (const section of phrasesData.sections) {
            for (const phrase of section.phrases) {
                // Main
                status[phrase.id] = await AudioManager.hasRecording(phrase.id);
                // Explanation
                status[`${phrase.id}_expl`] = await AudioManager.hasExplanation(phrase.id);

                if (phrase.segments) {
                    for (const segment of phrase.segments) {
                        status[segment.id] = await AudioManager.hasRecording(segment.id);
                        status[`${segment.id}_expl`] = await AudioManager.hasExplanation(segment.id);
                    }
                }
            }
        }
        setRecordingsStatus(status);
    };

    const handleStartRecord = async (id, mode = 'main') => {
        setRecordingId(id);
        setCurrentMode(mode);

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            const audioChunks = [];

            mediaRecorder.ondataavailable = (event) => audioChunks.push(event.data);

            mediaRecorder.onstop = async () => {
                const audioBlob = new Blob(audioChunks, { type: 'audio/wav' });

                if (mode === 'main') {
                    await AudioManager.saveRecording(id, audioBlob);
                } else {
                    await AudioManager.saveExplanation(id, audioBlob);
                }

                setRecordingId(null);
                setCurrentMode(null);
                checkRecordings();
            };

            window.currentRecorder = mediaRecorder;
            mediaRecorder.start();
        } catch (err) {
            console.error("Mic error:", err);
            alert("Could not access microphone");
            setRecordingId(null);
        }
    };

    const handleStopRecord = () => {
        if (window.currentRecorder && window.currentRecorder.state !== 'inactive') {
            window.currentRecorder.stop();
            if (window.currentRecorder.stream) {
                window.currentRecorder.stream.getTracks().forEach(t => t.stop());
            }
        }
    };

    const handleListen = async (id, mode = 'main', defaultAudio = null) => {
        try {
            let blob = null;
            if (mode === 'main') {
                blob = await AudioManager.getRecording(id);
            } else {
                blob = await AudioManager.getExplanation(id);
            }

            if (blob) {
                const url = URL.createObjectURL(blob);
                const audio = new Audio(url);
                audio.play();
                audio.onended = () => URL.revokeObjectURL(url);
            } else {
                if (mode === 'main' && defaultAudio) {
                    new Audio(defaultAudio).play();
                } else {
                    alert("No recording found.");
                }
            }
        } catch (err) {
            console.error("Playback error:", err);
        }
    };

    const handleDelete = async (id, mode = 'main') => {
        if (confirm("Delete this recording?")) {
            if (mode === 'main') await AudioManager.deleteRecording(id);
            else await AudioManager.deleteExplanation(id);
            checkRecordings();
        }
    };

    const flattenPhrases = () => {
        if (selectedSection === 'all') {
            return phrasesData.sections.flatMap(s => s.phrases.map(p => ({ ...p, sectionTitle: s.title })));
        }
        const section = phrasesData.sections.find(s => s.id === selectedSection);
        return section ? section.phrases.map(p => ({ ...p, sectionTitle: section.title })) : [];
    };

    // Helper to render dual controls
    const renderControls = (item, isSegment = false) => {
        const isRecordingThis = recordingId === item.id;
        const isMainRec = isRecordingThis && currentMode === 'main';
        const isExplRec = isRecordingThis && currentMode === 'expl';

        return (
            <div className={`control-grid ${isSegment ? 'segment-grid' : ''}`}>
                {/* Column 1: Reference Audio */}
                <div className="control-col">
                    <span className="col-label">Reference Audio</span>
                    <div className="btn-group">
                        <button className="btn-listen" onClick={() => handleListen(item.id, 'main', item.audio)}>🔊</button>

                        {isMainRec ? (
                            <button className="btn-record stop" onClick={handleStopRecord}>⏹</button>
                        ) : (
                            <button className="btn-record" onClick={() => handleStartRecord(item.id, 'main')}>
                                {recordingsStatus[item.id] ? '🎤 Update' : '🎤 Record'}
                            </button>
                        )}

                        {recordingsStatus[item.id] && (
                            <button className="btn-delete" onClick={() => handleDelete(item.id, 'main')}>🗑️</button>
                        )}
                    </div>
                </div>

                {/* Column 2: Explanation Audio */}
                <div className="control-col expl-col">
                    <span className="col-label">Explanation / Feedback</span>
                    <div className="btn-group">
                        <button className="btn-listen" onClick={() => handleListen(item.id, 'expl')}>🔊</button>

                        {isExplRec ? (
                            <button className="btn-record stop" onClick={handleStopRecord}>⏹</button>
                        ) : (
                            <button className="btn-record alt" onClick={() => handleStartRecord(item.id, 'expl')}>
                                {recordingsStatus[`${item.id}_expl`] ? '🎤 Update' : '🎤 Explain'}
                            </button>
                        )}

                        {recordingsStatus[`${item.id}_expl`] && (
                            <button className="btn-delete" onClick={() => handleDelete(item.id, 'expl')}>🗑️</button>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="teacher-dashboard container">
            <header className="teacher-header">
                <button className="back-btn" onClick={onBack}>← Back to Dashboard</button>
                <h2>Teacher Audio Manager</h2>
                <p>Record the <strong>Verse</strong> and a detailed <strong>Explanation</strong> for each part.</p>
            </header>

            <div className="filter-container">
                {/* Filter Logic same as before */}
                <label>Select Section:</label>
                <select value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)} className="section-filter">
                    <option value="all">All Sections</option>
                    {phrasesData.sections.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select>
                <button
                    style={{ marginLeft: 'auto', background: '#333', color: 'white', border: 'none', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.8rem' }}
                    onClick={async () => {
                        const allKeys = await AudioManager.getAllRecordings();
                        alert(`Found ${allKeys.length} recordings:\n` + allKeys.slice(0, 10).join('\n') + (allKeys.length > 10 ? '\n...' : ''));
                    }}
                >
                    🛠️ Debug Storage
                </button>
            </div>

            <div className="recordings-list">
                {flattenPhrases().map(phrase => (
                    <div key={phrase.id} className="recording-card">
                        <div className="card-header">
                            <span className="section-tag">{phrase.sectionTitle}</span>
                            <h3 className="arabic-text-small">{phrase.arabic}</h3>
                            <p className="transliteration">{phrase.transliteration}</p>
                        </div>

                        {renderControls(phrase)}

                        {phrase.segments && (
                            <div className="segments-section">
                                <h4>Word Groups</h4>
                                {phrase.segments.map(seg => (
                                    <div key={seg.id} className="segment-row">
                                        <span className="arabic-seg">{seg.arabic}</span>
                                        {renderControls(seg, true)}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default TeacherDashboard;

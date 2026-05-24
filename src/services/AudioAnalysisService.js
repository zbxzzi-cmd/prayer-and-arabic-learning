export const AudioAnalysisService = {

    analyzeAudio: async (teacherSrc, userBlob) => {
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

            // 1. Decode Teacher Audio
            let teacherBuffer;
            if (typeof teacherSrc === 'string') {
                const teacherResponse = await fetch(teacherSrc);
                if (!teacherResponse.ok) throw new Error("Reference audio missing");
                teacherBuffer = await audioCtx.decodeAudioData(await teacherResponse.arrayBuffer());
            } else if (teacherSrc instanceof Blob) {
                teacherBuffer = await audioCtx.decodeAudioData(await teacherSrc.arrayBuffer());
            } else {
                throw new Error("Invalid Teacher Source");
            }

            // 2. Decode User Audio
            const userBuffer = await audioCtx.decodeAudioData(await userBlob.arrayBuffer());

            // 3. Extract Features (The "Fingerprints") 🧬
            const tFeatures = extractFeatures(teacherBuffer);
            const uFeatures = extractFeatures(userBuffer);

            // 4. Compare Features
            // A. Rhythm / Pacing (Duration)
            const durationScore = compareDuration(tFeatures.duration, uFeatures.duration);

            // B. Intonation / Stress (Envelope Shape)
            // We align the envelopes and check correlation via Dynamic Time Warping (simplified here to resizing)
            const rhythmScore = compareEnvelopes(tFeatures.envelope, uFeatures.envelope);

            // C. Pronunciation / Timbre (Spectral ZCR)
            // Did they make the same "kind" of sounds (hissy vs boomy)?
            const clarityScore = compareSpectral(tFeatures.zcr, uFeatures.zcr);

            // Weighted Total
            // Rhythm (Flow) = 30%, Stress (Shaddah) = 40%, Clarity (Letters) = 30%
            const totalScore = Math.round((durationScore * 0.3) + (rhythmScore * 0.4) + (clarityScore * 0.3));

            return generateDeepFeedback(totalScore, durationScore, rhythmScore, clarityScore);

        } catch (err) {
            console.error("Deep Analysis Failed:", err);
            return {
                score: 0,
                passed: false,
                details: [{ type: "Error", message: "Audio analysis failed (Reference Missing?)", advice: "Please record in Teacher Mode first." }]
            };
        }
    }
};

// --- DSP ALGORITHMS ---

function extractFeatures(buffer) {
    const data = buffer.getChannelData(0);
    const duration = buffer.duration;

    // 1. Envelope (Energy Shape) - Downsample to 50 points
    const envelope = getEnvelope(data, 50);

    // 2. Zero Crossing Rate (ZCR) - Frequency "Texture"
    // High ZCR = Fricatives (S, Sh, F, Sharp Ha)
    // Low ZCR = Vowels, M, N, Deep Ha
    const zcr = getZCR(data);

    return { duration, envelope, zcr };
}

function getEnvelope(data, resolution) {
    const blockSize = Math.floor(data.length / resolution);
    const envelope = [];

    for (let i = 0; i < resolution; i++) {
        const start = i * blockSize;
        let sum = 0;
        for (let j = 0; j < blockSize; j++) {
            if (start + j < data.length) sum += Math.abs(data[start + j]);
        }
        // Normalize volume so loudness doesn't matter, only shape
        envelope.push(sum / blockSize);
    }

    // Normalize array to 0-1 range
    const max = Math.max(...envelope) || 1;
    return envelope.map(v => v / max);
}

function getZCR(data) {
    let zcrCount = 0;
    // Sample every 100th point to save CPU, still statisticaly significant for timbre
    for (let i = 1; i < data.length; i += 50) {
        if ((data[i] >= 0 && data[i - 1] < 0) || (data[i] < 0 && data[i - 1] >= 0)) {
            zcrCount++;
        }
    }
    return zcrCount / (data.length / 50);
}

// --- COMPARISON LOGIC ---

function compareDuration(t, u) {
    const ratio = u / t;
    // Strict pacing: 0.85 - 1.2 is good
    if (ratio > 0.85 && ratio < 1.15) return 100;
    if (ratio > 0.7 && ratio < 1.3) return 80;
    return 60;
}

function compareEnvelopes(tEnv, uEnv) {
    // Statistical Correlation or Absolute Difference
    let diffSum = 0;
    for (let i = 0; i < tEnv.length; i++) {
        diffSum += Math.abs(tEnv[i] - uEnv[i]);
    }
    const avgDiff = diffSum / tEnv.length;
    // If avgDiff is 0 (identical), score 100. If 0.5 (huge mismatch), score 0.
    // 0.2 difference is acceptable deviation
    return Math.max(0, Math.round(100 - (avgDiff * 250)));
}

function compareSpectral(tZCR, uZCR) {
    // Compare "Hissiness"
    const diff = Math.abs(tZCR - uZCR);
    // Tolerance: 0.05
    if (diff < 0.02) return 100; // Perfect Timbre Match
    if (diff < 0.05) return 85;  // Good
    return Math.max(50, Math.round(100 - (diff * 1000)));
}

// --- FEEDBACK GENERATION ---

function generateDeepFeedback(total, dur, rhythm, clarity) {
    const details = [];
    const passed = total >= 95; // User strict requirement

    // 1. Flow & Connection (Envelope)
    if (rhythm < 90) {
        details.push({
            type: "Flow & Stress",
            message: "Mismatch in word connections or stress.",
            advice: "Did you break the flow or miss a Shaddah? The energy shape didn't match."
        });
    }

    // 2. Letters & Timbre (ZCR)
    if (clarity < 85) {
        details.push({
            type: "Letter Clarity",
            message: "Pronunciation tone mismatch.",
            advice: "Sharp letters (Ha/Sa) may be too dull, or deep letters too sharp."
        });
    }

    // 3. Pacing
    if (dur < 80) {
        details.push({
            type: "Pacing",
            message: "Recitation speed mismatch.",
            advice: "Check your pauses consistency."
        });
    }

    if (passed) { // Score >= 95
        details.push({
            type: "Performance",
            message: "Excellent spectral match!",
            advice: "Your stress, flow, and letter tone match the teacher closely."
        });
    }

    return {
        score: total,
        passed,
        details,
        // Debug info for UI if needed
        debug: { rhythm, clarity, dur }
    };
}

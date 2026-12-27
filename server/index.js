import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { AuthController } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

// Enable CORS & JSON parsing
app.use(cors());
app.use(express.json());

// Public Directory for Custom Audio & Data
const PUBLIC_DIR = path.join(__dirname, '../public');
const CUSTOM_AUDIO_DIR = path.join(PUBLIC_DIR, 'custom_audio');
const DEV_SAMPLES_DIR = path.join(PUBLIC_DIR, 'dev_samples');
const VISUALS_DIR = path.join(PUBLIC_DIR, 'assets', 'visuals');
const POSTURES_DIR = path.join(PUBLIC_DIR, 'assets', 'postures');
const DATA_DIR = path.join(__dirname, '../src/data');
const PROGRESS_FILE = path.join(__dirname, 'progress_store.json');
const AUDIO_META_FILE = path.join(__dirname, 'audio_meta.json');

// Ensure directories exist
if (!fs.existsSync(CUSTOM_AUDIO_DIR)) {
    fs.mkdirSync(CUSTOM_AUDIO_DIR, { recursive: true });
}
if (!fs.existsSync(DEV_SAMPLES_DIR)) {
    fs.mkdirSync(DEV_SAMPLES_DIR, { recursive: true });
}
if (!fs.existsSync(VISUALS_DIR)) {
    fs.mkdirSync(VISUALS_DIR, { recursive: true });
}
if (!fs.existsSync(POSTURES_DIR)) {
    fs.mkdirSync(POSTURES_DIR, { recursive: true });
}

function readAudioMeta() {
    if (!fs.existsSync(AUDIO_META_FILE)) return {};
    try {
        const parsed = JSON.parse(fs.readFileSync(AUDIO_META_FILE, 'utf8'));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
        return {};
    }
}

function writeAudioMeta(meta) {
    const sorted = {};
    for (const key of Object.keys(meta || {}).sort()) {
        const entry = meta[key];
        if (!entry || typeof entry !== 'object') continue;
        const cleanEntry = {};
        if (entry.originalGender === 'male' || entry.originalGender === 'female') {
            cleanEntry.originalGender = entry.originalGender;
        }
        if (Object.keys(cleanEntry).length > 0) {
            sorted[key] = cleanEntry;
        }
    }
    const nextJson = JSON.stringify(sorted, null, 2) + '\n';
    const prevJson = fs.existsSync(AUDIO_META_FILE) ? fs.readFileSync(AUDIO_META_FILE, 'utf8') : '';
    if (nextJson !== prevJson) {
        fs.writeFileSync(AUDIO_META_FILE, nextJson, 'utf8');
    }
    return sorted;
}

function parseRecordingFilename(filename) {
    const match = String(filename || '').match(/^rec_(.+?)(?:_(male|female|expl))?\.[^.]+$/i);
    if (!match) return null;
    return {
        baseId: match[1],
        slot: match[2] ? match[2].toLowerCase() : 'original',
    };
}

function detectAudioFormat(filepath) {
    try {
        const fd = fs.openSync(filepath, 'r');
        const buf = Buffer.alloc(12);
        const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
        fs.closeSync(fd);
        if (bytesRead >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') {
            return 'wav';
        }
        if (bytesRead >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
            return 'webm';
        }
        if (bytesRead >= 8 && buf.toString('ascii', 4, 8) === 'ftyp') {
            return 'mp4';
        }
        return 'other';
    } catch {
        return null;
    }
}

function buildAudioInventory(persistBootstrap = false) {
    const files = fs.existsSync(CUSTOM_AUDIO_DIR) ? fs.readdirSync(CUSTOM_AUDIO_DIR) : [];
    const meta = readAudioMeta();
    const items = {};
    let metaChanged = false;

    for (const file of files) {
        const parsed = parseRecordingFilename(file);
        if (!parsed) continue;
        const { baseId, slot } = parsed;
        if (!items[baseId]) {
            items[baseId] = {
                original: false,
                male: false,
                female: false,
                expl: false,
                originalGender: null,
                format: null,
                formats: {},
            };
        }
        items[baseId][slot] = true;
        const fmt = detectAudioFormat(path.join(CUSTOM_AUDIO_DIR, file));
        if (fmt) {
            items[baseId].formats[slot] = fmt;
        }
    }

    for (const [baseId, info] of Object.entries(items)) {
        // Prefer original file's format, falling back to male/female/expl
        info.format = info.formats.original || info.formats.male || info.formats.female || info.formats.expl || null;

        const savedGender = meta[baseId]?.originalGender;
        if (savedGender === 'male' || savedGender === 'female') {
            info.originalGender = savedGender;
        } else if (info.female && !info.male) {
            info.originalGender = 'female';
            if (persistBootstrap && !baseId.endsWith('_expl')) {
                meta[baseId] = { ...(meta[baseId] || {}), originalGender: 'female' };
                metaChanged = true;
            }
        } else if (info.male && !info.female) {
            info.originalGender = 'male';
            if (persistBootstrap && !baseId.endsWith('_expl')) {
                meta[baseId] = { ...(meta[baseId] || {}), originalGender: 'male' };
                metaChanged = true;
            }
        }
    }

    // Remove metadata entries whose files no longer exist
    if (persistBootstrap) {
        for (const baseId of Object.keys(meta)) {
            if (!items[baseId]) {
                delete meta[baseId];
                metaChanged = true;
            }
        }
        if (metaChanged || !fs.existsSync(AUDIO_META_FILE)) {
            writeAudioMeta(meta);
        }
    }

    return { items, files };
}

// Bootstrap sidecar once on startup
buildAudioInventory(true);

// Multer Storage Configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, CUSTOM_AUDIO_DIR);
    },
    filename: (req, file, cb) => {
        // Sanitize filename to prevent directory traversal
        const safeName = path.basename(file.originalname);
        cb(null, safeName);
    }
});

const upload = multer({ storage });

const GOLDEN_SLOTS = new Set([
    'perfect',
    'wrong_al_pause',
    'wrong_h',
    'both_h_al_wrong',
    'fatiha_7_clean',
    'fatiha_7_wrong_harakat',
    'fatiha_7_short_madd',
    'fatiha_5_clean',
    'fatiha_5_dropped_shaddah',
    'ruku_clean',
    'ruku_wrong',
]);
const devSampleStorage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, DEV_SAMPLES_DIR),
    filename: (req, file, cb) => cb(null, `${req.params.slot}.wav`),
});
const devSampleUpload = multer({ storage: devSampleStorage });

function validateGoldenSlot(req, res, next) {
    if (!GOLDEN_SLOTS.has(req.params.slot)) {
        return res.status(400).json({ error: 'Invalid golden test slot.' });
    }
    next();
}

// API Endpoints

// 1. Upload Audio (Superadmin only)
app.post('/api/save-audio', AuthController.requireSuperAdmin, upload.single('audio'), (req, res) => {
    if (!req.file) {
        return res.status(400).send('No file uploaded.');
    }
    const parsed = parseRecordingFilename(req.file.filename);
    const bodyGender = String(req.body?.originalGender || '').toLowerCase();
    const normGender = bodyGender === 'male' || bodyGender === 'brother'
        ? 'male'
        : bodyGender === 'female' || bodyGender === 'sister'
            ? 'female'
            : null;

    if (parsed && parsed.slot === 'original' && normGender && !parsed.baseId.endsWith('_expl')) {
        const meta = readAudioMeta();
        meta[parsed.baseId] = { originalGender: normGender };
        writeAudioMeta(meta);
    }

    const format = detectAudioFormat(req.file.path);
    console.log(`Saved: ${req.file.filename} (format=${format || 'unknown'}${normGender ? `, originalGender=${normGender}` : ''})`);
    res.json({ success: true, filename: req.file.filename, format, originalGender: normGender });
});

// 2. Check Audio by Phrase ID (with optional voice: 'male' | 'female' | 'brother' | 'sister')
app.get('/api/check-audio/:id', (req, res) => {
    const id = path.basename(req.params.id);
    let voice = req.query.voice;
    if (voice === 'brother') voice = 'male';
    if (voice === 'sister') voice = 'female';

    fs.readdir(CUSTOM_AUDIO_DIR, (err, files) => {
        if (err) {
            return res.status(500).json({ error: 'Unable to scan directory' });
        }

        const maleFile = files.find(f => f.startsWith(`rec_${id}_male.`) || f === `rec_${id}_male`);
        const femaleFile = files.find(f => f.startsWith(`rec_${id}_female.`) || f === `rec_${id}_female`);
        const origFile = files.find(f => (f.startsWith(`rec_${id}.`) || f === `rec_${id}`) && !f.includes('_male') && !f.includes('_female'));

        let selected = null;
        let isFallback = false;

        if (voice === 'male') {
            selected = maleFile || origFile;
            isFallback = !maleFile && !!origFile;
        } else if (voice === 'female') {
            selected = femaleFile || origFile;
            isFallback = !femaleFile && !!origFile;
        } else {
            selected = origFile || maleFile || femaleFile;
        }

        const meta = readAudioMeta();
        const savedGender = meta[id]?.originalGender || (femaleFile && !maleFile ? 'female' : maleFile && !femaleFile ? 'male' : null);

        if (selected) {
            res.json({
                exists: true,
                url: `/custom_audio/${selected}`,
                filename: selected,
                isFallback,
                originalGender: savedGender,
                format: detectAudioFormat(path.join(CUSTOM_AUDIO_DIR, selected)),
                availableVoices: {
                    original: !!origFile,
                    male: !!maleFile,
                    female: !!femaleFile
                }
            });
        } else {
            res.json({
                exists: false,
                originalGender: null,
                format: null,
                availableVoices: {
                    original: false,
                    male: false,
                    female: false
                }
            });
        }
    });
});

// 3. List All Audio Recordings (pass ?detailed=1 for batched inventory + sidecar metadata + format)
app.get('/api/list-audio', (req, res) => {
    try {
        if (req.query.detailed === '1' || req.query.detailed === 'true') {
            const { items, files } = buildAudioInventory(true);
            return res.json({ items, files });
        }
        const files = fs.readdirSync(CUSTOM_AUDIO_DIR);
        return res.json(files);
    } catch {
        return res.status(500).json({ error: 'Unable to scan directory' });
    }
});

// 4. Delete Audio Recording (Superadmin only)
app.delete('/api/delete-audio/:filename', AuthController.requireSuperAdmin, (req, res) => {
    const filename = path.basename(req.params.filename);
    const filepath = path.join(CUSTOM_AUDIO_DIR, filename);

    if (fs.existsSync(filepath)) {
        try {
            fs.unlinkSync(filepath);
            const parsed = parseRecordingFilename(filename);
            if (parsed) {
                const { items } = buildAudioInventory(false);
                const meta = readAudioMeta();
                const remaining = items[parsed.baseId];
                if (!remaining || (!remaining.original && !remaining.male && !remaining.female)) {
                    if (meta[parsed.baseId]) {
                        delete meta[parsed.baseId];
                        writeAudioMeta(meta);
                    }
                } else if (parsed.slot === 'original' && meta[parsed.baseId]) {
                    delete meta[parsed.baseId];
                    writeAudioMeta(meta);
                }
            }
            res.json({ success: true });
        } catch (e) {
            res.status(500).json({ error: 'Failed to delete file' });
        }
    } else {
        res.status(404).json({ error: 'File not found' });
    }
});

// 5. Guides Data Endpoint
app.get('/api/guides', (req, res) => {
    const guidesPath = path.join(DATA_DIR, 'guides.json');
    if (fs.existsSync(guidesPath)) {
        try {
            const data = JSON.parse(fs.readFileSync(guidesPath, 'utf8'));
            res.json(data);
        } catch (err) {
            res.status(500).json({ error: 'Failed to parse guides data' });
        }
    } else {
        res.status(404).json({ error: 'Guides file not found' });
    }
});

// 6. Progress Cloud Sync Endpoints
app.get('/api/progress', (req, res) => {
    if (fs.existsSync(PROGRESS_FILE)) {
        try {
            const data = JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));
            res.json(data);
        } catch (err) {
            res.json({ sections: {} });
        }
    } else {
        res.json({ sections: {} });
    }
});

app.post('/api/progress', (req, res) => {
    try {
        const payload = req.body || {};
        fs.writeFileSync(PROGRESS_FILE, JSON.stringify(payload, null, 2), 'utf8');
        res.json({ success: true, savedAt: new Date().toISOString() });
    } catch (err) {
        res.status(500).json({ error: 'Failed to save progress to server store' });
    }
});

// 7. Authentication Endpoints
app.post('/api/auth/register', AuthController.register);
app.post('/api/auth/login', AuthController.login);
app.post('/api/auth/verify-email', AuthController.verifyEmail);
app.post('/api/auth/resend-verification', AuthController.resendVerification);
app.post('/api/auth/forgot-password', AuthController.forgotPassword);
app.post('/api/auth/reset-password', AuthController.resetPassword);
app.get('/api/auth/me', AuthController.me);
app.put('/api/auth/update-profile', AuthController.updateProfile);
app.post('/api/auth/logout', AuthController.logout);

// 8. Superadmin Golden Audio Test Suite Endpoints
app.get('/api/dev-samples', AuthController.requireSuperAdmin, (req, res) => {
    const result = {};
    for (const slot of GOLDEN_SLOTS) {
        const filepath = path.join(DEV_SAMPLES_DIR, `${slot}.wav`);
        if (fs.existsSync(filepath)) {
            const stat = fs.statSync(filepath);
            result[slot] = {
                exists: true,
                size: stat.size,
                updatedAt: stat.mtime.toISOString(),
                url: `/api/dev-samples/${slot}/audio`,
            };
        } else {
            result[slot] = { exists: false };
        }
    }
    res.json(result);
});

app.post('/api/dev-samples/:slot', AuthController.requireSuperAdmin, validateGoldenSlot, devSampleUpload.single('audio'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No audio file uploaded.' });
    }
    res.json({
        success: true,
        slot: req.params.slot,
        size: req.file.size,
        url: `/api/dev-samples/${req.params.slot}/audio`,
    });
});

app.get('/api/dev-samples/:slot/audio', AuthController.requireSuperAdmin, validateGoldenSlot, (req, res) => {
    const filepath = path.join(DEV_SAMPLES_DIR, `${req.params.slot}.wav`);
    if (!fs.existsSync(filepath)) {
        return res.status(404).json({ error: 'Sample not found' });
    }
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(filepath);
});

const SAFE_VISUAL_NAME_RE = /^[a-z0-9_-]+\.png$/i;
const VISUAL_TARGETS = {
    visuals: VISUALS_DIR,
    postures: POSTURES_DIR,
};
const visualUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
});

function isPngBuffer(buf) {
    return (
        Buffer.isBuffer(buf) &&
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
    );
}

app.get('/api/list-visuals', (req, res) => {
    const readDirPngs = (dir) => {
        if (!fs.existsSync(dir)) return [];
        return fs.readdirSync(dir).filter((f) => SAFE_VISUAL_NAME_RE.test(f));
    };
    res.setHeader('Cache-Control', 'no-store');
    res.json({
        visuals: readDirPngs(VISUALS_DIR),
        postures: readDirPngs(POSTURES_DIR),
    });
});

app.post('/api/save-visual', AuthController.requireSuperAdmin, visualUpload.single('image'), (req, res) => {
    const target = String(req.body?.target || req.query?.target || 'visuals').toLowerCase();
    const targetDir = VISUAL_TARGETS[target];
    if (!targetDir) {
        return res.status(400).json({ error: 'Invalid upload target.' });
    }
    const rawName = String(req.body?.filename || req.query?.filename || req.file?.originalname || '');
    const safeName = path.basename(rawName);
    if (!SAFE_VISUAL_NAME_RE.test(safeName)) {
        return res.status(400).json({ error: 'Invalid filename. Expected a safe .png basename.' });
    }
    if (!req.file || !isPngBuffer(req.file.buffer)) {
        return res.status(400).json({ error: 'Invalid image payload. Expected a PNG file.' });
    }
    fs.mkdirSync(targetDir, { recursive: true });
    const destPath = path.join(targetDir, safeName);
    fs.writeFileSync(destPath, req.file.buffer);
    const url = `/assets/${target}/${safeName}?t=${Date.now()}`;
    console.log(`Saved visual: ${target}/${safeName} (${req.file.buffer.length} bytes)`);
    res.json({ success: true, target, filename: safeName, size: req.file.buffer.length, url });
});

app.delete('/api/delete-visual/:target/:filename', AuthController.requireSuperAdmin, (req, res) => {
    const target = String(req.params.target || '').toLowerCase();
    const targetDir = VISUAL_TARGETS[target];
    const safeName = path.basename(String(req.params.filename || ''));
    if (!targetDir || !SAFE_VISUAL_NAME_RE.test(safeName)) {
        return res.status(400).json({ error: 'Invalid target or filename.' });
    }
    const destPath = path.join(targetDir, safeName);
    if (fs.existsSync(destPath)) {
        fs.unlinkSync(destPath);
        console.log(`Deleted visual: ${target}/${safeName}`);
    }
    res.json({ success: true, target, filename: safeName });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Storage: ${CUSTOM_AUDIO_DIR}`);
});

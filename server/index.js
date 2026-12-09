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
const DATA_DIR = path.join(__dirname, '../src/data');
const PROGRESS_FILE = path.join(__dirname, 'progress_store.json');

// Ensure directory exists
if (!fs.existsSync(CUSTOM_AUDIO_DIR)) {
    fs.mkdirSync(CUSTOM_AUDIO_DIR, { recursive: true });
}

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

// API Endpoints

// 1. Upload Audio (Superadmin only)
app.post('/api/save-audio', AuthController.requireSuperAdmin, upload.single('audio'), (req, res) => {
    if (!req.file) {
        return res.status(400).send('No file uploaded.');
    }
    console.log(`Saved: ${req.file.filename}`);
    res.json({ success: true, filename: req.file.filename });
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

        if (selected) {
            res.json({
                exists: true,
                url: `/custom_audio/${selected}`,
                filename: selected,
                isFallback,
                availableVoices: {
                    original: !!origFile,
                    male: !!maleFile,
                    female: !!femaleFile
                }
            });
        } else {
            res.json({
                exists: false,
                availableVoices: {
                    original: false,
                    male: false,
                    female: false
                }
            });
        }
    });
});

// 3. List All Audio Recordings
app.get('/api/list-audio', (req, res) => {
    fs.readdir(CUSTOM_AUDIO_DIR, (err, files) => {
        if (err) {
            return res.status(500).json({ error: 'Unable to scan directory' });
        }
        res.json(files);
    });
});

// 4. Delete Audio Recording (Superadmin only)
app.delete('/api/delete-audio/:filename', AuthController.requireSuperAdmin, (req, res) => {
    const filename = path.basename(req.params.filename);
    const filepath = path.join(CUSTOM_AUDIO_DIR, filename);

    if (fs.existsSync(filepath)) {
        try {
            fs.unlinkSync(filepath);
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

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Storage: ${CUSTOM_AUDIO_DIR}`);
});

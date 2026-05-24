
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

// Enable CORS
app.use(cors());
app.use(express.json());

// Public Directory for Custom Audio
const PUBLIC_DIR = path.join(__dirname, '../public');
const CUSTOM_AUDIO_DIR = path.join(PUBLIC_DIR, 'custom_audio');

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
        // Use the original name passed from frontend which should include ID
        cb(null, file.originalname);
    }
});

const upload = multer({ storage });

// API Endpoints

// 1. Upload Audio
app.post('/api/save-audio', upload.single('audio'), (req, res) => {
    if (!req.file) {
        return res.status(400).send('No file uploaded.');
    }
    console.log(`Saved: ${req.file.filename}`);
    res.json({ success: true, filename: req.file.filename });
});

// 2. Check/List Audio
app.get('/api/check-audio/:id', (req, res) => {
    const id = req.params.id;
    // Check for both .wav and .webm (or whatever format we save)
    // We'll trust the frontend sends the exact filename if possible, or we check common exts.
    // Simplifying: Warning, we need to know the extension. Frontend should manage this.
    // Let's just list all files and let frontend filter.

    fs.readdir(CUSTOM_AUDIO_DIR, (err, files) => {
        if (err) {
            return res.status(500).json({ error: 'Unable to scan directory' });
        }
        // Filter for files matching the ID (prefix)
        const matching = files.find(f => f.startsWith(`rec_${id}.`) || f === `rec_${id}`);
        if (matching) {
            res.json({ exists: true, url: `/custom_audio/${matching}` });
        } else {
            res.json({ exists: false });
        }
    });
});

// 3. List All Recordings (for sync)
app.get('/api/list-audio', (req, res) => {
    fs.readdir(CUSTOM_AUDIO_DIR, (err, files) => {
        if (err) {
            return res.status(500).json({ error: 'Unable to scan directory' });
        }
        res.json(files);
    });
});

// 4. Delete Audio
app.delete('/api/delete-audio/:filename', (req, res) => {
    const filename = req.params.filename;
    const filepath = path.join(CUSTOM_AUDIO_DIR, filename);

    if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
        res.json({ success: true });
    } else {
        res.status(404).json({ error: "File not found" });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Storage: ${CUSTOM_AUDIO_DIR}`);
});

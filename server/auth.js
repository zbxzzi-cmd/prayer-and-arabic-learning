import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const USERS_FILE = path.join(__dirname, 'users_store.json');

// Ensure users store file exists
if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify({ users: [], sessions: [] }, null, 2));
}

function readStore() {
    try {
        const raw = fs.readFileSync(USERS_FILE, 'utf-8');
        const data = JSON.parse(raw);
        if (!data.users) data.users = [];
        if (!data.sessions) data.sessions = [];
        return data;
    } catch (e) {
        console.error('[AuthStore] Read error:', e);
        return { users: [], sessions: [] };
    }
}

function writeStore(data) {
    try {
        fs.writeFileSync(USERS_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
        console.error('[AuthStore] Write error:', e);
    }
}

// ── Password Hashing using Node native crypto (Scrypt) ────────────────
function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derivedKey = crypto.scryptSync(password, salt, 64);
    return `${salt}:${derivedKey.toString('hex')}`;
}

function verifyPassword(password, hash) {
    try {
        const [salt, key] = hash.split(':');
        const keyBuffer = Buffer.from(key, 'hex');
        const derivedKey = crypto.scryptSync(password, salt, 64);
        return crypto.timingSafeEqual(keyBuffer, derivedKey);
    } catch {
        return false;
    }
}

function generate6DigitCode() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

function sanitizeUser(user) {
    const { passwordHash, verificationCode, resetCode, ...safeUser } = user;
    return safeUser;
}

// ── Public Auth API Handlers ─────────────────────────────────────────

export const AuthController = {
    // 1. REGISTER
    register: (req, res) => {
        const { name, email, password, gender } = req.body;

        if (!name || !email || !password || !gender) {
            return res.status(400).json({ error: 'Name, email, password, and gender are required.' });
        }

        const cleanEmail = String(email).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }

        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
        }

        const validGender = gender === 'female' ? 'female' : 'male';

        const store = readStore();
        const existing = store.users.find(u => u.email === cleanEmail);
        if (existing) {
            return res.status(409).json({ error: 'An account with this email already exists.' });
        }

        const userId = 'usr_' + crypto.randomBytes(8).toString('hex');
        const verificationCode = generate6DigitCode();
        const verificationExpiry = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
        const defaultAvatar = validGender === 'female' ? 'female_student' : 'male_student';

        const newUser = {
            id: userId,
            name: String(name).trim(),
            email: cleanEmail,
            passwordHash: hashPassword(password),
            role: 'student',
            gender: validGender,
            avatar: defaultAvatar,
            reciterVoice: validGender === 'female' ? 'sister' : 'brother',
            isVerified: false,
            verificationCode,
            verificationExpiry,
            createdAt: new Date().toISOString()
        };

        // Create initial session token
        const token = 'tok_' + crypto.randomBytes(24).toString('hex');
        const session = {
            token,
            userId,
            createdAt: Date.now(),
            expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 days
        };

        store.users.push(newUser);
        store.sessions.push(session);
        writeStore(store);

        console.log(`[Auth] Registered new user ${cleanEmail} (${validGender}). Verification code: ${verificationCode}`);

        res.status(201).json({
            success: true,
            user: sanitizeUser(newUser),
            token,
            // Returned in response for immediate testing/offline verification convenience
            verificationCode,
            message: `Account created for ${newUser.name}! Please verify your email.`
        });
    },

    // 2. LOGIN
    login: (req, res) => {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        const cleanEmail = String(email).trim().toLowerCase();
        const store = readStore();
        const user = store.users.find(u => u.email === cleanEmail);

        if (!user || !verifyPassword(password, user.passwordHash)) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        // Create new session token
        const token = 'tok_' + crypto.randomBytes(24).toString('hex');
        store.sessions.push({
            token,
            userId: user.id,
            createdAt: Date.now(),
            expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000
        });
        writeStore(store);

        console.log(`[Auth] User ${cleanEmail} logged in.`);

        res.json({
            success: true,
            user: sanitizeUser(user),
            token,
            message: `Welcome back, ${user.name}!`
        });
    },

    // 3. VERIFY EMAIL
    verifyEmail: (req, res) => {
        const { email, code } = req.body;

        if (!email || !code) {
            return res.status(400).json({ error: 'Email and verification code are required.' });
        }

        const cleanEmail = String(email).trim().toLowerCase();
        const cleanCode = String(code).trim();
        const store = readStore();
        const user = store.users.find(u => u.email === cleanEmail);

        if (!user) {
            return res.status(404).json({ error: 'User not found.' });
        }

        if (user.isVerified) {
            return res.json({ success: true, user: sanitizeUser(user), message: 'Email is already verified!' });
        }

        if (user.verificationCode !== cleanCode) {
            return res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
        }

        if (user.verificationExpiry && Date.now() > user.verificationExpiry) {
            return res.status(400).json({ error: 'Verification code has expired. Please request a new one.' });
        }

        user.isVerified = true;
        user.verificationCode = null;
        user.verificationExpiry = null;
        writeStore(store);

        console.log(`[Auth] User ${cleanEmail} verified email.`);

        res.json({
            success: true,
            user: sanitizeUser(user),
            message: "Masha'Allah! Your email has been verified successfully."
        });
    },

    // 4. RESEND VERIFICATION CODE
    resendVerification: (req, res) => {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ error: 'Email is required.' });
        }

        const cleanEmail = String(email).trim().toLowerCase();
        const store = readStore();
        const user = store.users.find(u => u.email === cleanEmail);

        if (!user) {
            return res.status(404).json({ error: 'User not found.' });
        }

        if (user.isVerified) {
            return res.json({ success: true, message: 'Email is already verified.' });
        }

        const newCode = generate6DigitCode();
        user.verificationCode = newCode;
        user.verificationExpiry = Date.now() + 24 * 60 * 60 * 1000;
        writeStore(store);

        console.log(`[Auth] Resent verification code to ${cleanEmail}: ${newCode}`);

        res.json({
            success: true,
            verificationCode: newCode,
            message: `A new 6-digit verification code has been sent to ${cleanEmail}.`
        });
    },

    // 5. FORGOT PASSWORD (REQUEST RESET CODE)
    forgotPassword: (req, res) => {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ error: 'Email is required.' });
        }

        const cleanEmail = String(email).trim().toLowerCase();
        const store = readStore();
        const user = store.users.find(u => u.email === cleanEmail);

        if (!user) {
            // For security, don't leak user non-existence, but inform client
            return res.json({
                success: true,
                message: 'If an account exists with this email, a reset code has been sent.'
            });
        }

        const resetCode = generate6DigitCode();
        user.resetCode = resetCode;
        user.resetExpiry = Date.now() + 60 * 60 * 1000; // 1 hour
        writeStore(store);

        console.log(`[Auth] Password reset code for ${cleanEmail}: ${resetCode}`);

        res.json({
            success: true,
            resetCode,
            message: `A 6-digit password reset code has been sent to ${cleanEmail}.`
        });
    },

    // 6. RESET PASSWORD (VERIFY CODE & SET NEW PASSWORD)
    resetPassword: (req, res) => {
        const { email, code, newPassword } = req.body;

        if (!email || !code || !newPassword) {
            return res.status(400).json({ error: 'Email, reset code, and new password are required.' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
        }

        const cleanEmail = String(email).trim().toLowerCase();
        const cleanCode = String(code).trim();
        const store = readStore();
        const user = store.users.find(u => u.email === cleanEmail);

        if (!user || !user.resetCode) {
            return res.status(400).json({ error: 'No active password reset request found for this email.' });
        }

        if (user.resetCode !== cleanCode) {
            return res.status(400).json({ error: 'Invalid reset code. Please check and try again.' });
        }

        if (user.resetExpiry && Date.now() > user.resetExpiry) {
            return res.status(400).json({ error: 'Reset code has expired. Please request a new one.' });
        }

        user.passwordHash = hashPassword(newPassword);
        user.resetCode = null;
        user.resetExpiry = null;

        // Invalidate old sessions
        store.sessions = store.sessions.filter(s => s.userId !== user.id);

        // Create fresh session token
        const token = 'tok_' + crypto.randomBytes(24).toString('hex');
        store.sessions.push({
            token,
            userId: user.id,
            createdAt: Date.now(),
            expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000
        });

        writeStore(store);

        console.log(`[Auth] Password successfully reset for ${cleanEmail}.`);

        res.json({
            success: true,
            user: sanitizeUser(user),
            token,
            message: 'Your password has been reset successfully! You are now logged in.'
        });
    },

    // 7. GET CURRENT USER (ME)
    me: (req, res) => {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Authentication token required.' });
        }

        const token = authHeader.split(' ')[1];
        const store = readStore();
        const session = store.sessions.find(s => s.token === token && s.expiresAt > Date.now());

        if (!session) {
            return res.status(401).json({ error: 'Session expired or invalid.' });
        }

        const user = store.users.find(u => u.id === session.userId);
        if (!user) {
            return res.status(404).json({ error: 'User account not found.' });
        }

        res.json({ success: true, user: sanitizeUser(user) });
    },

    // 8. UPDATE PROFILE (Name, Gender, Avatar, ReciterVoice)
    updateProfile: (req, res) => {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Authentication token required.' });
        }

        const token = authHeader.split(' ')[1];
        const store = readStore();
        const session = store.sessions.find(s => s.token === token && s.expiresAt > Date.now());

        if (!session) {
            return res.status(401).json({ error: 'Session expired or invalid.' });
        }

        const user = store.users.find(u => u.id === session.userId);
        if (!user) {
            return res.status(404).json({ error: 'User account not found.' });
        }

        const { name, gender, avatar, avatarConfig, reciterVoice, level, learningGoal, onboardingCompleted } = req.body;

        if (name) user.name = String(name).trim();
        if (gender && (gender === 'male' || gender === 'female')) {
            user.gender = gender;
            // Update default voice if not explicitly provided
            if (!reciterVoice) {
                user.reciterVoice = gender === 'female' ? 'sister' : 'brother';
            }
        }
        if (avatar) user.avatar = String(avatar).trim();
        if (avatarConfig && typeof avatarConfig === 'object') {
            user.avatarConfig = avatarConfig;
        }
        if (reciterVoice && (reciterVoice === 'brother' || reciterVoice === 'sister')) {
            user.reciterVoice = reciterVoice;
        }
        if (level !== undefined) user.level = String(level).trim();
        if (learningGoal !== undefined) user.learningGoal = String(learningGoal).trim();
        if (typeof onboardingCompleted === 'boolean') {
            user.onboardingCompleted = onboardingCompleted;
        }

        writeStore(store);

        res.json({
            success: true,
            user: sanitizeUser(user),
            message: 'Profile updated successfully!'
        });
    },

    // 9. LOGOUT
    logout: (req, res) => {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            const store = readStore();
            store.sessions = store.sessions.filter(s => s.token !== token);
            writeStore(store);
        }
        res.json({ success: true, message: 'Logged out successfully.' });
    },

    // Middleware: Require authenticated Superadmin
    requireSuperAdmin: (req, res, next) => {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'Authentication required.' });
        }

        const token = authHeader.split(' ')[1];
        const store = readStore();
        const session = store.sessions.find(s => s.token === token && s.expiresAt > Date.now());
        if (!session) {
            return res.status(401).json({ error: 'Session expired or invalid.' });
        }

        const user = store.users.find(u => u.id === session.userId);
        if (!user || user.role !== 'superadmin') {
            return res.status(403).json({ error: 'Forbidden: Superadmin access required.' });
        }

        req.user = sanitizeUser(user);
        next();
    }
};

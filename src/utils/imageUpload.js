import { useState, useEffect } from 'react';
import AuthService from '../services/AuthService';

const SAFE_PNG_BASENAME_RE = /^[a-z0-9_-]+\.png$/i;

// Module-level live disk inventory (null = unknown/offline, Set = authoritative online list)
let knownVisualsSet = null;
let inflightInventoryPromise = null;
const uploadedUrlMap = new Map(); // filename -> cache-busted ?t=... URL

async function purgeVisualFromCaches(target, filename) {
    if (typeof caches === 'undefined') return;
    const targetPath = `/assets/${target}/${filename}`;
    try {
        const cacheNames = await caches.keys();
        await Promise.all(
            cacheNames.map(async (name) => {
                try {
                    const cache = await caches.open(name);
                    const keys = await cache.keys();
                    await Promise.all(
                        keys
                            .filter((req) => {
                                try {
                                    return new URL(req.url).pathname === targetPath;
                                } catch {
                                    return false;
                                }
                            })
                            .map((req) => cache.delete(req))
                    );
                } catch {
                    // Ignore per-cache errors
                }
            })
        );
    } catch {
        // Ignore Cache API errors
    }
}

export async function refreshVisualInventory(force = false) {
    if (!force && inflightInventoryPromise) return inflightInventoryPromise;
    inflightInventoryPromise = (async () => {
        const res = await listServerVisuals();
        if (!res.error) {
            knownVisualsSet = new Set((res.visuals || []).map((f) => f.toLowerCase()));
            // Drop stale cache-busted URLs for any file no longer on disk
            for (const key of Array.from(uploadedUrlMap.keys())) {
                if (!knownVisualsSet.has(key.toLowerCase())) {
                    uploadedUrlMap.delete(key);
                }
            }
        }
        return knownVisualsSet;
    })();
    try {
        return await inflightInventoryPromise;
    } finally {
        inflightInventoryPromise = null;
    }
}

export function isVisualKnownMissing(imagePath) {
    if (!imagePath || knownVisualsSet === null) return false;
    const filename = getVisualFilenameFromPath(imagePath);
    if (!filename) return false;
    return !knownVisualsSet.has(filename.toLowerCase());
}

export function getResolvedVisualUrl(imagePath) {
    if (!imagePath) return null;
    const filename = getVisualFilenameFromPath(imagePath);
    if (filename && uploadedUrlMap.has(filename)) {
        return uploadedUrlMap.get(filename);
    }
    return imagePath;
}

/**
 * Lightweight hook keeping Flashcards, Guided Repetition, and Match Game synced
 * with disk reality (prevents browser/SW cache from resurrecting deleted PNGs).
 */
export function useVisualInventory() {
    const [, setTick] = useState(0);

    useEffect(() => {
        let active = true;
        refreshVisualInventory(true).then(() => {
            if (active) setTick((t) => t + 1);
        });
        const onUpdate = () => {
            if (active) setTick((t) => t + 1);
        };
        window.addEventListener('visual-image-updated', onUpdate);
        return () => {
            active = false;
            window.removeEventListener('visual-image-updated', onUpdate);
        };
    }, []);

    return {
        isKnownMissing: isVisualKnownMissing,
        resolveUrl: getResolvedVisualUrl,
    };
}

export function getVisualFilenameFromPath(imagePath) {
    if (!imagePath) return '';
    const clean = String(imagePath).split('?')[0];
    const parts = clean.split('/');
    const base = parts[parts.length - 1] || '';
    if (!base) return '';
    if (SAFE_PNG_BASENAME_RE.test(base)) return base;
    const stem = base.replace(/\.[^.]+$/, '').replace(/[^a-z0-9_-]/gi, '_');
    return stem ? `${stem}.png` : '';
}

export function normalizeImageToPng(file, maxSide = 1024) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type?.startsWith('image/')) {
            reject(new Error('Please select a valid image file.'));
            return;
        }
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                let width = img.naturalWidth || img.width || 512;
                let height = img.naturalHeight || img.height || 512;
                const longest = Math.max(width, height);
                if (longest > maxSide) {
                    const scale = maxSide / longest;
                    width = Math.max(1, Math.round(width * scale));
                    height = Math.max(1, Math.round(height * scale));
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    URL.revokeObjectURL(objectUrl);
                    reject(new Error('Could not process image in this browser.'));
                    return;
                }
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob(
                    (blob) => {
                        URL.revokeObjectURL(objectUrl);
                        if (!blob) {
                            reject(new Error('Failed to encode PNG image.'));
                            return;
                        }
                        resolve(blob);
                    },
                    'image/png'
                );
            } catch (err) {
                URL.revokeObjectURL(objectUrl);
                reject(err);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Could not read the selected image file.'));
        };
        img.src = objectUrl;
    });
}

export async function listServerVisuals() {
    try {
        const res = await fetch('/api/list-visuals', { cache: 'no-store' });
        if (!res.ok) return { visuals: [], postures: [], error: true };
        const data = await res.json();
        return {
            visuals: Array.isArray(data?.visuals) ? data.visuals : [],
            postures: Array.isArray(data?.postures) ? data.postures : [],
            error: false,
        };
    } catch {
        return { visuals: [], postures: [], error: true };
    }
}

export async function uploadVisualImage({ filename, file, target = 'visuals' }) {
    const safeName = getVisualFilenameFromPath(filename);
    if (!safeName) {
        throw new Error('Invalid target image filename.');
    }
    const pngBlob = await normalizeImageToPng(file, 1024);
    const formData = new FormData();
    formData.append('image', pngBlob, safeName);
    formData.append('target', target);
    formData.append('filename', safeName);

    const token = AuthService.getToken();
    const res = await fetch('/api/save-visual', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
    });

    if (!res.ok) {
        let errText = '';
        try {
            const errJson = await res.json();
            if (errJson?.error) errText = errJson.error;
        } catch {
            // Response was HTML/text (e.g. Express 404 page)
        }
        if (!errText) {
            if (res.status === 404) {
                errText = 'Upload route not active yet — restart npm run dev';
            } else if (res.status === 401 || res.status === 403) {
                errText = 'Please sign in as Superadmin';
            } else if (res.status === 413) {
                errText = 'Image too large (max 5 MB)';
            } else {
                errText = `Upload failed (HTTP ${res.status})`;
            }
        }
        throw new Error(errText);
    }

    const result = await res.json();
    if (result.target === 'visuals' && result.filename) {
        if (knownVisualsSet === null) knownVisualsSet = new Set();
        knownVisualsSet.add(result.filename.toLowerCase());
        if (result.url) uploadedUrlMap.set(result.filename, result.url);
    }
    window.dispatchEvent(
        new CustomEvent('visual-image-updated', {
            detail: { target: result.target, filename: result.filename, url: result.url },
        })
    );
    return result;
}

export async function deleteVisualImage({ filename, target = 'postures' }) {
    const safeName = getVisualFilenameFromPath(filename);
    if (!safeName) return false;
    const token = AuthService.getToken();
    const res = await fetch(`/api/delete-visual/${encodeURIComponent(target)}/${encodeURIComponent(safeName)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (res.ok) {
        if (target === 'visuals') {
            if (knownVisualsSet !== null) {
                knownVisualsSet.delete(safeName.toLowerCase());
            }
            uploadedUrlMap.delete(safeName);
        }
        await purgeVisualFromCaches(target, safeName);
        window.dispatchEvent(
            new CustomEvent('visual-image-updated', {
                detail: { target, filename: safeName, url: null },
            })
        );
        return true;
    }
    return false;
}

export function getUniqueVisualEntries(sections = [], existingVisualFiles = []) {
    const existingSet = new Set((existingVisualFiles || []).map((f) => f.toLowerCase()));
    const byFile = new Map();

    for (const section of sections) {
        for (const phrase of section.phrases || []) {
            if (!phrase?.image) continue;
            const filename = getVisualFilenameFromPath(phrase.image);
            if (!filename) continue;
            if (!byFile.has(filename)) {
                byFile.set(filename, {
                    filename,
                    path: phrase.image,
                    description: phrase.visual_description || '',
                    sectionTitles: new Set(),
                    phraseIds: [],
                    exists: existingSet.has(filename.toLowerCase()),
                });
            }
            const entry = byFile.get(filename);
            if (section?.title) entry.sectionTitles.add(section.title);
            if (phrase?.id) entry.phraseIds.push(phrase.id);
            if (!entry.description && phrase?.visual_description) {
                entry.description = phrase.visual_description;
            }
        }
    }

    return Array.from(byFile.values()).map((entry) => ({
        ...entry,
        sectionTitles: Array.from(entry.sectionTitles),
    }));
}

import React, { useState, useEffect, useRef } from 'react';
import AuthService from '../../services/AuthService';
import { getVisualFilenameFromPath, uploadVisualImage } from '../../utils/imageUpload';
import './MissingImageDropBox.css';

const MissingImageDropBox = ({
    targetPath,
    filename: filenameProp,
    target = 'visuals',
    description = '',
    compact = false,
    fallback = null,
    onUploaded,
}) => {
    const [isSuperAdmin, setIsSuperAdmin] = useState(() => AuthService.isSuperAdmin());
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const inputRef = useRef(null);

    useEffect(() => {
        const handler = () => setIsSuperAdmin(AuthService.isSuperAdmin());
        window.addEventListener('auth-state-change', handler);
        return () => window.removeEventListener('auth-state-change', handler);
    }, []);

    // Non-superadmin learners NEVER see upload boxes or broken image icons
    if (!isSuperAdmin) {
        return fallback;
    }

    const safeName = getVisualFilenameFromPath(filenameProp || targetPath);
    if (!safeName) return fallback;

    const handleFile = async (file) => {
        if (!file || !file.type?.startsWith('image/')) {
            setErrorMsg('Please drop an image file (PNG, JPG, WebP).');
            return;
        }
        setErrorMsg('');
        setIsUploading(true);
        try {
            const result = await uploadVisualImage({ filename: safeName, file, target });
            onUploaded?.(result.url, result);
        } catch (err) {
            setErrorMsg(err?.message || 'Upload failed — check that the local server is running.');
        } finally {
            setIsUploading(false);
            if (inputRef.current) inputRef.current.value = '';
        }
    };

    const stopBubble = (e) => e.stopPropagation();

    return (
        <div
            className={`midb-box ${compact ? 'midb-box--compact' : ''} ${isDragging ? 'is-dragging' : ''} ${isUploading ? 'is-uploading' : ''}`}
            role="button"
            tabIndex={0}
            aria-label={`Upload image for ${safeName}`}
            onClick={(e) => {
                stopBubble(e);
                if (!isUploading) inputRef.current?.click();
            }}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    stopBubble(e);
                    if (!isUploading) inputRef.current?.click();
                }
            }}
            onDragOver={(e) => {
                e.preventDefault();
                stopBubble(e);
                if (!isDragging) setIsDragging(true);
            }}
            onDragLeave={(e) => {
                stopBubble(e);
                setIsDragging(false);
            }}
            onDrop={(e) => {
                e.preventDefault();
                stopBubble(e);
                setIsDragging(false);
                const file = e.dataTransfer?.files?.[0];
                if (file) handleFile(file);
            }}
        >
            <input
                ref={inputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onClick={stopBubble}
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                }}
            />

            <span className="material-symbols-outlined midb-icon" aria-hidden="true">
                {isUploading ? 'progress_activity' : 'add_photo_alternate'}
            </span>

            <div className="midb-text">
                <span className="midb-title">
                    {isUploading
                        ? 'Saving PNG…'
                        : compact
                            ? 'Add image'
                            : 'Drop or click to upload image'}
                </span>
                {!compact && description && (
                    <span className="midb-desc">{description}</span>
                )}
                {!compact && (
                    <code className="midb-file">{safeName}</code>
                )}
                {errorMsg && (
                    <span className="midb-error" role="alert">{errorMsg}</span>
                )}
            </div>
        </div>
    );
};

export default MissingImageDropBox;

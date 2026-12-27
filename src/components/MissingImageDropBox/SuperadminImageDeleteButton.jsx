import React, { useState, useEffect } from 'react';
import AuthService from '../../services/AuthService';
import { getVisualFilenameFromPath, deleteVisualImage } from '../../utils/imageUpload';
import './MissingImageDropBox.css';

const SuperadminImageDeleteButton = ({
    targetPath,
    filename: filenameProp,
    target = 'visuals',
    compact = false,
    onDeleted,
}) => {
    const [isSuperAdmin, setIsSuperAdmin] = useState(() => AuthService.isSuperAdmin());
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        const handler = () => setIsSuperAdmin(AuthService.isSuperAdmin());
        window.addEventListener('auth-state-change', handler);
        return () => window.removeEventListener('auth-state-change', handler);
    }, []);

    if (!isSuperAdmin) return null;

    const safeName = getVisualFilenameFromPath(filenameProp || targetPath);
    if (!safeName) return null;

    const handleDelete = async (e) => {
        e.stopPropagation();
        if (isDeleting) return;
        if (!window.confirm(`Remove ${safeName} so you can upload a new image?`)) return;
        setIsDeleting(true);
        try {
            const ok = await deleteVisualImage({ filename: safeName, target });
            if (ok) {
                onDeleted?.(safeName);
            }
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <button
            type="button"
            className={`midb-delete-btn ${compact ? 'midb-delete-btn--compact' : ''}`}
            onClick={handleDelete}
            disabled={isDeleting}
            title={`Remove ${safeName}`}
            aria-label={`Remove image ${safeName}`}
        >
            <span className="material-symbols-outlined" aria-hidden="true">
                {isDeleting ? 'progress_activity' : 'delete'}
            </span>
        </button>
    );
};

export default SuperadminImageDeleteButton;

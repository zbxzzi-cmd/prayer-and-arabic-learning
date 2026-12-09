import React, { useState, useEffect } from 'react';
import './ToastNotification.css';

const ToastNotification = () => {
    const [toasts, setToasts] = useState([]);

    useEffect(() => {
        const handleToast = (e) => {
            const { message, type = 'info', id = Date.now() + Math.random() } = e.detail || {};
            if (!message) return;

            setToasts(prev => [...prev, { id, message, type }]);

            // Auto-dismiss after 3.5 seconds
            setTimeout(() => {
                setToasts(prev => prev.filter(t => t.id !== id));
            }, 3500);
        };

        window.addEventListener('toast-notification', handleToast);
        return () => window.removeEventListener('toast-notification', handleToast);
    }, []);

    const dismissToast = (id) => {
        setToasts(prev => prev.filter(t => t.id !== id));
    };

    if (toasts.length === 0) return null;

    const getIcon = (type) => {
        switch (type) {
            case 'achievement': return 'military_tech';
            case 'success': return 'check_circle';
            case 'warning': return 'warning';
            default: return 'info';
        }
    };

    return (
        <div className="toast-container" aria-live="polite">
            {toasts.map(toast => (
                <div key={toast.id} className={`toast-card toast-${toast.type}`}>
                    <div className="toast-icon-wrap">
                        <span className="material-symbols-outlined fill-icon">
                            {getIcon(toast.type)}
                        </span>
                    </div>
                    <div className="toast-message">
                        {toast.message}
                    </div>
                    <button
                        className="toast-close-btn"
                        onClick={() => dismissToast(toast.id)}
                        aria-label="Dismiss notification"
                    >
                        <span className="material-symbols-outlined">close</span>
                    </button>
                </div>
            ))}
        </div>
    );
};

export default ToastNotification;

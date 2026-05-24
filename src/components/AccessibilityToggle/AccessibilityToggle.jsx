import React, { useState, useEffect } from 'react';
import './AccessibilityToggle.css';

const AccessibilityToggle = () => {
    // Check local storage or default to false
    const [isAccessible, setIsAccessible] = useState(() => {
        const saved = localStorage.getItem('accessibilityMode');
        return saved === 'true';
    });

    useEffect(() => {
        // Apply class to body
        if (isAccessible) {
            document.body.classList.add('accessible-mode');
        } else {
            document.body.classList.remove('accessible-mode');
        }
        localStorage.setItem('accessibilityMode', isAccessible);
    }, [isAccessible]);

    return (
        <button
            className={`accessibility-toggle ${isAccessible ? 'active' : ''}`}
            onClick={() => setIsAccessible(!isAccessible)}
            title="Toggle Accessibility Mode (Larger Text)"
            aria-label="Toggle Accessibility Mode"
        >
            <span className="icon">Aa</span>
        </button>
    );
};

export default AccessibilityToggle;

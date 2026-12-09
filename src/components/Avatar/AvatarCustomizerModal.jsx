import React, { useState, useEffect } from 'react';
import Avatar from './Avatar';
import AvatarService, {
  SKIN_TONES,
  EYE_COLORS,
  GLASSES_STYLES,
  HIJAB_STYLES,
  HIJAB_COLORS,
  HAIR_STYLES,
  HAIR_COLORS,
  BEARD_STYLES,
  getDefaultAvatarConfig
} from '../../services/AvatarService';
import AuthService from '../../services/AuthService';
import './AvatarCustomizerModal.css';

const AvatarCustomizerModal = ({ isOpen: propIsOpen, initialConfig, onSave, onClose }) => {
  const [isOpen, setIsOpen] = useState(propIsOpen || false);
  const [config, setConfig] = useState(() => {
    const user = AuthService.getCurrentUser();
    return initialConfig || user?.avatarConfig || getDefaultAvatarConfig(user?.gender || 'male');
  });

  const [activeTab, setActiveTab] = useState('skin'); // 'skin' | 'eyes' | 'head' | 'beard' | 'glasses'

  useEffect(() => {
    if (propIsOpen !== undefined) {
      setIsOpen(propIsOpen);
    }
  }, [propIsOpen]);

  // Global event listener to open avatar studio
  useEffect(() => {
    const handler = (e) => {
      setIsOpen(true);
      const user = AuthService.getCurrentUser();
      const initial = e.detail?.config || user?.avatarConfig || getDefaultAvatarConfig(user?.gender || 'male');
      setConfig(initial);
      setActiveTab(initial.gender === 'female' ? 'hijab' : 'hair');
    };
    window.addEventListener('open-avatar-customizer', handler);
    return () => window.removeEventListener('open-avatar-customizer', handler);
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    if (onClose) onClose();
  };

  const handleUpdate = (key, value) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    // Save to user profile via AuthService
    await AuthService.updateProfile({ avatarConfig: config });

    window.dispatchEvent(new CustomEvent('toast-notification', {
      detail: { message: "Avatar personalized and saved! ✨", type: 'success' }
    }));

    if (onSave) onSave(config);
    handleClose();
  };

  const handleReset = () => {
    setConfig(getDefaultAvatarConfig(config.gender));
  };

  if (!isOpen) return null;

  const isSister = config.gender === 'female';

  return (
    <div className="avatar-modal-backdrop" onClick={handleClose}>
      <div className="avatar-modal-card" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="avatar-modal-header">
          <div>
            <span className="studio-pill">Avatar Studio</span>
            <h2>Personalize Your Avatar</h2>
          </div>
          <button className="modal-close-btn" onClick={handleClose}>✕</button>
        </div>

        {/* Live Preview Display */}
        <div className="avatar-preview-stage">
          <div className="avatar-circle-halo">
            <Avatar config={config} size={110} />
          </div>
          <span className="preview-label">
            {isSister ? "Sister's Custom Avatar" : "Brother's Custom Avatar"}
          </span>
        </div>

        {/* Tab Navigation */}
        <div className="customizer-tabs-row">
          {isSister ? (
            <>
              <button
                className={`cust-tab-btn ${activeTab === 'hijab' ? 'active' : ''}`}
                onClick={() => setActiveTab('hijab')}
              >
                🧕 Hijab
              </button>
              <button
                className={`cust-tab-btn ${activeTab === 'skin' ? 'active' : ''}`}
                onClick={() => setActiveTab('skin')}
              >
                🎨 Skin
              </button>
              <button
                className={`cust-tab-btn ${activeTab === 'eyes' ? 'active' : ''}`}
                onClick={() => setActiveTab('eyes')}
              >
                👁️ Eyes
              </button>
              <button
                className={`cust-tab-btn ${activeTab === 'glasses' ? 'active' : ''}`}
                onClick={() => setActiveTab('glasses')}
              >
                👓 Glasses
              </button>
            </>
          ) : (
            <>
              <button
                className={`cust-tab-btn ${activeTab === 'hair' ? 'active' : ''}`}
                onClick={() => setActiveTab('hair')}
              >
                💈 Hair/Kufi
              </button>
              <button
                className={`cust-tab-btn ${activeTab === 'beard' ? 'active' : ''}`}
                onClick={() => setActiveTab('beard')}
              >
                🧔 Beard
              </button>
              <button
                className={`cust-tab-btn ${activeTab === 'skin' ? 'active' : ''}`}
                onClick={() => setActiveTab('skin')}
              >
                🎨 Skin
              </button>
              <button
                className={`cust-tab-btn ${activeTab === 'eyes' ? 'active' : ''}`}
                onClick={() => setActiveTab('eyes')}
              >
                👁️ Eyes
              </button>
              <button
                className={`cust-tab-btn ${activeTab === 'glasses' ? 'active' : ''}`}
                onClick={() => setActiveTab('glasses')}
              >
                👓 Glasses
              </button>
            </>
          )}
        </div>

        {/* ── TAB CONTENT ────────────────────────────────────────────── */}
        <div className="customizer-content-panel">
          {/* 1. HIJAB (SISTERS) */}
          {isSister && activeTab === 'hijab' && (
            <div className="option-section">
              <span className="sub-label">Hijab Color:</span>
              <div className="color-swatches-grid">
                {HIJAB_COLORS.map(c => (
                  <button
                    key={c.id}
                    className={`color-swatch-btn ${config.hijabColor === c.id ? 'active' : ''}`}
                    style={{ backgroundColor: c.hex }}
                    onClick={() => handleUpdate('hijabColor', c.id)}
                    title={c.label}
                  >
                    {config.hijabColor === c.id && <span className="swatch-check">✓</span>}
                  </button>
                ))}
              </div>

              <span className="sub-label" style={{ marginTop: '16px' }}>Hijab Style:</span>
              <div className="options-pill-grid">
                {HIJAB_STYLES.map(s => (
                  <button
                    key={s.id}
                    className={`option-choice-card ${config.hijabStyle === s.id ? 'active' : ''}`}
                    onClick={() => handleUpdate('hijabStyle', s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 2. HAIR & HEADWEAR (BROTHERS) */}
          {!isSister && activeTab === 'hair' && (
            <div className="option-section">
              <span className="sub-label">Hair & Headwear Style:</span>
              <div className="options-pill-grid">
                {HAIR_STYLES.map(h => (
                  <button
                    key={h.id}
                    className={`option-choice-card ${config.hairStyle === h.id ? 'active' : ''}`}
                    onClick={() => handleUpdate('hairStyle', h.id)}
                  >
                    {h.label}
                  </button>
                ))}
              </div>

              <span className="sub-label" style={{ marginTop: '16px' }}>Hair Color:</span>
              <div className="color-swatches-grid">
                {HAIR_COLORS.map(c => (
                  <button
                    key={c.id}
                    className={`color-swatch-btn ${config.hairColor === c.id ? 'active' : ''}`}
                    style={{ backgroundColor: c.hex }}
                    onClick={() => handleUpdate('hairColor', c.id)}
                    title={c.label}
                  >
                    {config.hairColor === c.id && <span className="swatch-check" style={{ color: '#FFF' }}>✓</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 3. BEARD (BROTHERS) */}
          {!isSister && activeTab === 'beard' && (
            <div className="option-section">
              <span className="sub-label">Beard & Facial Hair:</span>
              <div className="options-pill-grid">
                {BEARD_STYLES.map(b => (
                  <button
                    key={b.id}
                    className={`option-choice-card ${config.beardStyle === b.id ? 'active' : ''}`}
                    onClick={() => handleUpdate('beardStyle', b.id)}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 4. SKIN TONE */}
          {activeTab === 'skin' && (
            <div className="option-section">
              <span className="sub-label">Skin Tone:</span>
              <div className="color-swatches-grid">
                {SKIN_TONES.map(s => (
                  <button
                    key={s.id}
                    className={`color-swatch-btn ${config.skinTone === s.id ? 'active' : ''}`}
                    style={{ backgroundColor: s.hex }}
                    onClick={() => handleUpdate('skinTone', s.id)}
                    title={s.label}
                  >
                    {config.skinTone === s.id && <span className="swatch-check" style={{ color: '#000' }}>✓</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 5. EYES */}
          {activeTab === 'eyes' && (
            <div className="option-section">
              <span className="sub-label">Eye Color:</span>
              <div className="color-swatches-grid">
                {EYE_COLORS.map(e => (
                  <button
                    key={e.id}
                    className={`color-swatch-btn ${config.eyeColor === e.id ? 'active' : ''}`}
                    style={{ backgroundColor: e.hex }}
                    onClick={() => handleUpdate('eyeColor', e.id)}
                    title={e.label}
                  >
                    {config.eyeColor === e.id && <span className="swatch-check" style={{ color: '#FFF' }}>✓</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 6. GLASSES */}
          {activeTab === 'glasses' && (
            <div className="option-section">
              <span className="sub-label">Eyewear:</span>
              <div className="options-pill-grid">
                {GLASSES_STYLES.map(g => (
                  <button
                    key={g.id}
                    className={`option-choice-card ${config.glasses === g.id ? 'active' : ''}`}
                    onClick={() => handleUpdate('glasses', g.id)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="avatar-modal-footer">
          <button type="button" className="btn-reset-avatar" onClick={handleReset}>
            Reset
          </button>
          <button type="button" className="btn-save-avatar" onClick={handleSave}>
            Save Avatar ✨
          </button>
        </div>
      </div>
    </div>
  );
};

export default AvatarCustomizerModal;

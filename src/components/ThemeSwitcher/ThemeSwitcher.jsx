import React, { useState, useEffect, useRef } from 'react';

// ── colour helpers ───────────────────────────────────────────────────────────
const hexToRgb = (hex) => {
    const c = hex.replace('#', '');
    return [parseInt(c.slice(0,2),16), parseInt(c.slice(2,4),16), parseInt(c.slice(4,6),16)];
};
const rgbToHex = (r,g,b) =>
    '#' + [r,g,b].map(v => Math.min(255,Math.max(0,Math.round(v))).toString(16).padStart(2,'0')).join('');
const blendWhite = (hex, ratio) => {
    const [r,g,b] = hexToRgb(hex);
    return rgbToHex(r*ratio+255*(1-ratio), g*ratio+255*(1-ratio), b*ratio+255*(1-ratio));
};
const darkenHex = (hex, f) => { const [r,g,b] = hexToRgb(hex); return rgbToHex(r*f,g*f,b*f); };
const getLum = (hex) => {
    const lin = hexToRgb(hex).map(v => { const c=v/255; return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4); });
    return 0.2126*lin[0]+0.7152*lin[1]+0.0722*lin[2];
};

// ── preset themes ────────────────────────────────────────────────────────────
const PRESETS = [
    {
        id: 'emerald', name: 'Vibrant Emerald',
        swatches: ['#0B7A5C','#E5C04A','#FBF7EF'],
        vars: {
            '--color-primary':'#0B7A5C','--color-primary-container':'#1A9E78',
            '--color-on-primary':'#ffffff','--color-on-primary-container':'#C8EEE1',
            '--color-secondary':'#8C6400','--color-secondary-container':'#E5C04A',
            '--color-on-secondary':'#ffffff','--color-on-secondary-container':'#2C1F00',
            '--color-secondary-fixed':'#FAEAA0','--color-secondary-fixed-dim':'#E5C04A','--color-on-secondary-fixed':'#2C1F00',
            '--color-background':'#FBF7EF','--color-surface':'#FBF7EF','--color-surface-bright':'#FBF7EF',
            '--color-surface-dim':'#D8D5CD',
            '--color-surface-container-lowest':'#FFFFFF','--color-surface-container-low':'#F5F2E8',
            '--color-surface-container':'#EFEDE8','--color-surface-container-high':'#EAEAD8',
            '--color-surface-container-highest':'#E4E2D8','--color-surface-variant':'#E0DDD5',
            '--color-on-surface':'#1b1c1a','--color-on-surface-variant':'#3f4946',
            '--color-outline':'#707976','--color-outline-variant':'#bfc9c5',
            '--color-inverse-surface':'#30312e','--color-inverse-on-surface':'#f2f0ed',
            '--shadow-premium':'0 20px 40px rgba(11,122,92,0.07)','--shadow-card':'0 12px 32px rgba(11,122,92,0.05)',
            '--shadow-glow':'0 0 30px rgba(11,122,92,0.22)','--shadow-nav':'0 20px 40px rgba(11,122,92,0.07)',
            '--shadow-nav-up':'0 -10px 30px rgba(11,122,92,0.09)','--glass-bg':'rgba(251,247,239,0.80)',
        },
    },
    {
        id: 'lavender', name: 'Lavender Fields',
        swatches: ['#6A238B','#F0B994','#F3ECF9'],
        vars: {
            '--color-primary':'#6A238B','--color-primary-container':'#8F3DB5',
            '--color-on-primary':'#ffffff','--color-on-primary-container':'#F0E0FA',
            '--color-secondary':'#9E6B3A','--color-secondary-container':'#F0B994',
            '--color-on-secondary':'#ffffff','--color-on-secondary-container':'#3C2000',
            '--color-secondary-fixed':'#FAE4D0','--color-secondary-fixed-dim':'#F0B994','--color-on-secondary-fixed':'#3C2000',
            '--color-background':'#F3ECF9','--color-surface':'#F3ECF9','--color-surface-bright':'#F3ECF9',
            '--color-surface-dim':'#DDD4E8',
            '--color-surface-container-lowest':'#FFFFFF','--color-surface-container-low':'#EEE5F6',
            '--color-surface-container':'#E9DEF3','--color-surface-container-high':'#E3D6EF',
            '--color-surface-container-highest':'#DCCFEB','--color-surface-variant':'#D5C6E5',
            '--color-on-surface':'#1C0F22','--color-on-surface-variant':'#4E3D5C',
            '--color-outline':'#7E6B8A','--color-outline-variant':'#CFC0DC',
            '--color-inverse-surface':'#311A3D','--color-inverse-on-surface':'#F5EEF9',
            '--shadow-premium':'0 20px 40px rgba(106,35,139,0.08)','--shadow-card':'0 12px 32px rgba(106,35,139,0.06)',
            '--shadow-glow':'0 0 30px rgba(106,35,139,0.25)','--shadow-nav':'0 20px 40px rgba(106,35,139,0.08)',
            '--shadow-nav-up':'0 -10px 30px rgba(106,35,139,0.10)','--glass-bg':'rgba(243,236,249,0.80)',
        },
    },
    {
        id: 'rosewood', name: 'Rosewood & Honey',
        swatches: ['#8E3E3E','#E5A93B','#FCF6F2'],
        vars: {
            '--color-primary':'#8E3E3E','--color-primary-container':'#B05050',
            '--color-on-primary':'#ffffff','--color-on-primary-container':'#FFE4E4',
            '--color-secondary':'#7A4C00','--color-secondary-container':'#E5A93B',
            '--color-on-secondary':'#ffffff','--color-on-secondary-container':'#2C1200',
            '--color-secondary-fixed':'#FAE0B0','--color-secondary-fixed-dim':'#E5A93B','--color-on-secondary-fixed':'#2C1200',
            '--color-background':'#FCF6F2','--color-surface':'#FCF6F2','--color-surface-bright':'#FCF6F2',
            '--color-surface-dim':'#D8D0CC',
            '--color-surface-container-lowest':'#FFFFFF','--color-surface-container-low':'#F7EFE9',
            '--color-surface-container':'#F2E8E2','--color-surface-container-high':'#EDE1D8',
            '--color-surface-container-highest':'#E8D8CE','--color-surface-variant':'#E5D0C8',
            '--color-on-surface':'#1E1513','--color-on-surface-variant':'#52433F',
            '--color-outline':'#877470','--color-outline-variant':'#D5BFBA',
            '--color-inverse-surface':'#35201D','--color-inverse-on-surface':'#FDEDEA',
            '--shadow-premium':'0 20px 40px rgba(142,62,62,0.07)','--shadow-card':'0 12px 32px rgba(142,62,62,0.05)',
            '--shadow-glow':'0 0 30px rgba(142,62,62,0.22)','--shadow-nav':'0 20px 40px rgba(142,62,62,0.07)',
            '--shadow-nav-up':'0 -10px 30px rgba(142,62,62,0.09)','--glass-bg':'rgba(252,246,242,0.80)',
        },
    },
    {
        id: 'pastel', name: 'Sage & Peach',
        swatches: ['#5A8A78','#EFBF9A','#F7FAF8'],
        vars: {
            '--color-primary':'#5A8A78','--color-primary-container':'#A8C5B8',
            '--color-on-primary':'#ffffff','--color-on-primary-container':'#1A3530',
            '--color-secondary':'#8C4A20','--color-secondary-container':'#FADDD3',
            '--color-on-secondary':'#ffffff','--color-on-secondary-container':'#4A2010',
            '--color-secondary-fixed':'#FEF0EA','--color-secondary-fixed-dim':'#EFBF9A','--color-on-secondary-fixed':'#4A2010',
            '--color-background':'#F7FAF8','--color-surface':'#F7FAF8','--color-surface-bright':'#F7FAF8',
            '--color-surface-dim':'#CDD8D3',
            '--color-surface-container-lowest':'#FFFFFF','--color-surface-container-low':'#F0F5F2',
            '--color-surface-container':'#E8EFEB','--color-surface-container-high':'#E0EAE5',
            '--color-surface-container-highest':'#D8E3DC','--color-surface-variant':'#D3DFC5',
            '--color-on-surface':'#1A1E1D','--color-on-surface-variant':'#3F4945',
            '--color-outline':'#6F7973','--color-outline-variant':'#C5CFB9',
            '--color-inverse-surface':'#2C302E','--color-inverse-on-surface':'#EFF4F1',
            '--shadow-premium':'0 20px 40px rgba(90,138,120,0.07)','--shadow-card':'0 12px 32px rgba(90,138,120,0.05)',
            '--shadow-glow':'0 0 30px rgba(90,138,120,0.20)','--shadow-nav':'0 20px 40px rgba(90,138,120,0.07)',
            '--shadow-nav-up':'0 -10px 30px rgba(90,138,120,0.09)','--glass-bg':'rgba(247,250,248,0.80)',
        },
    },
];

// ── derive full vars from 3 user colours ──────────────────────────────────────
const buildCustomVars = ({ primary, accent, background }) => {
    const [pr,pg,pb] = hexToRgb(primary);
    const [bgR,bgG,bgB] = hexToRgb(background);
    const lum = getLum(primary);
    const onPrimary = lum < 0.35 ? '#ffffff' : '#1b1c1a';
    const surf = (f) => {
        const t=0.025*f, d=0.97-f*0.012;
        return rgbToHex((bgR*(1-t)+pr*t)*d,(bgG*(1-t)+pg*t)*d,(bgB*(1-t)+pb*t)*d);
    };
    const accentLum = getLum(accent);
    const onAccent = accentLum < 0.35 ? '#ffffff' : '#1b1c1a';
    return {
        '--color-primary':primary,'--color-primary-container':blendWhite(primary,0.55),
        '--color-on-primary':onPrimary,'--color-on-primary-container':lum<0.35?blendWhite(primary,0.15):'#1b1c1a',
        '--color-secondary':darkenHex(accent,0.55),'--color-secondary-container':accent,
        '--color-on-secondary':'#ffffff','--color-on-secondary-container':onAccent,
        '--color-secondary-fixed':blendWhite(accent,0.82),'--color-secondary-fixed-dim':accent,'--color-on-secondary-fixed':onAccent,
        '--color-background':background,'--color-surface':background,'--color-surface-bright':background,
        '--color-surface-dim':surf(6),
        '--color-surface-container-lowest':'#ffffff','--color-surface-container-low':surf(1),
        '--color-surface-container':surf(2),'--color-surface-container-high':surf(3),
        '--color-surface-container-highest':surf(4),'--color-surface-variant':surf(5),
        '--color-on-surface':'#1b1c1a','--color-on-surface-variant':'#3f4946',
        '--color-outline':'#707976','--color-outline-variant':'#bfc9c5',
        '--color-inverse-surface':'#30312e','--color-inverse-on-surface':'#f2f0ed',
        '--shadow-premium':`0 20px 40px rgba(${pr},${pg},${pb},0.07)`,
        '--shadow-card':`0 12px 32px rgba(${pr},${pg},${pb},0.05)`,
        '--shadow-glow':`0 0 30px rgba(${pr},${pg},${pb},0.20)`,
        '--shadow-nav':`0 20px 40px rgba(${pr},${pg},${pb},0.07)`,
        '--shadow-nav-up':`0 -10px 30px rgba(${pr},${pg},${pb},0.09)`,
        '--glass-bg':`rgba(${bgR},${bgG},${bgB},0.80)`,
    };
};

const BLANK_DRAFT = { name:'', primary:'#0B7A5C', accent:'#E5C04A', background:'#FBF7EF' };

const loadCustomThemes = () => {
    try {
        const list = JSON.parse(localStorage.getItem('app-custom-themes') || '[]');
        if (Array.isArray(list)) return list;
    } catch {}
    // migrate old single custom theme
    try {
        const old = JSON.parse(localStorage.getItem('app-theme-custom'));
        if (old?.primary) {
            const migrated = [{ id:`custom_${Date.now()}`, name:'My Theme', ...old }];
            localStorage.setItem('app-custom-themes', JSON.stringify(migrated));
            localStorage.removeItem('app-theme-custom');
            return migrated;
        }
    } catch {}
    return [];
};

// ── component ────────────────────────────────────────────────────────────────
const ThemeSwitcher = ({ inHeader = false }) => {
    const [isOpen,       setIsOpen]       = useState(false);
    const [activeId,     setActiveId]     = useState(() => localStorage.getItem('app-theme') || 'emerald');
    const [customThemes, setCustomThemes] = useState(loadCustomThemes);
    const [draft,        setDraft]        = useState(BLANK_DRAFT);
    const [editingId,    setEditingId]    = useState(null); // id of custom theme being edited
    const panelRef = useRef(null);
    const fabRef   = useRef(null);
    const nameRef  = useRef(null);

    // apply saved theme on mount
    useEffect(() => {
        const saved = localStorage.getItem('app-theme') || 'emerald';
        const preset = PRESETS.find(p => p.id === saved);
        if (preset) { applyVars(preset.vars); return; }
        const custom = loadCustomThemes().find(c => c.id === saved);
        if (custom) applyVars(buildCustomVars(custom));
    }, []);

    // click-outside to close
    useEffect(() => {
        if (!isOpen) return;
        const h = (e) => {
            if (!panelRef.current?.contains(e.target) && !fabRef.current?.contains(e.target)) {
                setIsOpen(false);
                setEditingId(null);
            }
        };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, [isOpen]);

    const applyVars = (vars) => Object.entries(vars).forEach(([k,v]) => document.documentElement.style.setProperty(k,v));

    const emitThemeChange = (id) => {
        window.dispatchEvent(new CustomEvent('app-theme-change', { detail: { themeId: id } }));
    };

    const selectPreset = (p) => {
        setActiveId(p.id);
        applyVars(p.vars);
        localStorage.setItem('app-theme', p.id);
        setEditingId(null);
        emitThemeChange(p.id);
    };

    const selectCustomTheme = (ct) => {
        setActiveId(ct.id);
        applyVars(buildCustomVars(ct));
        localStorage.setItem('app-theme', ct.id);
        emitThemeChange(ct.id);
    };

    // live preview as user drags colour pickers
    const previewDraft = (updated) => {
        applyVars(buildCustomVars(updated));
    };

    const saveTheme = () => {
        const name = draft.name.trim() || 'My Theme';
        if (editingId) {
            // update existing
            const updated = customThemes.map(ct =>
                ct.id === editingId ? { ...ct, name, primary: draft.primary, accent: draft.accent, background: draft.background } : ct
            );
            setCustomThemes(updated);
            localStorage.setItem('app-custom-themes', JSON.stringify(updated));
            setActiveId(editingId);
            localStorage.setItem('app-theme', editingId);
            applyVars(buildCustomVars({ primary: draft.primary, accent: draft.accent, background: draft.background }));
            setEditingId(null);
            setDraft(BLANK_DRAFT);
        } else {
            // create new
            const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2,5)}`;
            const newTheme = { id, name, primary: draft.primary, accent: draft.accent, background: draft.background };
            const updated = [...customThemes, newTheme];
            setCustomThemes(updated);
            localStorage.setItem('app-custom-themes', JSON.stringify(updated));
            setActiveId(id);
            localStorage.setItem('app-theme', id);
            applyVars(buildCustomVars(newTheme));
            setDraft(BLANK_DRAFT);
        }
    };

    const deleteCustomTheme = (id) => {
        const updated = customThemes.filter(ct => ct.id !== id);
        setCustomThemes(updated);
        localStorage.setItem('app-custom-themes', JSON.stringify(updated));
        if (activeId === id) {
            selectPreset(PRESETS[0]);
        }
        if (editingId === id) {
            setEditingId(null);
            setDraft(BLANK_DRAFT);
        }
    };

    const startEdit = (ct) => {
        setEditingId(ct.id);
        setDraft({ name: ct.name, primary: ct.primary, accent: ct.accent, background: ct.background });
        setTimeout(() => nameRef.current?.focus(), 60);
    };

    const cancelEdit = () => {
        setEditingId(null);
        setDraft(BLANK_DRAFT);
        // re-apply whatever was active before
        const preset = PRESETS.find(p => p.id === activeId);
        if (preset) { applyVars(preset.vars); return; }
        const ct = customThemes.find(c => c.id === activeId);
        if (ct) applyVars(buildCustomVars(ct));
    };

    const updateDraftColor = (key, value) => {
        const updated = { ...draft, [key]: value };
        setDraft(updated);
        previewDraft(updated);
    };

    const COLOR_FIELDS = [
        ['primary',    'Primary colour'],
        ['accent',     'Accent / Gold'],
        ['background', 'Background'],
    ];

    return (
        <div className={`ts-root ${inHeader ? 'ts-root--header' : ''}`}>
            <style>{`
                .ts-root{position:fixed;bottom:44px;right:32px;z-index:300;}
                @media(max-width:768px){.ts-root{bottom:160px;right:20px;}}
                .ts-root--header{position:relative;bottom:auto;right:auto;z-index:320;display:flex;align-items:center;}

                .ts-fab{width:52px;height:52px;border-radius:50%;border:none;background:var(--color-primary);color:var(--color-on-primary);display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,0.20);transition:transform 160ms cubic-bezier(0.23,1,0.32,1),background-color 160ms ease;}
                .ts-fab--header{width:40px;height:40px;background:transparent;color:var(--color-primary);box-shadow:none;}
                .ts-fab--header .material-symbols-outlined{font-size:1.3rem;}
                @media (hover: hover) and (pointer: fine) {
                    .ts-fab:hover{transform:scale(1.06);}
                    .ts-fab--header:hover{transform:none;background:var(--color-surface-container-low);}
                }
                .ts-fab:active{transform:scale(0.92);}

                .ts-panel{position:absolute;bottom:calc(100% + 12px);right:0;width:288px;background:var(--color-surface-container-lowest);border-radius:1.5rem;box-shadow:0 24px 56px rgba(0,0,0,0.18);overflow:hidden;animation:ts-up .22s cubic-bezier(.23,1,.32,1);display:flex;flex-direction:column;max-height:80vh;transform-origin:bottom right;}
                .ts-root--header .ts-panel{bottom:auto;top:calc(100% + 10px);right:-4px;transform-origin:top right;max-height:calc(100vh - 80px);}
                .is-learning-mode .ts-root--header .ts-panel{top:calc(100% + 8px);right:0;}
                @media(max-width:480px){
                    .ts-root--header .ts-panel{position:fixed;top:calc(var(--header-height) - 4px);right:12px;left:auto;width:min(300px, calc(100vw - 24px));max-height:calc(100dvh - var(--header-height) - 20px);}
                    .is-learning-mode .ts-root--header .ts-panel{top:calc(52px + env(safe-area-inset-top, 0px));right:12px;max-height:calc(100dvh - 76px - env(safe-area-inset-top, 0px));}
                }
                @keyframes ts-up{from{opacity:0;transform:scale(0.96) translateY(-4px)}to{opacity:1;transform:scale(1) translateY(0)}}

                .ts-head{display:flex;align-items:center;gap:8px;padding:14px 18px;background:var(--color-primary);color:var(--color-on-primary);flex-shrink:0;}
                .ts-head-title{flex:1;font-family:var(--font-headline);font-weight:800;font-size:.9375rem;}
                .ts-close{background:transparent;border:none;color:rgba(255,255,255,.75);cursor:pointer;display:flex;align-items:center;border-radius:50%;padding:2px;}
                .ts-close:hover{background:rgba(255,255,255,.15);color:#fff;}
                .ts-close .material-symbols-outlined{font-size:1.1rem!important;}

                .ts-body{overflow-y:auto;flex:1;}
                .ts-body::-webkit-scrollbar{width:3px;}
                .ts-body::-webkit-scrollbar-thumb{background:var(--color-outline-variant);border-radius:10px;}

                .ts-section{padding:10px;display:flex;flex-direction:column;gap:3px;}

                .ts-row{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;border:1.5px solid transparent;background:transparent;cursor:pointer;transition:all .2s;text-align:left;width:100%;}
                .ts-row:hover{background:var(--color-surface-container-low);}
                .ts-row--on{background:var(--color-surface-container-low);border-color:var(--color-primary);}

                .ts-swatches{display:flex;gap:3px;flex-shrink:0;}
                .ts-swatch{width:15px;height:15px;border-radius:50%;border:1.5px solid rgba(0,0,0,.08);}
                .ts-pname{flex:1;font-family:var(--font-headline);font-weight:700;font-size:.8125rem;color:var(--color-on-surface);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
                .ts-check{color:var(--color-primary);font-size:1rem!important;flex-shrink:0;}

                .ts-icon-btn{background:transparent;border:none;cursor:pointer;display:flex;align-items:center;padding:4px;border-radius:6px;color:var(--color-on-surface-variant);transition:all .15s;flex-shrink:0;}
                .ts-icon-btn:hover{background:var(--color-surface-container-high);color:var(--color-on-surface);}
                .ts-icon-btn .material-symbols-outlined{font-size:.95rem!important;}
                .ts-icon-btn--del:hover{background:#fde8e8;color:#c0392b;}

                .ts-div{height:1px;background:var(--color-surface-container-high);margin:0 10px;}
                .ts-sec-hd{font-family:var(--font-headline);font-weight:800;font-size:.65rem;letter-spacing:.12em;text-transform:uppercase;color:var(--color-on-surface-variant);padding:10px 14px 4px;}

                .ts-editor{padding:10px 12px 14px;display:flex;flex-direction:column;gap:10px;}
                .ts-editor--editing{background:var(--color-surface-container-low);}

                .ts-name-row{display:flex;flex-direction:column;gap:4px;}
                .ts-name-label{font-size:.75rem;font-weight:700;color:var(--color-on-surface-variant);}
                .ts-name-input{border:1.5px solid var(--color-outline-variant);border-radius:8px;padding:7px 10px;font-family:var(--font-headline);font-weight:700;font-size:.8125rem;color:var(--color-on-surface);background:var(--color-surface-container-lowest);outline:none;transition:border-color .2s;}
                .ts-name-input:focus{border-color:var(--color-primary);}
                .ts-name-input::placeholder{font-weight:500;color:var(--color-outline);}

                .ts-crow{display:flex;align-items:center;justify-content:space-between;}
                .ts-clabel{font-size:.8rem;font-weight:600;color:var(--color-on-surface-variant);}
                .ts-cinput-wrap{display:flex;align-items:center;gap:7px;position:relative;}
                .ts-cpreview{width:22px;height:22px;border-radius:50%;border:1.5px solid rgba(0,0,0,.10);display:block;flex-shrink:0;}
                .ts-cinput-wrap input[type="color"]{position:absolute;left:0;top:0;width:22px;height:22px;opacity:0;cursor:pointer;z-index:1;}
                .ts-chex{font-size:.68rem;font-weight:700;color:var(--color-on-surface-variant);letter-spacing:.04em;min-width:54px;}

                .ts-editor-actions{display:flex;gap:8px;margin-top:2px;}
                .ts-save-btn{flex:1;padding:10px;background:var(--color-primary);color:var(--color-on-primary);border:none;border-radius:10px;font-family:var(--font-headline);font-weight:800;font-size:.875rem;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.12);transition:all .2s;}
                .ts-save-btn:hover{filter:brightness(1.08);}
                .ts-save-btn:active{transform:scale(0.97);}
                .ts-cancel-btn{padding:10px 14px;background:var(--color-surface-container-high);color:var(--color-on-surface-variant);border:none;border-radius:10px;font-family:var(--font-headline);font-weight:700;font-size:.875rem;cursor:pointer;transition:all .2s;}
                .ts-cancel-btn:hover{background:var(--color-surface-container-highest);}
            `}</style>

            <button
                ref={fabRef}
                type="button"
                className={`ts-fab ${inHeader ? 'ts-fab--header' : ''}`}
                onClick={() => setIsOpen(o => !o)}
                title="Change colour theme"
                aria-label="Open colour theme switcher"
                aria-expanded={isOpen}
            >
                <span className="material-symbols-outlined fill-icon">palette</span>
            </button>

            {isOpen && (
                <div ref={panelRef} className="ts-panel">
                    {/* Header */}
                    <div className="ts-head">
                        <span className="material-symbols-outlined fill-icon" style={{fontSize:'1rem'}}>palette</span>
                        <span className="ts-head-title">Colour Theme</span>
                        <button className="ts-close" onClick={() => { setIsOpen(false); setEditingId(null); }}>
                            <span className="material-symbols-outlined">close</span>
                        </button>
                    </div>

                    <div className="ts-body">

                        {/* Preset themes */}
                        <p className="ts-sec-hd">Built-in Themes</p>
                        <div className="ts-section">
                            {PRESETS.map(p => (
                                <button key={p.id} className={`ts-row ${activeId===p.id?'ts-row--on':''}`} onClick={() => selectPreset(p)}>
                                    <div className="ts-swatches">
                                        {p.swatches.map((c,i) => <div key={i} className="ts-swatch" style={{background:c}}/>)}
                                    </div>
                                    <span className="ts-pname">{p.name}</span>
                                    {activeId===p.id && <span className="material-symbols-outlined fill-icon ts-check">check_circle</span>}
                                </button>
                            ))}
                        </div>

                        {/* Saved custom themes */}
                        {customThemes.length > 0 && <>
                            <div className="ts-div"/>
                            <p className="ts-sec-hd">My Themes</p>
                            <div className="ts-section">
                                {customThemes.map(ct => (
                                    <div key={ct.id} className={`ts-row ${activeId===ct.id?'ts-row--on':''}`} style={{cursor:'default'}}>
                                        <button style={{display:'flex',alignItems:'center',gap:10,flex:1,background:'transparent',border:'none',cursor:'pointer',padding:0,minWidth:0}} onClick={() => selectCustomTheme(ct)}>
                                            <div className="ts-swatches">
                                                <div className="ts-swatch" style={{background:ct.primary}}/>
                                                <div className="ts-swatch" style={{background:ct.accent}}/>
                                                <div className="ts-swatch" style={{background:ct.background}}/>
                                            </div>
                                            <span className="ts-pname">{ct.name}</span>
                                        </button>
                                        {activeId===ct.id && <span className="material-symbols-outlined fill-icon ts-check">check_circle</span>}
                                        <button className="ts-icon-btn" title="Edit theme" onClick={() => startEdit(ct)}>
                                            <span className="material-symbols-outlined">edit</span>
                                        </button>
                                        <button className="ts-icon-btn ts-icon-btn--del" title="Delete theme" onClick={() => deleteCustomTheme(ct.id)}>
                                            <span className="material-symbols-outlined">delete</span>
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </>}

                        <div className="ts-div"/>

                        {/* Editor */}
                        <div className={`ts-editor ${editingId ? 'ts-editor--editing' : ''}`}>
                            <p className="ts-sec-hd" style={{padding:'0 2px 2px'}}>
                                {editingId ? 'Edit Theme' : 'Create New Theme'}
                            </p>

                            <div className="ts-name-row">
                                <label className="ts-name-label">Theme name</label>
                                <input
                                    ref={nameRef}
                                    className="ts-name-input"
                                    type="text"
                                    placeholder={editingId ? '' : 'e.g. Ocean Blue'}
                                    value={draft.name}
                                    onChange={e => setDraft(p => ({...p, name: e.target.value}))}
                                    maxLength={30}
                                />
                            </div>

                            {COLOR_FIELDS.map(([key, label]) => (
                                <label key={key} className="ts-crow">
                                    <span className="ts-clabel">{label}</span>
                                    <div className="ts-cinput-wrap">
                                        <span className="ts-cpreview" style={{background:draft[key]}}/>
                                        <input
                                            type="color"
                                            value={draft[key]}
                                            onChange={e => updateDraftColor(key, e.target.value)}
                                        />
                                        <span className="ts-chex">{draft[key].toUpperCase()}</span>
                                    </div>
                                </label>
                            ))}

                            <div className="ts-editor-actions">
                                <button className="ts-save-btn" onClick={saveTheme}>
                                    {editingId ? 'Update Theme' : 'Save Theme'}
                                </button>
                                {editingId && (
                                    <button className="ts-cancel-btn" onClick={cancelEdit}>Cancel</button>
                                )}
                            </div>
                        </div>

                    </div>
                </div>
            )}
        </div>
    );
};

export default ThemeSwitcher;

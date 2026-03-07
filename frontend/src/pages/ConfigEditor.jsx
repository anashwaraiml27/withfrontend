import { useState, useEffect } from 'react';
import { Settings, Save, RotateCcw, ChevronDown, ChevronRight, Key, Eye, EyeOff, Shield, Check, AlertTriangle } from 'lucide-react';
import { fetchConfig, updateConfig, fetchEnvVars, updateEnvVars } from '../api';

// Section metadata for better grouping and descriptions
const SECTION_META = {
    agent: { icon: '🤖', label: 'Agent Identity & Prompt', desc: 'Bot name, greeting, and LLM system prompt' },
    sip: { icon: '📞', label: 'SIP Trunk', desc: 'LiveKit SIP outbound trunk configuration' },
    stt: { icon: '🎤', label: 'Speech-to-Text (STT)', desc: 'Sarvam STT model, language, and settings' },
    llm: { icon: '🧠', label: 'LLM Provider', desc: 'Groq/OpenAI model and parameters' },
    tts: { icon: '🔊', label: 'Text-to-Speech (TTS)', desc: 'Sarvam TTS model, voice, and language' },
    vad: { icon: '📊', label: 'Voice Activity Detection', desc: 'Silero VAD thresholds for noise handling' },
    turn_detection: { icon: '🔄', label: 'Turn Detection', desc: 'Endpointing and interruption settings' },
    noise_filter: { icon: '🔇', label: 'Noise Filter', desc: 'Background noise rejection rules' },
    logging: { icon: '📝', label: 'Logging', desc: 'Call recording and log directory' },
    autotester: { icon: '🧪', label: 'Autotester', desc: 'Latency thresholds and quality metrics' },
};

// Env var metadata
const ENV_META = {
    LIVEKIT_URL: { label: 'LiveKit Server URL', placeholder: 'wss://your-project.livekit.cloud', type: 'url' },
    LIVEKIT_API_KEY: { label: 'LiveKit API Key', placeholder: 'API...', type: 'secret' },
    LIVEKIT_API_SECRET: { label: 'LiveKit API Secret', placeholder: 'Secret...', type: 'secret' },
    GROQ_API_KEY: { label: 'Groq API Key', placeholder: 'gsk_...', type: 'secret' },
    OPENAI_API_KEY: { label: 'OpenAI API Key', placeholder: 'sk-...', type: 'secret' },
    SARVAM_API_KEY: { label: 'Sarvam AI API Key', placeholder: 'sarvam_...', type: 'secret' },
    DATABASE_URL: { label: 'Database URL (PostgreSQL)', placeholder: 'postgresql://user:pass@host:5432/db', type: 'url' },
};

export default function ConfigEditor() {
    const [config, setConfig] = useState({});
    const [originalConfig, setOriginalConfig] = useState({});
    const [envVars, setEnvVars] = useState({});
    const [originalEnvVars, setOriginalEnvVars] = useState({});
    const [openSections, setOpenSections] = useState({});
    const [showSecrets, setShowSecrets] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [envSaving, setEnvSaving] = useState(false);
    const [toast, setToast] = useState(null);
    const [envOpen, setEnvOpen] = useState(true);

    useEffect(() => {
        loadAll();
    }, []);

    async function loadAll() {
        setLoading(true);
        try {
            const [cfgResult, envResult] = await Promise.all([
                fetchConfig(),
                fetchEnvVars(),
            ]);
            setConfig(cfgResult.config);
            setOriginalConfig(JSON.parse(JSON.stringify(cfgResult.config)));
            setEnvVars(envResult.env || {});
            setOriginalEnvVars(JSON.parse(JSON.stringify(envResult.env || {})));
            // Open the first section by default
            if (cfgResult.config) {
                const firstKey = Object.keys(cfgResult.config)[0];
                setOpenSections({ [firstKey]: true });
            }
        } catch (err) {
            showToast('Failed to load configuration', 'error');
        } finally {
            setLoading(false);
        }
    }

    function showToast(message, type = 'success') {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    }

    function toggleSection(key) {
        setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));
    }

    function updateField(section, key, value) {
        setConfig(prev => ({
            ...prev,
            [section]: { ...prev[section], [key]: value },
        }));
    }

    function updateEnvField(key, value) {
        setEnvVars(prev => ({ ...prev, [key]: value }));
    }

    function toggleSecret(key) {
        setShowSecrets(prev => ({ ...prev, [key]: !prev[key] }));
    }

    async function handleSaveConfig() {
        setSaving(true);
        try {
            await updateConfig(config);
            setOriginalConfig(JSON.parse(JSON.stringify(config)));
            showToast('Configuration saved — restart bot for changes to take effect');
        } catch (err) {
            showToast('Failed to save configuration', 'error');
        } finally {
            setSaving(false);
        }
    }

    async function handleSaveEnv() {
        setEnvSaving(true);
        try {
            await updateEnvVars(envVars);
            setOriginalEnvVars(JSON.parse(JSON.stringify(envVars)));
            showToast('API keys updated in .env — restart bot for changes to take effect');
        } catch (err) {
            showToast('Failed to save API keys', 'error');
        } finally {
            setEnvSaving(false);
        }
    }

    function handleReset() {
        setConfig(JSON.parse(JSON.stringify(originalConfig)));
        setEnvVars(JSON.parse(JSON.stringify(originalEnvVars)));
        showToast('Reset to last saved values');
    }

    const configChanged = JSON.stringify(config) !== JSON.stringify(originalConfig);
    const envChanged = JSON.stringify(envVars) !== JSON.stringify(originalEnvVars);

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner" />
                <span>Loading configuration...</span>
            </div>
        );
    }

    return (
        <div className="animate-in">
            <div className="page-header">
                <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Settings size={24} /> Configuration
                </h1>
                <p>Edit bot configuration, questionnaire, and model settings directly from the UI</p>
                <div className="page-header-actions" style={{ gap: '8px' }}>
                    <button
                        className="btn btn-primary"
                        onClick={handleSaveConfig}
                        disabled={saving || !configChanged}
                        style={{ opacity: configChanged ? 1 : 0.5 }}
                    >
                        <Save size={16} /> {saving ? 'Saving...' : 'Save Config'}
                    </button>
                    <button
                        className="btn btn-primary"
                        onClick={handleSaveEnv}
                        disabled={envSaving || !envChanged}
                        style={{ opacity: envChanged ? 1 : 0.5, background: 'var(--accent-emerald)' }}
                    >
                        <Key size={16} /> {envSaving ? 'Saving...' : 'Save API Keys'}
                    </button>
                    <button className="btn" onClick={handleReset}>
                        <RotateCcw size={16} /> Reset
                    </button>
                </div>
            </div>

            {/* Toast */}
            {toast && (
                <div style={{
                    position: 'fixed', top: '20px', right: '20px', zIndex: 1000,
                    padding: '12px 20px', borderRadius: '10px',
                    background: toast.type === 'error' ? 'var(--accent-red)' : 'var(--accent-emerald)',
                    color: 'white', fontWeight: 600, fontSize: '13px',
                    display: 'flex', alignItems: 'center', gap: '8px',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
                    animation: 'fadeIn 0.3s ease-out',
                }}>
                    {toast.type === 'error' ? <AlertTriangle size={16} /> : <Check size={16} />}
                    {toast.message}
                </div>
            )}

            {/* ===== API KEYS & SERVICES SECTION ===== */}
            <div className="card" style={{ marginBottom: '16px', overflow: 'hidden' }}>
                <div
                    onClick={() => setEnvOpen(!envOpen)}
                    style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '16px 20px', cursor: 'pointer',
                        background: envChanged ? 'rgba(16, 185, 129, 0.05)' : 'transparent',
                        borderLeft: '3px solid var(--accent-emerald)',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <Shield size={20} style={{ color: 'var(--accent-emerald-light)' }} />
                        <div>
                            <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary)' }}>
                                🔐 API Keys & Services
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                LiveKit, Groq, OpenAI, Sarvam credentials — stored in .env
                            </div>
                        </div>
                        {envChanged && (
                            <span className="badge badge-warning" style={{ fontSize: '10px' }}>Modified</span>
                        )}
                    </div>
                    {envOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                </div>

                {envOpen && (
                    <div style={{ padding: '0 20px 20px' }}>
                        <div style={{
                            background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.2)',
                            borderRadius: '8px', padding: '10px 14px', marginBottom: '16px', marginTop: '8px',
                            fontSize: '12px', color: 'var(--accent-amber)', display: 'flex', alignItems: 'center', gap: '8px',
                        }}>
                            <AlertTriangle size={14} />
                            API keys are saved to .env file. Restart the bot after changing these values.
                        </div>

                        {Object.keys(ENV_META).map((key) => {
                            const meta = ENV_META[key];
                            const val = envVars[key] || '';
                            const isSecret = meta.type === 'secret';
                            const isVisible = showSecrets[key];
                            const changed = val !== (originalEnvVars[key] || '');

                            return (
                                <div key={key} style={{
                                    display: 'grid', gridTemplateColumns: '200px 1fr', gap: '16px',
                                    alignItems: 'center', padding: '10px 0',
                                    borderBottom: '1px solid rgba(255,255,255,0.04)',
                                }}>
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>
                                            {meta.label}
                                        </div>
                                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                            {key}
                                        </div>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <input
                                            type={isSecret && !isVisible ? 'password' : 'text'}
                                            value={val}
                                            onChange={(e) => updateEnvField(key, e.target.value)}
                                            placeholder={meta.placeholder}
                                            style={{
                                                flex: 1, fontFamily: 'monospace', fontSize: '13px',
                                                borderColor: changed ? 'var(--accent-amber)' : undefined,
                                            }}
                                        />
                                        {isSecret && (
                                            <button
                                                onClick={() => toggleSecret(key)}
                                                style={{
                                                    background: 'none', border: 'none', cursor: 'pointer',
                                                    color: 'var(--text-muted)', padding: '4px',
                                                }}
                                                title={isVisible ? 'Hide' : 'Show'}
                                            >
                                                {isVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                                            </button>
                                        )}
                                        {changed && (
                                            <span style={{ fontSize: '10px', color: 'var(--accent-amber)', whiteSpace: 'nowrap' }}>
                                                modified
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* ===== CONFIG SECTIONS ===== */}
            {Object.keys(config).map((sectionKey) => {
                const section = config[sectionKey];
                if (typeof section !== 'object' || section === null || Array.isArray(section)) return null;

                const meta = SECTION_META[sectionKey] || { icon: '⚙️', label: sectionKey, desc: '' };
                const isOpen = openSections[sectionKey];
                const sectionChanged = JSON.stringify(section) !== JSON.stringify(originalConfig[sectionKey] || {});

                return (
                    <div key={sectionKey} className="card" style={{ marginBottom: '12px', overflow: 'hidden' }}>
                        <div
                            onClick={() => toggleSection(sectionKey)}
                            style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                padding: '14px 20px', cursor: 'pointer',
                                background: sectionChanged ? 'rgba(99, 102, 241, 0.05)' : 'transparent',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <span style={{ fontSize: '18px' }}>{meta.icon}</span>
                                <div>
                                    <span style={{ fontWeight: 600, fontSize: '14px' }}>{meta.label}</span>
                                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginLeft: '10px' }}>{meta.desc}</span>
                                </div>
                                {sectionChanged && (
                                    <span className="badge badge-warning" style={{ fontSize: '10px' }}>Modified</span>
                                )}
                            </div>
                            {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                        </div>

                        {isOpen && (
                            <div style={{ padding: '0 20px 16px' }}>
                                {Object.entries(section).map(([key, value]) => {
                                    const isLongText = typeof value === 'string' && (value.length > 100 || value.includes('\n') || key === 'prompt');
                                    const isBool = typeof value === 'boolean';
                                    const isNumber = typeof value === 'number';
                                    const isArray = Array.isArray(value);

                                    return (
                                        <div key={key} style={{
                                            display: 'grid', gridTemplateColumns: isLongText ? '1fr' : '180px 1fr',
                                            gap: isLongText ? '8px' : '16px',
                                            alignItems: isLongText ? 'start' : 'center',
                                            padding: '10px 0',
                                            borderBottom: '1px solid rgba(255,255,255,0.04)',
                                        }}>
                                            <div>
                                                <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>{key}</span>
                                                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                                    {typeof value === 'string' ? 'string' : typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : Array.isArray(value) ? 'array' : typeof value}
                                                </div>
                                            </div>

                                            {isBool ? (
                                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={value}
                                                        onChange={(e) => updateField(sectionKey, key, e.target.checked)}
                                                        style={{ width: '18px', height: '18px', accentColor: 'var(--accent-indigo)' }}
                                                    />
                                                    <span style={{ fontSize: '13px', color: value ? 'var(--accent-emerald-light)' : 'var(--text-muted)' }}>
                                                        {value ? 'Enabled' : 'Disabled'}
                                                    </span>
                                                </label>
                                            ) : isNumber ? (
                                                <input
                                                    type="number"
                                                    value={value}
                                                    onChange={(e) => updateField(sectionKey, key, parseFloat(e.target.value) || 0)}
                                                    step={value < 1 ? 0.01 : value < 100 ? 1 : 10}
                                                    style={{ maxWidth: '200px' }}
                                                />
                                            ) : isArray ? (
                                                <textarea
                                                    value={value.join('\n')}
                                                    onChange={(e) => updateField(sectionKey, key, e.target.value.split('\n').filter(Boolean))}
                                                    rows={Math.min(value.length + 1, 5)}
                                                    style={{ fontFamily: 'monospace', fontSize: '12px' }}
                                                />
                                            ) : isLongText ? (
                                                <textarea
                                                    value={value}
                                                    onChange={(e) => updateField(sectionKey, key, e.target.value)}
                                                    rows={Math.min(Math.max(value.split('\n').length, 4), 20)}
                                                    style={{ fontFamily: 'monospace', fontSize: '12px', resize: 'vertical' }}
                                                />
                                            ) : (
                                                <input
                                                    type="text"
                                                    value={value || ''}
                                                    onChange={(e) => updateField(sectionKey, key, e.target.value)}
                                                />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

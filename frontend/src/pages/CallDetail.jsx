import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft, Phone, Clock, Zap, MessageSquare, Star, Save, Tag
} from 'lucide-react';
import { fetchCallDetail, saveRemarks, formatDuration, formatTime, formatTimeShort } from '../api';

export default function CallDetail() {
    const { filename } = useParams();
    const navigate = useNavigate();
    const [call, setCall] = useState(null);
    const [loading, setLoading] = useState(true);
    const [remarkText, setRemarkText] = useState('');
    const [remarkRating, setRemarkRating] = useState(0);
    const [remarkTags, setRemarkTags] = useState([]);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState('');

    useEffect(() => {
        loadCall();
    }, [filename]);

    async function loadCall() {
        setLoading(true);
        try {
            const data = await fetchCallDetail(filename);
            setCall(data);
            if (data.remarks) {
                setRemarkText(data.remarks.remarks || '');
                setRemarkRating(data.remarks.rating || 0);
                setRemarkTags(data.remarks.tags || []);
            }
        } catch (err) {
            console.error('Failed to load call:', err);
        } finally {
            setLoading(false);
        }
    }

    async function handleSaveRemarks() {
        setSaving(true);
        try {
            await saveRemarks(filename, {
                rating: remarkRating,
                remarks: remarkText,
                tags: remarkTags,
            });
            setToast('Remarks saved successfully!');
            setTimeout(() => setToast(''), 3000);
        } catch (err) {
            setToast('Failed to save remarks');
            setTimeout(() => setToast(''), 3000);
        } finally {
            setSaving(false);
        }
    }

    const availableTags = ['Good Quality', 'Poor Audio', 'Needs Review', 'Background Noise', 'Completed', 'Dropped', 'Angry Customer', 'Rating Collected'];

    function toggleTag(tag) {
        setRemarkTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
        );
    }

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner" />
            </div>
        );
    }

    if (!call) {
        return (
            <div className="empty-state">
                <Phone />
                <h3>Call not found</h3>
                <button className="btn btn-secondary" onClick={() => navigate('/calls')}>Go back</button>
            </div>
        );
    }

    return (
        <div className="animate-in">
            <div className="page-header">
                <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate('/calls')}
                    style={{ marginBottom: '12px' }}
                >
                    <ArrowLeft size={14} /> Back to History
                </button>
                <h1>{call.phone_number}</h1>
                <p>{filename}</p>
            </div>

            {/* Call Metadata */}
            <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
                <MetaCard icon={Clock} label="Duration" value={formatDuration(call.duration_seconds)} />
                <MetaCard icon={MessageSquare} label="Messages" value={call.message_count} />
                <MetaCard icon={Zap} label="Avg Latency" value={`${call.avg_response_latency_ms || 0}ms`} />
                <MetaCard icon={Phone} label="Room" value={call.room_name?.slice(0, 18) || '—'} />
                <MetaCard icon={Clock} label="Start" value={formatTime(call.start_time)} />
            </div>

            <div className="two-col">
                {/* Transcript */}
                <div className="card" style={{ overflow: 'hidden' }}>
                    <div className="card-header">
                        <span className="card-title">Transcript</span>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {call.transcript?.length || 0} entries
                        </span>
                    </div>
                    <div className="transcript-container" style={{ maxHeight: '600px', overflowY: 'auto' }}>
                        {call.transcript?.map((entry, i) => {
                            const role = entry.role === 'user' ? 'user' : 'agent';
                            return (
                                <div key={i} className={`transcript-entry ${role}`}>
                                    <span className="transcript-role">{role === 'agent' ? '🤖 Bot' : '👤 User'}</span>
                                    <span className="transcript-text">{entry.text}</span>
                                    <span className="transcript-time">{formatTimeShort(entry.timestamp)}</span>
                                </div>
                            );
                        })}
                        {(!call.transcript || call.transcript.length === 0) && (
                            <div className="empty-state">
                                <MessageSquare />
                                <h3>No transcript data</h3>
                            </div>
                        )}
                    </div>
                </div>

                {/* Remarks & Feedback */}
                <div>
                    <div className="card" style={{ marginBottom: '16px' }}>
                        <div className="card-header">
                            <span className="card-title">Admin Remarks</span>
                            {call.remarks && <span className="badge badge-info">Previously saved</span>}
                        </div>

                        {/* Star Rating */}
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{
                                display: 'block', fontSize: '12px', fontWeight: 600,
                                color: 'var(--text-secondary)', marginBottom: '8px',
                                textTransform: 'uppercase', letterSpacing: '0.5px'
                            }}>
                                Call Quality Rating
                            </label>
                            <div style={{ display: 'flex', gap: '4px' }}>
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                        key={star}
                                        onClick={() => setRemarkRating(star)}
                                        style={{
                                            background: 'none', border: 'none', cursor: 'pointer',
                                            padding: '4px', transition: 'transform 0.15s',
                                        }}
                                        onMouseEnter={(e) => e.target.style.transform = 'scale(1.2)'}
                                        onMouseLeave={(e) => e.target.style.transform = 'scale(1)'}
                                    >
                                        <Star
                                            size={24}
                                            fill={star <= remarkRating ? '#f59e0b' : 'none'}
                                            color={star <= remarkRating ? '#f59e0b' : 'var(--text-muted)'}
                                        />
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Tags */}
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{
                                display: 'block', fontSize: '12px', fontWeight: 600,
                                color: 'var(--text-secondary)', marginBottom: '8px',
                                textTransform: 'uppercase', letterSpacing: '0.5px'
                            }}>
                                <Tag size={12} style={{ marginRight: '4px' }} /> Tags
                            </label>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {availableTags.map((tag) => (
                                    <button
                                        key={tag}
                                        onClick={() => toggleTag(tag)}
                                        className={`badge ${remarkTags.includes(tag) ? 'badge-info' : ''}`}
                                        style={{
                                            cursor: 'pointer',
                                            background: remarkTags.includes(tag) ? undefined : 'var(--bg-glass)',
                                            color: remarkTags.includes(tag) ? undefined : 'var(--text-muted)',
                                            border: 'none',
                                            fontFamily: 'inherit',
                                        }}
                                    >
                                        {tag}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Remarks Text */}
                        <div className="input-group">
                            <label>Remarks & Feedback</label>
                            <textarea
                                value={remarkText}
                                onChange={(e) => setRemarkText(e.target.value)}
                                placeholder="Add your observations, notes, or feedback about this call..."
                                rows={5}
                            />
                        </div>

                        <button
                            className="btn btn-primary"
                            onClick={handleSaveRemarks}
                            disabled={saving}
                        >
                            <Save size={14} />
                            {saving ? 'Saving...' : 'Save Remarks'}
                        </button>
                    </div>

                    {/* Latency Breakdown */}
                    {call.latencies_ms && call.latencies_ms.length > 0 && (
                        <div className="card">
                            <div className="card-header">
                                <span className="card-title">Latency Breakdown</span>
                            </div>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                {call.latencies_ms.map((lat, i) => (
                                    <span
                                        key={i}
                                        className={`badge ${lat > 1200 ? 'badge-danger' : lat > 800 ? 'badge-warning' : 'badge-success'}`}
                                    >
                                        Turn {i + 1}: {lat}ms
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {toast && <div className="toast">✅ {toast}</div>}
        </div>
    );
}

function MetaCard({ icon: Icon, label, value }) {
    return (
        <div className="card" style={{ padding: '14px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Icon size={16} style={{ color: 'var(--accent-indigo-light)' }} />
                <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        {label}
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginTop: '2px' }}>
                        {value}
                    </div>
                </div>
            </div>
        </div>
    );
}

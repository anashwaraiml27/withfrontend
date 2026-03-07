import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FlaskConical, Phone, Play, Loader, MessageSquare, Save, Star, Tag, CheckCircle, XCircle
} from 'lucide-react';
import { triggerTestCall, createLiveWebSocket, saveRemarks, formatTimeShort } from '../api';

export default function TestCall() {
    const navigate = useNavigate();
    const [phone, setPhone] = useState('');
    const [callState, setCallState] = useState('idle'); // idle | dialing | active | ended
    const [callInfo, setCallInfo] = useState(null);
    const [liveTranscript, setLiveTranscript] = useState([]);
    const [error, setError] = useState('');
    const [remarkText, setRemarkText] = useState('');
    const [remarkRating, setRemarkRating] = useState(0);
    const [remarkTags, setRemarkTags] = useState([]);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState('');
    const wsRef = useRef(null);
    const transcriptEndRef = useRef(null);

    useEffect(() => {
        transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [liveTranscript]);

    useEffect(() => {
        return () => {
            if (wsRef.current) wsRef.current.close();
        };
    }, []);

    async function handleStartCall() {
        if (!phone.trim()) {
            setError('Please enter a phone number');
            return;
        }
        setError('');
        setCallState('dialing');
        setLiveTranscript([]);

        try {
            const result = await triggerTestCall(phone);
            setCallInfo(result);
            setCallState('active');

            // Connect WebSocket
            const ws = createLiveWebSocket(result.room_name, (data) => {
                if (data.type === 'transcript_update' && data.entry) {
                    setLiveTranscript((prev) => [...prev, data.entry]);
                }
            });
            wsRef.current = ws;

        } catch (err) {
            setError(err.message || 'Failed to initiate call');
            setCallState('idle');
        }
    }

    function handleEndCall() {
        if (wsRef.current) wsRef.current.close();
        setCallState('ended');
    }

    async function handleSaveRemarks() {
        if (!callInfo) return;
        setSaving(true);
        try {
            // Construct a filename-like identifier
            const callId = `test-call-${callInfo.room_name}`;
            await saveRemarks(callId, {
                rating: remarkRating,
                remarks: remarkText,
                tags: remarkTags,
            });
            setToast('Remarks saved!');
            setTimeout(() => setToast(''), 3000);
        } catch (err) {
            setToast('Failed to save remarks');
            setTimeout(() => setToast(''), 3000);
        } finally {
            setSaving(false);
        }
    }

    function resetCall() {
        setCallState('idle');
        setCallInfo(null);
        setLiveTranscript([]);
        setRemarkText('');
        setRemarkRating(0);
        setRemarkTags([]);
        setError('');
        setPhone('');
    }

    const availableTags = ['Good Quality', 'Poor Audio', 'Background Noise', 'Natural Flow', 'Robotic', 'Rating Collected', 'Needs Improvement', 'Call Dropped'];

    return (
        <div className="animate-in">
            <div className="page-header">
                <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <FlaskConical size={24} /> Test Call
                </h1>
                <p>Initiate a test call, monitor in real-time, and provide feedback</p>
            </div>

            {/* Call Controls */}
            {callState === 'idle' && (
                <div className="card" style={{ maxWidth: '520px', marginBottom: '24px' }}>
                    <div className="card-header">
                        <span className="card-title">Start Test Call</span>
                    </div>
                    <div className="input-group">
                        <label>Phone Number</label>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <input
                                type="tel"
                                placeholder="+91XXXXXXXXXX"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleStartCall()}
                                style={{ flex: 1 }}
                            />
                            <button className="btn btn-success btn-lg" onClick={handleStartCall}>
                                <Play size={16} /> Call
                            </button>
                        </div>
                    </div>
                    {error && (
                        <div style={{
                            color: 'var(--accent-rose)', fontSize: '12px', marginTop: '8px',
                            display: 'flex', alignItems: 'center', gap: '4px'
                        }}>
                            <XCircle size={14} /> {error}
                        </div>
                    )}
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '12px' }}>
                        The call will be dispatched via LiveKit SIP using the configured agent. You can monitor the live transcript below.
                    </div>
                </div>
            )}

            {callState === 'dialing' && (
                <div className="card" style={{ maxWidth: '520px', marginBottom: '24px', textAlign: 'center', padding: '40px' }}>
                    <Loader size={32} style={{ color: 'var(--accent-indigo)', animation: 'spin 1s linear infinite', marginBottom: '12px' }} />
                    <h3 style={{ fontSize: '16px', fontWeight: 600 }}>Dialing {phone}...</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '4px' }}>
                        Setting up the call via LiveKit SIP trunk
                    </p>
                </div>
            )}

            {(callState === 'active' || callState === 'ended') && (
                <>
                    {/* Call Status Bar */}
                    <div className="card" style={{ marginBottom: '16px', padding: '14px 20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <Phone size={18} style={{ color: callState === 'active' ? 'var(--accent-emerald)' : 'var(--text-muted)' }} />
                                <div>
                                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{callInfo?.phone_number}</div>
                                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Room: {callInfo?.room_name}</div>
                                </div>
                                {callState === 'active' && (
                                    <span className="live-indicator"><span className="live-dot" /> LIVE</span>
                                )}
                                {callState === 'ended' && (
                                    <span className="badge badge-warning">Call Ended</span>
                                )}
                            </div>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                {callState === 'active' && (
                                    <button className="btn btn-danger" onClick={handleEndCall}>
                                        <Phone size={14} /> End Monitoring
                                    </button>
                                )}
                                {callState === 'ended' && (
                                    <button className="btn btn-secondary" onClick={resetCall}>
                                        New Test Call
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="two-col">
                        {/* Live Transcript */}
                        <div className="card" style={{ overflow: 'hidden' }}>
                            <div className="card-header">
                                <span className="card-title">
                                    <MessageSquare size={14} style={{ marginRight: '6px' }} />
                                    Live Transcript
                                </span>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                                    {liveTranscript.length} messages
                                </span>
                            </div>
                            <div className="transcript-container" style={{ maxHeight: '450px', overflowY: 'auto', minHeight: '250px' }}>
                                {liveTranscript.length === 0 ? (
                                    <div className="empty-state">
                                        {callState === 'active' ? (
                                            <>
                                                <div className="loading-spinner" />
                                                <h3>Waiting for conversation...</h3>
                                                <p>Transcript will appear as the call progresses</p>
                                            </>
                                        ) : (
                                            <>
                                                <MessageSquare />
                                                <h3>No transcript captured</h3>
                                            </>
                                        )}
                                    </div>
                                ) : (
                                    <>
                                        {liveTranscript.map((entry, i) => {
                                            const role = entry.role === 'user' ? 'user' : 'agent';
                                            return (
                                                <div key={i} className={`transcript-entry ${role}`}>
                                                    <span className="transcript-role">{role === 'agent' ? '🤖 Bot' : '👤 User'}</span>
                                                    <span className="transcript-text">{entry.text}</span>
                                                    <span className="transcript-time">{formatTimeShort(entry.timestamp)}</span>
                                                </div>
                                            );
                                        })}
                                        <div ref={transcriptEndRef} />
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Remarks & Feedback */}
                        {callState === 'ended' && (
                            <div className="card">
                                <div className="card-header">
                                    <span className="card-title">Test Feedback</span>
                                </div>

                                {/* Star Rating */}
                                <div style={{ marginBottom: '16px' }}>
                                    <label style={{
                                        display: 'block', fontSize: '12px', fontWeight: 600,
                                        color: 'var(--text-secondary)', marginBottom: '8px',
                                        textTransform: 'uppercase', letterSpacing: '0.5px'
                                    }}>
                                        Quality Rating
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
                                                onClick={() => setRemarkTags((prev) =>
                                                    prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                                                )}
                                                className={`badge ${remarkTags.includes(tag) ? 'badge-info' : ''}`}
                                                style={{
                                                    cursor: 'pointer',
                                                    background: remarkTags.includes(tag) ? undefined : 'var(--bg-glass)',
                                                    color: remarkTags.includes(tag) ? undefined : 'var(--text-muted)',
                                                    border: 'none', fontFamily: 'inherit',
                                                }}
                                            >
                                                {tag}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Remarks */}
                                <div className="input-group">
                                    <label>Observations & Notes</label>
                                    <textarea
                                        value={remarkText}
                                        onChange={(e) => setRemarkText(e.target.value)}
                                        placeholder="Describe your observations about this test call..."
                                        rows={4}
                                    />
                                </div>

                                <button className="btn btn-primary" onClick={handleSaveRemarks} disabled={saving}>
                                    <Save size={14} />
                                    {saving ? 'Saving...' : 'Save Feedback'}
                                </button>
                            </div>
                        )}
                    </div>
                </>
            )}

            {toast && <div className="toast"><CheckCircle size={14} /> {toast}</div>}
        </div>
    );
}

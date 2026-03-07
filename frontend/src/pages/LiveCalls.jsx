import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Radio, Phone, Users, RefreshCw } from 'lucide-react';
import { fetchActiveCalls, createLiveWebSocket, formatTimeShort } from '../api';

export default function LiveCalls() {
    const [searchParams] = useSearchParams();
    const selectedRoom = searchParams.get('room');
    const [activeCalls, setActiveCalls] = useState([]);
    const [selectedCall, setSelectedCall] = useState(selectedRoom || null);
    const [liveTranscript, setLiveTranscript] = useState([]);
    const [loading, setLoading] = useState(true);
    const wsRef = useRef(null);
    const transcriptEndRef = useRef(null);

    useEffect(() => {
        loadActiveCalls();
        const interval = setInterval(loadActiveCalls, 5000);
        return () => {
            clearInterval(interval);
            if (wsRef.current) wsRef.current.close();
        };
    }, []);

    useEffect(() => {
        if (selectedCall) {
            connectToRoom(selectedCall);
        }
        return () => {
            if (wsRef.current) wsRef.current.close();
        };
    }, [selectedCall]);

    useEffect(() => {
        transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [liveTranscript]);

    async function loadActiveCalls() {
        try {
            const data = await fetchActiveCalls();
            setActiveCalls(data.active_calls || []);
        } catch (err) {
            console.error('Failed to load active calls:', err);
        } finally {
            setLoading(false);
        }
    }

    function connectToRoom(roomName) {
        if (wsRef.current) wsRef.current.close();
        setLiveTranscript([]);

        const ws = createLiveWebSocket(roomName, (data) => {
            if (data.type === 'transcript_update' && data.entry) {
                setLiveTranscript((prev) => [...prev, data.entry]);
            }
        });
        wsRef.current = ws;
    }

    return (
        <div className="animate-in">
            <div className="page-header">
                <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    Live Calls
                    {activeCalls.length > 0 && (
                        <span className="live-indicator"><span className="live-dot" /> {activeCalls.length} ACTIVE</span>
                    )}
                </h1>
                <p>Monitor ongoing calls in real-time with live voice activity and transcripts</p>
            </div>

            <div className="two-col">
                {/* Active Rooms List */}
                <div>
                    <div className="card-header" style={{ marginBottom: '12px' }}>
                        <span className="card-title">Active Rooms</span>
                        <button className="btn btn-secondary btn-sm" onClick={loadActiveCalls}>
                            <RefreshCw size={12} /> Refresh
                        </button>
                    </div>

                    {loading ? (
                        <div className="loading-container">
                            <div className="loading-spinner" />
                        </div>
                    ) : activeCalls.length === 0 ? (
                        <div className="card">
                            <div className="empty-state">
                                <Radio />
                                <h3>No active calls</h3>
                                <p>When calls are in progress, they'll appear here for live monitoring.</p>
                                <button className="btn btn-secondary btn-sm" style={{ marginTop: '12px' }} onClick={loadActiveCalls}>
                                    <RefreshCw size={12} /> Check Again
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {activeCalls.map((call) => (
                                <div
                                    key={call.room_name}
                                    className="card"
                                    style={{
                                        cursor: 'pointer',
                                        borderColor: selectedCall === call.room_name ? 'var(--accent-indigo)' : undefined,
                                        boxShadow: selectedCall === call.room_name ? 'var(--shadow-glow-indigo)' : undefined,
                                    }}
                                    onClick={() => setSelectedCall(call.room_name)}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                                                {call.room_name}
                                            </div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <Users size={12} /> {call.num_participants} participants
                                            </div>
                                            {call.participants?.map((p) => (
                                                <div key={p.identity} style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px', paddingLeft: '20px' }}>
                                                    • {p.identity} ({p.state})
                                                </div>
                                            ))}
                                        </div>
                                        <span className="badge badge-success">
                                            <span className="live-dot" /> Active
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Live Transcript */}
                <div className="card" style={{ overflow: 'hidden' }}>
                    <div className="card-header">
                        <span className="card-title">
                            {selectedCall ? `Live Transcript — ${selectedCall}` : 'Select a call to monitor'}
                        </span>
                        {selectedCall && <span className="live-indicator"><span className="live-dot" /> STREAMING</span>}
                    </div>

                    <div className="transcript-container" style={{ maxHeight: '500px', overflowY: 'auto', minHeight: '300px' }}>
                        {!selectedCall ? (
                            <div className="empty-state">
                                <Radio />
                                <h3>Select an active call</h3>
                                <p>Click on a room to view the live transcript</p>
                            </div>
                        ) : liveTranscript.length === 0 ? (
                            <div className="empty-state">
                                <div className="loading-spinner" />
                                <h3>Waiting for transcript data...</h3>
                                <p>Live updates will appear as the conversation progresses</p>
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
            </div>
        </div>
    );
}

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Filter, Download, Phone, Clock, MessageSquare, Mic, Brain, Volume2 } from 'lucide-react';
import { fetchCalls, formatDuration, formatTime } from '../api';

export default function CallHistory() {
    const [calls, setCalls] = useState([]);
    const [total, setTotal] = useState(0);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [sortBy, setSortBy] = useState('start_time');
    const [sortOrder, setSortOrder] = useState('desc');
    const navigate = useNavigate();

    useEffect(() => {
        loadCalls();
    }, [search, sortBy, sortOrder]);

    async function loadCalls() {
        setLoading(true);
        try {
            const data = await fetchCalls(search, sortBy, sortOrder);
            setCalls(data.calls);
            setTotal(data.total);
        } catch (err) {
            console.error('Failed to load calls:', err);
        } finally {
            setLoading(false);
        }
    }

    function toggleSort(field) {
        if (sortBy === field) {
            setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
        } else {
            setSortBy(field);
            setSortOrder('desc');
        }
    }

    return (
        <div className="animate-in">
            <div className="page-header">
                <h1>Call History</h1>
                <p>Browse and analyze all recorded calls</p>
                <div className="page-header-actions">
                    <div style={{ position: 'relative', flex: 1, maxWidth: '360px' }}>
                        <Search size={16} style={{
                            position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)',
                            color: 'var(--text-muted)',
                        }} />
                        <input
                            type="search"
                            placeholder="Search by phone number or room..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            style={{ paddingLeft: '36px' }}
                        />
                    </div>
                    <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
                        {total} calls found
                    </span>
                </div>
            </div>

            <div className="table-container">
                {loading ? (
                    <div className="loading-container">
                        <div className="loading-spinner" />
                    </div>
                ) : calls.length === 0 ? (
                    <div className="empty-state" style={{ padding: '60px' }}>
                        <Phone />
                        <h3>No calls found</h3>
                        <p>{search ? 'Try a different search term' : 'Calls will appear here as they are recorded'}</p>
                    </div>
                ) : (
                    <table>
                        <thead>
                            <tr>
                                <th onClick={() => toggleSort('phone_number')} style={{ cursor: 'pointer' }}>
                                    Phone {sortBy === 'phone_number' && (sortOrder === 'desc' ? '↓' : '↑')}
                                </th>
                                <th onClick={() => toggleSort('start_time')} style={{ cursor: 'pointer' }}>
                                    Date {sortBy === 'start_time' && (sortOrder === 'desc' ? '↓' : '↑')}
                                </th>
                                <th onClick={() => toggleSort('duration_seconds')} style={{ cursor: 'pointer' }}>
                                    Duration {sortBy === 'duration_seconds' && (sortOrder === 'desc' ? '↓' : '↑')}
                                </th>
                                <th>Msgs</th>
                                <th title="Speech-to-Text tokens">
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <Mic size={12} /> STT
                                    </div>
                                </th>
                                <th title="LLM tokens (input/output)">
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <Brain size={12} /> LLM
                                    </div>
                                </th>
                                <th title="Text-to-Speech tokens">
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                        <Volume2 size={12} /> TTS
                                    </div>
                                </th>
                                <th>Latency</th>
                                <th>Review</th>
                            </tr>
                        </thead>
                        <tbody>
                            {calls.map((call) => (
                                <tr key={call.filename} onClick={() => navigate(`/calls/${call.filename}`)}>
                                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <Phone size={14} style={{ color: 'var(--accent-indigo-light)' }} />
                                            {call.phone_number}
                                        </div>
                                    </td>
                                    <td>{formatTime(call.start_time)}</td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            <Clock size={12} style={{ color: 'var(--text-muted)' }} />
                                            {formatDuration(call.duration_seconds)}
                                        </div>
                                    </td>
                                    <td>{call.message_count || 0}</td>
                                    <td>
                                        <span style={{ color: 'var(--accent-emerald-light)', fontSize: '12px', fontWeight: 500 }}>
                                            {(call.stt_tokens || 0).toLocaleString()}
                                        </span>
                                    </td>
                                    <td>
                                        <span style={{ fontSize: '12px' }}>
                                            <span style={{ color: 'var(--accent-indigo-light)' }}>{(call.llm_input_tokens || 0).toLocaleString()}</span>
                                            <span style={{ color: 'var(--text-muted)', margin: '0 2px' }}>/</span>
                                            <span style={{ color: 'var(--accent-violet)' }}>{(call.llm_output_tokens || 0).toLocaleString()}</span>
                                        </span>
                                    </td>
                                    <td>
                                        <span style={{ color: 'var(--accent-amber)', fontSize: '12px', fontWeight: 500 }}>
                                            {(call.tts_tokens || 0).toLocaleString()}
                                        </span>
                                    </td>
                                    <td>
                                        {call.avg_response_latency_ms > 0 ? (
                                            <span className={`badge ${call.avg_response_latency_ms > 1200 ? 'badge-danger' : call.avg_response_latency_ms > 800 ? 'badge-warning' : 'badge-success'}`}>
                                                {call.avg_response_latency_ms}ms
                                            </span>
                                        ) : (
                                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                                        )}
                                    </td>
                                    <td>
                                        {call.remarks ? (
                                            <span className="badge badge-info">✓ Reviewed</span>
                                        ) : (
                                            <span className="badge" style={{ background: 'var(--bg-glass)', color: 'var(--text-muted)' }}>Pending</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}

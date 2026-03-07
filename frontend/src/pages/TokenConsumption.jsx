import { useState, useEffect } from 'react';
import { Coins, TrendingUp, Cpu, ArrowUpRight, ArrowDownRight, Mic, Brain, Volume2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { fetchTokenConsumption } from '../api';

const COLORS = ['#10b981', '#6366f1', '#8b5cf6', '#f59e0b', '#06b6d4', '#f43f5e'];

export default function TokenConsumption() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState('overview'); // overview | per-call

    useEffect(() => {
        loadData();
    }, []);

    async function loadData() {
        try {
            const result = await fetchTokenConsumption();
            setData(result);
        } catch (err) {
            console.error('Failed to load token data:', err);
        } finally {
            setLoading(false);
        }
    }

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner" />
                <span>Loading token consumption data...</span>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="empty-state">
                <Coins />
                <h3>No consumption data</h3>
                <p>Token usage data will appear after calls are processed</p>
            </div>
        );
    }

    const { summary, per_call } = data;

    const pieData = [
        { name: 'STT', value: summary.total_stt_tokens || 0, color: '#10b981' },
        { name: 'LLM Input', value: summary.total_llm_input_tokens || 0, color: '#6366f1' },
        { name: 'LLM Output', value: summary.total_llm_output_tokens || 0, color: '#8b5cf6' },
        { name: 'TTS', value: summary.total_tts_tokens || 0, color: '#f59e0b' },
    ];

    const barData = per_call.slice(0, 20).map((c) => ({
        name: c.phone_number?.slice(-6) || c.filename?.slice(0, 10),
        stt: c.stt_tokens || 0,
        llm_in: c.llm_input_tokens || 0,
        llm_out: c.llm_output_tokens || 0,
        tts: c.tts_tokens || 0,
    })).reverse();

    const avgTokensPerCall = summary.total_calls > 0
        ? Math.round(summary.total_tokens / summary.total_calls) : 0;

    return (
        <div className="animate-in">
            <div className="page-header">
                <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Coins size={24} /> Token Consumption
                </h1>
                <p>Live and accurate token usage tracking across all calls — broken down by STT, LLM, and TTS</p>
            </div>

            {/* Summary Metrics — Per Service */}
            <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
                <div className="card">
                    <div className="card-header">
                        <div>
                            <div className="card-title">Total Tokens</div>
                            <div className="card-value">{(summary.total_tokens || 0).toLocaleString()}</div>
                            <div className="card-subtitle">Across {summary.total_calls} calls</div>
                        </div>
                        <div className="card-icon indigo"><Coins size={20} /></div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <div>
                            <div className="card-title">🎤 STT Tokens</div>
                            <div className="card-value" style={{ color: 'var(--accent-emerald-light)' }}>
                                {(summary.total_stt_tokens || 0).toLocaleString()}
                            </div>
                            <div className="card-subtitle">Speech → Text transcription</div>
                        </div>
                        <div className="card-icon emerald"><Mic size={20} /></div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <div>
                            <div className="card-title">🧠 LLM Input</div>
                            <div className="card-value" style={{ color: 'var(--accent-indigo-light)' }}>
                                {(summary.total_llm_input_tokens || 0).toLocaleString()}
                            </div>
                            <div className="card-subtitle">Prompt + user messages</div>
                        </div>
                        <div className="card-icon indigo"><ArrowUpRight size={20} /></div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <div>
                            <div className="card-title">🧠 LLM Output</div>
                            <div className="card-value" style={{ color: '#8b5cf6' }}>
                                {(summary.total_llm_output_tokens || 0).toLocaleString()}
                            </div>
                            <div className="card-subtitle">Agent responses</div>
                        </div>
                        <div className="card-icon" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#8b5cf6' }}>
                            <ArrowDownRight size={20} />
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <div>
                            <div className="card-title">🔊 TTS Tokens</div>
                            <div className="card-value" style={{ color: 'var(--accent-amber)' }}>
                                {(summary.total_tts_tokens || 0).toLocaleString()}
                            </div>
                            <div className="card-subtitle">Text → Speech synthesis</div>
                        </div>
                        <div className="card-icon amber"><Volume2 size={20} /></div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <div>
                            <div className="card-title">Est. LLM Cost</div>
                            <div className="card-value" style={{ color: 'var(--accent-cyan)' }}>
                                ${summary.estimated_llm_cost_usd?.toFixed(4) || '0.0000'}
                            </div>
                            <div className="card-subtitle">{summary.llm_provider} / {summary.llm_model}</div>
                        </div>
                        <div className="card-icon cyan"><TrendingUp size={20} /></div>
                    </div>
                </div>
            </div>

            {/* Avg per call */}
            <div className="card" style={{ marginBottom: '24px', padding: '16px 20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                    <div>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            Average Tokens Per Call
                        </span>
                        <div style={{ fontSize: '20px', fontWeight: 700, marginTop: '2px' }}>
                            {avgTokensPerCall.toLocaleString()} tokens
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <MiniStat label="STT" value={summary.total_calls > 0 ? Math.round((summary.total_stt_tokens || 0) / summary.total_calls) : 0} color="var(--accent-emerald-light)" />
                        <MiniStat label="LLM In" value={summary.total_calls > 0 ? Math.round((summary.total_llm_input_tokens || 0) / summary.total_calls) : 0} color="var(--accent-indigo-light)" />
                        <MiniStat label="LLM Out" value={summary.total_calls > 0 ? Math.round((summary.total_llm_output_tokens || 0) / summary.total_calls) : 0} color="#8b5cf6" />
                        <MiniStat label="TTS" value={summary.total_calls > 0 ? Math.round((summary.total_tts_tokens || 0) / summary.total_calls) : 0} color="var(--accent-amber)" />
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="tabs">
                <button className={`tab ${view === 'overview' ? 'active' : ''}`} onClick={() => setView('overview')}>
                    Overview Charts
                </button>
                <button className={`tab ${view === 'per-call' ? 'active' : ''}`} onClick={() => setView('per-call')}>
                    Per-Call Breakdown
                </button>
            </div>

            {view === 'overview' && (
                <div className="two-col">
                    {/* Token Distribution Pie */}
                    <div className="chart-container">
                        <div className="chart-title">Token Distribution by Service</div>
                        <ResponsiveContainer width="100%" height={280}>
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%" cy="50%"
                                    innerRadius={60} outerRadius={95}
                                    paddingAngle={3}
                                    dataKey="value"
                                >
                                    {pieData.map((entry, i) => (
                                        <Cell key={i} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{
                                        background: '#1e293b',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        borderRadius: '8px',
                                        fontSize: '12px',
                                    }}
                                    formatter={(value) => value.toLocaleString()}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '8px', flexWrap: 'wrap' }}>
                            {pieData.map((d) => (
                                <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                                    <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: d.color }} />
                                    {d.name}: {d.value.toLocaleString()}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Per-call Stacked Bar Chart */}
                    <div className="chart-container">
                        <div className="chart-title">Tokens Per Call by Service (Recent 20)</div>
                        {barData.length > 0 ? (
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart data={barData}>
                                    <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                                    <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                                    <Tooltip
                                        contentStyle={{
                                            background: '#1e293b',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            borderRadius: '8px',
                                            fontSize: '12px',
                                        }}
                                    />
                                    <Bar dataKey="stt" stackId="a" fill="#10b981" name="STT" />
                                    <Bar dataKey="llm_in" stackId="a" fill="#6366f1" name="LLM Input" />
                                    <Bar dataKey="llm_out" stackId="a" fill="#8b5cf6" name="LLM Output" />
                                    <Bar dataKey="tts" stackId="a" fill="#f59e0b" name="TTS" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        ) : (
                            <div className="empty-state">
                                <Cpu />
                                <h3>No data</h3>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Per-Call Table */}
            {view === 'per-call' && (
                <div className="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>Call</th>
                                <th>Phone</th>
                                <th style={{ color: '#10b981' }}>STT</th>
                                <th style={{ color: '#6366f1' }}>LLM In</th>
                                <th style={{ color: '#8b5cf6' }}>LLM Out</th>
                                <th style={{ color: '#f59e0b' }}>TTS</th>
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {per_call.map((call, i) => (
                                <tr key={i}>
                                    <td style={{ fontFamily: 'monospace', fontSize: '11px', color: 'var(--text-muted)' }}>
                                        {call.filename?.slice(0, 30) || '—'}
                                    </td>
                                    <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{call.phone_number}</td>
                                    <td>
                                        <span style={{ color: '#10b981', fontWeight: 500 }}>
                                            {(call.stt_tokens || 0).toLocaleString()}
                                        </span>
                                    </td>
                                    <td>
                                        <span style={{ color: '#6366f1', fontWeight: 500 }}>
                                            {(call.llm_input_tokens || 0).toLocaleString()}
                                        </span>
                                    </td>
                                    <td>
                                        <span style={{ color: '#8b5cf6', fontWeight: 500 }}>
                                            {(call.llm_output_tokens || 0).toLocaleString()}
                                        </span>
                                    </td>
                                    <td>
                                        <span style={{ color: '#f59e0b', fontWeight: 500 }}>
                                            {(call.tts_tokens || 0).toLocaleString()}
                                        </span>
                                    </td>
                                    <td style={{ fontWeight: 700 }}>{(call.total_tokens || 0).toLocaleString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

function MiniStat({ label, value, color }) {
    return (
        <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{label}</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color, marginTop: '2px' }}>{value.toLocaleString()}</div>
        </div>
    );
}

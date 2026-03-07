import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Phone, Clock, Zap, BarChart3, TrendingUp, Activity, Users, Radio
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { fetchDashboardStats, fetchCalls, fetchActiveCalls, formatDuration, formatTime } from '../api';

export default function Dashboard() {
    const [stats, setStats] = useState(null);
    const [recentCalls, setRecentCalls] = useState([]);
    const [activeCalls, setActiveCalls] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        loadData();
        const interval = setInterval(loadActiveCalls, 10000);
        return () => clearInterval(interval);
    }, []);

    async function loadData() {
        try {
            const [statsData, callsData, activeData] = await Promise.all([
                fetchDashboardStats(),
                fetchCalls('', 'start_time', 'desc'),
                fetchActiveCalls(),
            ]);
            setStats(statsData);
            setRecentCalls(callsData.calls.slice(0, 8));
            setActiveCalls(activeData.active_calls || []);
        } catch (err) {
            console.error('Failed to load dashboard:', err);
        } finally {
            setLoading(false);
        }
    }

    async function loadActiveCalls() {
        try {
            const data = await fetchActiveCalls();
            setActiveCalls(data.active_calls || []);
        } catch { }
    }

    if (loading) {
        return (
            <div className="loading-container">
                <div className="loading-spinner" />
                <span>Loading dashboard...</span>
            </div>
        );
    }

    const chartData = stats?.calls_by_date
        ? Object.entries(stats.calls_by_date).map(([date, count]) => ({
            date: date.slice(5),
            calls: count,
        }))
        : [];

    return (
        <div className="animate-in">
            <div className="page-header">
                <h1>Dashboard</h1>
                <p>TVS Motors Voicebot — Admin Overview</p>
            </div>

            {/* Metrics */}
            <div className="metrics-grid">
                <MetricCard
                    icon={Phone} color="indigo"
                    title="Total Calls" value={stats?.total_calls || 0}
                    subtitle={`${stats?.recent_calls_count || 0} today`}
                />
                <MetricCard
                    icon={Clock} color="emerald"
                    title="Avg Duration" value={formatDuration(stats?.avg_duration_seconds)}
                    subtitle={`${formatDuration(stats?.total_duration_seconds)} total`}
                />
                <MetricCard
                    icon={Zap} color="amber"
                    title="Avg Latency" value={`${stats?.avg_latency_ms || 0}ms`}
                    subtitle={`Target: ${stats?.latency_target_ms || 800}ms`}
                />
                <MetricCard
                    icon={Activity} color="cyan"
                    title="Active Now" value={activeCalls.length}
                    subtitle="Live calls"
                    live={activeCalls.length > 0}
                />
            </div>

            <div className="two-col">
                {/* Chart */}
                <div className="chart-container">
                    <div className="chart-title">Calls Over Time</div>
                    {chartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={220}>
                            <AreaChart data={chartData}>
                                <defs>
                                    <linearGradient id="colorCalls" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                                        <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                                <Tooltip
                                    contentStyle={{
                                        background: '#1e293b',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        borderRadius: '8px',
                                        fontSize: '12px',
                                    }}
                                />
                                <Area type="monotone" dataKey="calls" stroke="#6366f1" fill="url(#colorCalls)" strokeWidth={2} />
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="empty-state">
                            <BarChart3 />
                            <h3>No chart data</h3>
                            <p>Call data will appear here over time</p>
                        </div>
                    )}
                </div>

                {/* Active Calls */}
                <div className="chart-container">
                    <div className="chart-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        Live Calls
                        {activeCalls.length > 0 && <span className="live-indicator"><span className="live-dot" /> LIVE</span>}
                    </div>
                    {activeCalls.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {activeCalls.map((call) => (
                                <div
                                    key={call.room_name}
                                    className="card"
                                    style={{ padding: '12px 16px', cursor: 'pointer' }}
                                    onClick={() => navigate(`/live?room=${call.room_name}`)}
                                >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontSize: '13px', fontWeight: 600 }}>{call.room_name}</div>
                                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                                {call.num_participants} participants
                                            </div>
                                        </div>
                                        <span className="badge badge-success">Active</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="empty-state">
                            <Radio />
                            <h3>No active calls</h3>
                            <p>Active calls will appear here in real-time</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Recent Calls */}
            <div className="table-container" style={{ marginTop: '24px' }}>
                <div className="table-header">
                    <span className="table-title">Recent Calls</span>
                    <button className="btn btn-secondary btn-sm" onClick={() => navigate('/calls')}>
                        View All
                    </button>
                </div>
                <table>
                    <thead>
                        <tr>
                            <th>Phone Number</th>
                            <th>Date</th>
                            <th>Duration</th>
                            <th>Messages</th>
                            <th>Latency</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {recentCalls.map((call) => (
                            <tr key={call.filename} onClick={() => navigate(`/calls/${call.filename}`)}>
                                <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{call.phone_number}</td>
                                <td>{formatTime(call.start_time)}</td>
                                <td>{formatDuration(call.duration_seconds)}</td>
                                <td>{call.message_count || 0}</td>
                                <td>
                                    <span className={`badge ${call.avg_response_latency_ms > 800 ? 'badge-warning' : 'badge-success'}`}>
                                        {call.avg_response_latency_ms || 0}ms
                                    </span>
                                </td>
                                <td>
                                    {call.remarks ? (
                                        <span className="badge badge-info">Reviewed</span>
                                    ) : (
                                        <span className="badge" style={{ background: 'var(--bg-glass)', color: 'var(--text-muted)' }}>Unreviewed</span>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function MetricCard({ icon: Icon, color, title, value, subtitle, live }) {
    return (
        <div className="card">
            <div className="card-header">
                <div>
                    <div className="card-title">{title}</div>
                    <div className="card-value">{value}</div>
                    <div className="card-subtitle">
                        {live && <span className="live-dot" style={{ display: 'inline-block', marginRight: '4px' }} />}
                        {subtitle}
                    </div>
                </div>
                <div className={`card-icon ${color}`}>
                    <Icon size={20} />
                </div>
            </div>
        </div>
    );
}

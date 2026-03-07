import { NavLink, useLocation } from 'react-router-dom';
import {
    LayoutDashboard,
    Phone,
    Radio,
    FlaskConical,
    Settings,
    Coins,
    History,
} from 'lucide-react';

const navItems = [
    {
        label: 'Overview', items: [
            { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
        ]
    },
    {
        label: 'Calls', items: [
            { to: '/calls', icon: History, label: 'Call History' },
            { to: '/live', icon: Radio, label: 'Live Calls', live: true },
            { to: '/test', icon: FlaskConical, label: 'Test Call' },
        ]
    },
    {
        label: 'Settings', items: [
            { to: '/config', icon: Settings, label: 'Configuration' },
            { to: '/tokens', icon: Coins, label: 'Token Usage' },
        ]
    },
];

export default function Sidebar() {
    return (
        <aside className="sidebar">
            <div className="sidebar-header">
                <div className="sidebar-logo">V</div>
                <div>
                    <div className="sidebar-title">VoiceBot</div>
                    <div className="sidebar-subtitle">Admin Dashboard</div>
                </div>
            </div>

            <nav className="sidebar-nav">
                {navItems.map((group) => (
                    <div key={group.label}>
                        <div className="sidebar-nav-group">{group.label}</div>
                        {group.items.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.to === '/'}
                                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                            >
                                <item.icon />
                                <span>{item.label}</span>
                                {item.live && <span className="nav-badge live">●</span>}
                            </NavLink>
                        ))}
                    </div>
                ))}
            </nav>

            <div style={{
                padding: '14px 20px',
                borderTop: '1px solid var(--border-primary)',
                fontSize: '11px',
                color: 'var(--text-muted)',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Phone size={12} />
                    TVS Motors Voicebot
                </div>
                <div style={{ marginTop: '2px', opacity: 0.6 }}>v1.0.0 — Admin Panel</div>
            </div>
        </aside>
    );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, KeyRound, ArrowRight, Bot } from 'lucide-react';
import { login } from '../api';

export default function Login() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    async function handleLogin(e) {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            await login(username, password);
            navigate('/');
        } catch (err) {
            setError(err.message || 'Invalid credentials');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-primary)',
            padding: '20px'
        }}>
            <div className="card animate-in" style={{
                width: '100%',
                maxWidth: '400px',
                padding: '40px 32px',
                boxShadow: 'var(--shadow-lg)',
                border: '1px solid var(--border-primary)'
            }}>
                <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                    <div style={{
                        width: '48px', height: '48px', borderRadius: '12px',
                        background: 'var(--gradient-primary)',
                        color: 'white', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', margin: '0 auto 16px'
                    }}>
                        <Bot size={28} />
                    </div>
                    <h1 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Admin Portal
                    </h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginTop: '4px' }}>
                        Sign in to manage the Voicebot
                    </p>
                </div>

                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {error && (
                        <div style={{
                            background: 'var(--accent-rose-glow)', color: 'var(--accent-rose)',
                            padding: '12px', borderRadius: '8px', fontSize: '13px', textAlign: 'center'
                        }}>
                            {error}
                        </div>
                    )}

                    <div className="input-group">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Shield size={14} /> Username
                        </label>
                        <input
                            type="text"
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            placeholder="admin"
                            required
                            autoFocus
                        />
                    </div>

                    <div className="input-group">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <KeyRound size={14} /> Password
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="••••••••"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={loading}
                        style={{ marginTop: '8px', width: '100%', justifyContent: 'center', padding: '12px' }}
                    >
                        {loading ? 'Authenticating...' : (
                            <>Sign In <ArrowRight size={16} /></>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}

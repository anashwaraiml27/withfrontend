const API_BASE = 'http://localhost:8000';

function getHeaders() {
    const token = localStorage.getItem('voicebot_admin_token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
}

export async function login(username, password) {
    const res = await fetch(`${API_BASE}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
    });
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Login failed');
    }
    const data = await res.json();
    if (data.token) {
        localStorage.setItem('voicebot_admin_token', data.token);
    }
    return data;
}

export function logout() {
    localStorage.removeItem('voicebot_admin_token');
    window.location.href = '/login';
}

export async function fetchCalls(search = '', sortBy = 'start_time', sortOrder = 'desc') {
    const params = new URLSearchParams({ search, sort_by: sortBy, sort_order: sortOrder });
    const res = await fetch(`${API_BASE}/api/calls?${params}`, { headers: getHeaders() });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to fetch calls');
    return res.json();
}

export async function fetchCallDetail(filename) {
    const res = await fetch(`${API_BASE}/api/calls/${filename}`, { headers: getHeaders() });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to fetch call detail');
    return res.json();
}

export async function fetchDashboardStats() {
    const res = await fetch(`${API_BASE}/api/dashboard/stats`, { headers: getHeaders() });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to fetch stats');
    return res.json();
}

export async function fetchActiveCalls() {
    const res = await fetch(`${API_BASE}/api/calls/live/active`, { headers: getHeaders() });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to fetch active calls');
    return res.json();
}

export async function triggerTestCall(phoneNumber) {
    const res = await fetch(`${API_BASE}/api/test-call`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ phone_number: phoneNumber }),
    });
    if (res.status === 401) logout();
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Failed to trigger test call');
    }
    return res.json();
}

export async function saveRemarks(filename, { rating, remarks, tags }) {
    const res = await fetch(`${API_BASE}/api/calls/${filename}/remarks`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ rating, remarks, tags }),
    });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to save remarks');
    return res.json();
}

export async function fetchConfig() {
    const res = await fetch(`${API_BASE}/api/config`, { headers: getHeaders() });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to fetch config');
    return res.json();
}

export async function updateConfig(config) {
    const res = await fetch(`${API_BASE}/api/config`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ config }),
    });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to update config');
    return res.json();
}

export async function fetchTokenConsumption() {
    const res = await fetch(`${API_BASE}/api/tokens`, { headers: getHeaders() });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to fetch tokens');
    return res.json();
}

export async function fetchEnvVars() {
    const res = await fetch(`${API_BASE}/api/env`, { headers: getHeaders() });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to fetch env vars');
    return res.json();
}

export async function updateEnvVars(env) {
    const res = await fetch(`${API_BASE}/api/env`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify({ env }),
    });
    if (res.status === 401) logout();
    if (!res.ok) throw new Error('Failed to update env vars');
    return res.json();
}

export function createLiveWebSocket(roomName, onMessage) {
    const ws = new WebSocket(`ws://localhost:8000/ws/live/${roomName}`);
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        onMessage(data);
    };
    ws.onerror = (e) => console.error('WS error:', e);
    return ws;
}

export function formatDuration(seconds) {
    if (!seconds) return '0s';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function formatTime(iso) {
    if (!iso) return '—';
    try {
        const d = new Date(iso);
        return d.toLocaleString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit',
        });
    } catch {
        return iso;
    }
}

export function formatTimeShort(iso) {
    if (!iso) return '';
    try {
        const d = new Date(iso);
        return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
        return '';
    }
}

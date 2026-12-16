// The "Allow Claude?" screen. The backend sends the browser here from /oauth/authorize; main.jsx shows the normal
// sign-in first if needed, so the Comlink login is the only one involved.
import { useEffect, useState } from 'react';
import { apiFetch } from './auth.js';
import './Login.css';

export default function Connect({ user, onLogout }) {
  const requestId = new URLSearchParams(window.location.search).get('request') || '';
  const [request, setRequest] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isAdmin = user.role === 'admin';

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      try {
        const res = await apiFetch(`/api/connectors/requests/${encodeURIComponent(requestId)}`);
        if (!res) return;
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setRequest(body);
      } catch (e) {
        setError(e.message || 'Could not load the connection request.');
      }
    })();
  }, [requestId, isAdmin]);

  async function answer(decision) {
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch(`/api/connectors/requests/${encodeURIComponent(requestId)}/${decision}`, { method: 'POST' });
      if (!res) return;
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      window.location.assign(body.redirectTo);
    } catch (e) {
      setError(e.message || 'That did not work. Start again from Claude.');
      setBusy(false);
    }
  }

  return (
    <div className="login-bg" style={{ flex: 1 }}>
      <div className="login-card">
        <div className="login-logo">
          <span className="login-logo-icon">◈</span>
          <span className="login-logo-text">Comlink</span>
        </div>
        <div className="login-form">
          {error && <div className="login-error">{error}</div>}
          {!isAdmin && (
            <>
              <p className="login-sub">Only an admin can connect apps. You are signed in as {user.email}.</p>
              <button className="login-btn" onClick={onLogout}>Sign in as someone else</button>
            </>
          )}
          {isAdmin && request && (
            <>
              <p className="login-sub">
                <b>{request.clientName}</b> wants to <b>read</b> your TikTok Shop profit data: sales, payouts, costs, ad spend,
                orders and the cost table. It cannot change anything.
              </p>
              <p className="login-sub">
                It will return to <b>{request.returnsTo}</b>. Only allow this if you just started it yourself.
              </p>
              <button className="login-btn" disabled={busy} onClick={() => answer('approve')}>Allow</button>
              <button
                className="login-btn"
                disabled={busy}
                onClick={() => answer('deny')}
                style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text)' }}
              >
                Don't allow
              </button>
              <p className="login-sub">Signed in as {user.email}</p>
            </>
          )}
          {isAdmin && !request && !error && <p className="login-sub">Loading...</p>}
        </div>
      </div>
    </div>
  );
}

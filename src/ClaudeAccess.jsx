// Admin page for the Claude connector: its address, who is connected, what Claude has asked for, and the daily email.
import { useEffect, useState } from 'react';
import { apiFetch } from './auth.js';
import './ClaudeAccess.css';

const when = (value) => (value ? new Date(value).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'never');

async function call(path, opts) {
  const res = await apiFetch(path, opts);
  if (!res) return null;
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

export default function ClaudeAccess() {
  const [data, setData] = useState(null);
  const [email, setEmail] = useState(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);

  async function load() {
    try {
      setError('');
      const [main, summary] = await Promise.all([call('/api/connectors'), call('/api/connectors/summary-email')]);
      setData(main);
      setEmail(summary);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => { load(); }, []);

  async function revoke(client) {
    if (!window.confirm(`Disconnect ${client.clientName}? It stops reading your data right away.`)) return;
    try {
      await call(`/api/connectors/clients/${client.id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function sendNow() {
    setSending(true);
    try {
      const { last } = await call('/api/connectors/summary-email/send', { method: 'POST' });
      setEmail(prev => ({ ...prev, last }));
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(data.connectorUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const last = email?.last;

  return (
    <div className="claude-access">
      <header>
        <h1>Claude access</h1>
        <button className="ca-btn" onClick={load}>Refresh</button>
      </header>
      {error && <div className="ca-error">{error}</div>}
      {!data && !error && <p className="ca-muted">Loading...</p>}

      {data && (
        <>
          <section>
            <h2>Connector address</h2>
            <div className="ca-row">
              <code>{data.connectorUrl}</code>
              <button className="ca-btn" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
            </div>
            <p className="ca-muted">In Claude: Settings, Connectors, Add custom connector, paste this address, then press Allow. Access is read-only ({data.scope}).</p>
          </section>

          <section>
            <h2>Connected</h2>
            {data.clients.length === 0 && <p className="ca-muted">Nothing is connected.</p>}
            {data.clients.map(c => (
              <div className="ca-item" key={c.id}>
                <div>
                  <b>{c.clientName}</b>
                  <span className="ca-muted">Allowed by {c.userEmail} on {when(c.createdAt)} · last used {when(c.lastUsedAt)}</span>
                </div>
                <button className="ca-btn danger" onClick={() => revoke(c)}>Revoke</button>
              </div>
            ))}
          </section>

          <section>
            <h2>Recent requests from Claude</h2>
            {data.calls.length === 0 && <p className="ca-muted">No tool calls yet.</p>}
            {data.calls.map((c, i) => (
              <div className="ca-item" key={`${c.at}-${i}`}>
                <div>
                  <b>{c.tool}</b>
                  <span className="ca-muted">{Object.entries(c.args || {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'no options'}</span>
                </div>
                <span className="ca-muted">{when(c.at)} · {c.client}</span>
              </div>
            ))}
          </section>
        </>
      )}

      {email && (
        <section>
          <h2>Daily email</h2>
          <p className="ca-muted">Yesterday's Profit numbers are emailed to the admins each morning after 7am shop time.</p>
          <p>
            {!last && 'Not sent yet.'}
            {last?.status === 'sent' && `Last sent ${when(last.at)} for ${last.reportDay} to ${last.to.join(', ')}.`}
            {last?.status === 'failed' && <span className="ca-error">Failed {when(last.at)}: {last.error}</span>}
          </p>
          {!email.gmailConnected && <p className="ca-error">Gmail is not connected, so the email cannot be sent. Connect it in Settings.</p>}
          <button className="ca-btn" onClick={sendNow} disabled={sending}>{sending ? 'Sending...' : 'Send now'}</button>
        </section>
      )}
    </div>
  );
}

'use client';
import { FormEvent, useState } from 'react';

type Realm = 'applicant' | 'member' | 'customer';
type Status = { enabled: boolean; enrolledAt: string | null; activeRecoveryCodes: number; assurance: string; events: { action: string; result: string; occurredAt: string }[] };
async function jsonResponse(response: Response) {
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Request could not be completed.');
  return body;
}
function readCsrf(realm: Realm) {
  const entry = document.cookie.split('; ').find((cookie) => cookie.startsWith(`aos_csrf_${realm}=`));
  return entry ? decodeURIComponent(entry.slice(entry.indexOf('=') + 1)) : '';
}

export function SecurityPanel() {
  const [realm, setRealm] = useState<Realm>('member');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState(''); const [otp, setOtp] = useState('');
  const [authenticated, setAuthenticated] = useState(false); const [csrf, setCsrf] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  const [enrollment, setEnrollment] = useState<{ enrollmentId: string; secret: string; otpauthUri: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [currentPassword, setCurrentPassword] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);

  async function refreshStatus(nextRealm = realm) {
    const body = await jsonResponse(await fetch('/api/v1/identity/mfa', { cache: 'no-store' }));
    setStatus(body as Status); setAuthenticated(true); setCsrf(readCsrf(nextRealm));
  }
  async function signIn(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const result = await jsonResponse(await fetch('/api/v1/identity/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ realm, email, password }) }));
      if (result.status === 'mfa-required' && typeof result.challengeToken === 'string') { setChallenge(result.challengeToken); setMessage('Enter your authenticator code or one unused recovery code.'); }
      else { setAuthenticated(true); setCsrf(typeof result.csrfToken === 'string' ? result.csrfToken : ''); await refreshStatus(); setMessage('Signed in.'); }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Sign-in failed.'); }
    finally { setBusy(false); }
  }
  async function finishMfa(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const result = await jsonResponse(await fetch('/api/v1/identity/mfa/verify-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ realm, challengeToken: challenge, code: otp }) }));
      setCsrf(typeof result.csrfToken === 'string' ? result.csrfToken : ''); setChallenge(''); setOtp(''); await refreshStatus(); setMessage('Multi-factor sign-in succeeded.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Verification failed.'); }
    finally { setBusy(false); }
  }
  async function beginEnrollment(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const body = await jsonResponse(await fetch('/api/v1/identity/mfa/enrollment', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf || readCsrf(realm) }, body: JSON.stringify({ currentPassword }) }));
      setEnrollment(body as { enrollmentId: string; secret: string; otpauthUri: string }); setOtp(''); setMessage('Add this authenticator using the URI or secret, then confirm with its current code. The secret is shown only for this enrollment response.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Enrollment failed.'); }
    finally { setBusy(false); }
  }
  async function confirmEnrollment(event: FormEvent) {
    event.preventDefault(); if (!enrollment) return; setBusy(true); setMessage('');
    try {
      await jsonResponse(await fetch('/api/v1/identity/mfa/enrollment/confirm', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf || readCsrf(realm) }, body: JSON.stringify({ enrollmentId: enrollment.enrollmentId, currentPassword, code: otp }) }));
      setEnrollment(null); setAuthenticated(false); setStatus(null); setCsrf(''); setCurrentPassword(''); setMessage('Authenticator enabled. Existing sessions were revoked; sign in again with your authenticator.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Confirmation failed.'); }
    finally { setBusy(false); }
  }
  async function replaceCodes(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const body = await jsonResponse(await fetch('/api/v1/identity/mfa/recovery-codes', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf || readCsrf(realm) }, body: JSON.stringify({ currentPassword, totpCode: otp }) }));
      setRecoveryCodes(body.codes as string[]); setOtp(''); setCurrentPassword(''); await refreshStatus(); setMessage('Save these recovery codes now. They will not be shown again. Previous codes are invalidated.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Recovery-code replacement failed.'); }
    finally { setBusy(false); }
  }
  async function disableFactor(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      await jsonResponse(await fetch('/api/v1/identity/mfa/disable', { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': csrf || readCsrf(realm) }, body: JSON.stringify({ currentPassword, totpCode: otp }) }));
      setAuthenticated(false); setStatus(null); setCsrf(''); setCurrentPassword(''); setOtp(''); setMessage('Authenticator disabled and existing sessions revoked. Sign in again.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Factor disablement failed.'); }
    finally { setBusy(false); }
  }

  return <main className="content"><p className="eyebrow">Identity · Security</p><h1>Account security</h1><p className="lede">Local development identity settings. MFA services are intentionally unavailable in production until approved key custody and operational controls are configured.</p>
    {!authenticated && !challenge && <form className="card security-form" onSubmit={signIn}><h2>Sign in</h2><label>Identity realm<select value={realm} onChange={(event) => setRealm(event.target.value as Realm)}><option value="member">Workforce member</option><option value="customer">Customer</option><option value="applicant">Applicant</option></select></label><label>Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label><button disabled={busy}>{busy ? 'Working…' : 'Sign in'}</button></form>}
    {challenge && <form className="card security-form" onSubmit={finishMfa}><h2>Second factor required</h2><label>Authenticator or recovery code<input autoComplete="one-time-code" required value={otp} onChange={(event) => setOtp(event.target.value)} /></label><button disabled={busy}>{busy ? 'Verifying…' : 'Verify and sign in'}</button></form>}
    {authenticated && status && <section className="grid security-grid"><article className="card"><h2>Authenticator</h2><p>Status: <strong>{status.enabled ? 'Enabled' : 'Not enabled'}</strong></p><p>Session assurance: {status.assurance}</p>{!status.enabled && <form className="security-form" onSubmit={beginEnrollment}><label>Confirm current password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><button disabled={busy}>Start authenticator enrollment</button></form>}</article>
      {enrollment && <article className="card"><h2>Enroll authenticator</h2><p>Manual setup key (one-time display): <code>{enrollment.secret}</code></p><p className="uri-text">Authenticator URI: <code>{enrollment.otpauthUri}</code></p><form className="security-form" onSubmit={confirmEnrollment}><label>Current six-digit code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required value={otp} onChange={(event) => setOtp(event.target.value)} /></label><button disabled={busy}>Confirm and enable MFA</button></form></article>}
      {status.enabled && <article className="card"><h2>Disable authenticator</h2><p>Requires your current password and a fresh authenticator code. All active sessions will be revoked.</p><form className="security-form" onSubmit={disableFactor}><label>Current password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>Authenticator code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required value={otp} onChange={(event) => setOtp(event.target.value)} /></label><button disabled={busy}>Disable authenticator</button></form></article>}
      {status.enabled && <article className="card"><h2>Recovery codes</h2><p>{status.activeRecoveryCodes} unused codes. Replacing requires your password and a fresh authenticator code.</p><form className="security-form" onSubmit={replaceCodes}><label>Current password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>Authenticator code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required value={otp} onChange={(event) => setOtp(event.target.value)} /></label><button disabled={busy}>Replace recovery codes</button></form></article>}
      {recoveryCodes.length > 0 && <article className="card"><h2>Save these once</h2><ul>{recoveryCodes.map((code) => <li key={code}><code>{code}</code></li>)}</ul><button onClick={() => setRecoveryCodes([])}>I saved these codes</button></article>}
      <article className="card"><h2>Recent security events</h2>{status.events.length ? <ul>{status.events.map((event, index) => <li key={`${event.action}-${event.occurredAt}-${index}`}>{event.action} · {event.result} · {new Date(event.occurredAt).toLocaleString()}</li>)}</ul> : <p>No recent events.</p>}</article></section>}
    {message && <p className="security-message" role="status" aria-live="polite">{message}</p>}
  </main>;
}

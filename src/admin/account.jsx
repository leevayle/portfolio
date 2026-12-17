import { useState } from 'react';
import { api } from '../lib/api.js';
import { TEAM_ROLES, normalizeRole, roleLabel } from '../../functions/_lib/roles.js';
import { Field, Notice, useToast } from './ui.jsx';

const MIN = 12;

// Who you are signed in as, and (for team members) a way to change your own password.
export default function Account({ user }) {
  const toast = useToast();
  const role = normalizeRole(user?.role);
  const isOwner = role === 'owner';
  const [d, setD] = useState({ current: '', next: '', again: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const set = (k) => (e) => { setD((s) => ({ ...s, [k]: e.target.value })); setErrors((x) => ({ ...x, [k]: '' })); };
  const about = TEAM_ROLES.find((r) => r.value === role)?.description || 'Full access, including team, security and backups. Managed in Cloudflare.';

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const found = {};
    if (!d.current) found.current = 'Enter your current password.';
    if (d.next.length < MIN) found.next = `Use at least ${MIN} characters.`;
    if (d.again !== d.next) found.again = 'The two new passwords are different.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setFail('');
    try {
      const { signedOutElsewhere } = await api.changePassword(d.current, d.next);
      setD({ current: '', next: '', again: '' });
      toast({ message: signedOutElsewhere ? `Password changed. ${signedOutElsewhere} other ${signedOutElsewhere === 1 ? 'device was' : 'devices were'} signed out.` : 'Password changed.' });
    } catch (err) {
      setFail(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-title"><div><h1>Your account</h1><p>Who you're signed in as, and what you can do here.</p></div></div>
      <div className="tab-panel">
        <section className="panel">
          <h2>Profile</h2>
          <div className="account-id">
            <span className="avatar big" aria-hidden="true">{(user?.name || user?.email || '?').trim().charAt(0).toUpperCase()}</span>
            <div><strong>{user?.name}</strong><span>{user?.email || 'Signed in with the Cloudflare password'}</span></div>
          </div>
          <p><span className="badge" data-kind="live">{roleLabel(role)}</span></p>
          <p className="field-hint">{about}</p>
        </section>

        <section className="panel">
          <h2>Password</h2>
          {isOwner ? (
            <p>The owner password lives in Cloudflare so it can't be changed here. Update <code>ADMIN_PASSWORD</code> under your Pages project's Variables and Secrets, then redeploy.</p>
          ) : (
            <form className="stack-form" onSubmit={submit} noValidate>
              {fail && <Notice kind="error"><p><strong>Not changed.</strong> {fail}</p></Notice>}
              <Field label="Current password" error={errors.current}>
                {(p) => <input {...p} className="input" type="password" autoComplete="current-password" value={d.current} onChange={set('current')} />}
              </Field>
              <Field label="New password" error={errors.next} hint={`At least ${MIN} characters. A long phrase is best.`}>
                {(p) => <input {...p} className="input" type="password" autoComplete="new-password" value={d.next} onChange={set('next')} />}
              </Field>
              <Field label="New password again" error={errors.again}>
                {(p) => <input {...p} className="input" type="password" autoComplete="new-password" value={d.again} onChange={set('again')} />}
              </Field>
              <div><button type="submit" className="btn-a primary" disabled={busy}>{busy ? 'Changing…' : 'Change password'}</button></div>
              <p className="field-hint">Your other signed-in devices are signed out when you change it.</p>
            </form>
          )}
        </section>
      </div>
    </>
  );
}

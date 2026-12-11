import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { Notice, Field, useToast } from './ui.jsx';
import { TEAM_ROLES, normalizeRole } from '../../functions/_lib/roles.js';

export default function TeamPanel() {
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', users: [], ownerEmail: '', error: '' });
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'journal' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(() => {
    api.listTeam().then(
      (data) => setState({ status: 'ready', users: data.users || [], ownerEmail: data.ownerEmail || '', error: '' }),
      (e) => setState({ status: 'error', users: [], ownerEmail: '', error: e.message })
    );
  }, []);
  useEffect(load, [load]);

  async function addUser(e) {
    e.preventDefault();
    setFormError('');
    if (!form.email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
      return setFormError('Enter a valid email address.');
    }
    if (!form.password || form.password.length < 10) {
      return setFormError('Password must be at least 10 characters.');
    }
    setBusy(true);
    try {
      const { user } = await api.createTeamUser({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        role: form.role,
      });
      setState((s) => ({
        ...s,
        users: [user, ...s.users.filter((existing) => existing.id !== user.id)],
      }));
      toast({ message: 'Team member added. They can sign in with that email and password.' });
      setForm({ name: '', email: '', password: '', role: 'journal' });
    } catch (err) {
      setFormError(err.message || 'Could not add team member.');
    } finally {
      setBusy(false);
    }
  }

  async function removeUser(id, email) {
    if (!window.confirm(`Remove ${email} from the team? They will no longer be able to sign in.`)) return;
    setBusy(true);
    try {
      await api.deleteTeamUser(id);
      setState((s) => ({ ...s, users: s.users.filter((user) => user.id !== id) }));
      toast({ message: 'Team member removed.' });
    } catch (err) {
      toast({ kind: 'error', message: err.message || 'Could not remove member.' });
    } finally {
      setBusy(false);
    }
  }

  if (state.status === 'loading') return <p role="status">Loading team…</p>;
  if (state.status === 'error') {
    return (
      <Notice kind="error" action={<button type="button" className="btn-a secondary" onClick={load}>Try again</button>}>
        <p><strong>Could not load team.</strong> {state.error}</p>
      </Notice>
    );
  }

  return (
    <>
      <section className="panel">
        <h2>Owner account</h2>
        <p className="field-hint">
          Your owner account is controlled by Cloudflare secrets. Set <code>ADMIN_PASSWORD</code> (required, 12+ characters)
          and optionally <code>ADMIN_EMAIL</code> so you can sign in with email + password. If <code>ADMIN_EMAIL</code> is not set,
          sign in with the password only (leave email blank) or any email with that password.
        </p>
        {state.ownerEmail ? (
          <p><strong>Owner email:</strong> {state.ownerEmail}</p>
        ) : (
          <p className="field-hint">No <code>ADMIN_EMAIL</code> configured yet. Add it in Cloudflare → Pages → Settings → Variables and secrets.</p>
        )}
      </section>

      <section className="panel">
        <div className="row between">
          <h2>Team members ({state.users.length})</h2>
          <button type="button" className="btn-a secondary sm" onClick={load}>Refresh list</button>
        </div>
        <p className="field-hint">People who can sign in to manage content (blog, projects, messages). They use email + password — not the owner Cloudflare password.</p>
        <p className="field-hint">
          Members are stored in the Cloudflare KV binding <code>PORTFOLIO</code>, under <code>team:users</code>.
          Passwords are stored as hashes. On sign-in, <code>/api/login</code> checks the team record and creates a
          signed session in KV; admin requests then check that session’s role. Local and deployed environments can use different KV namespaces.
        </p>
        {state.users.length === 0 ? (
          <p className="field-hint">No team members were returned by the current <code>PORTFOLIO</code> namespace.</p>
        ) : (
          <ul className="repeat" style={{ listStyle: 'none', padding: 0, margin: '0 0 16px' }}>
            {state.users.map((u) => (
              <li key={u.id} style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <strong>{u.name || u.email}</strong>
                  <span className="field-hint" style={{ display: 'block', margin: 0 }}>
                    {u.email} · {TEAM_ROLES.find((role) => role.value === normalizeRole(u.role))?.label || u.role || 'Admin'}
                  </span>
                </div>
                <button type="button" className="btn-a ghost" disabled={busy} onClick={() => removeUser(u.id, u.email)} aria-label={`Remove ${u.email}`}>
                  <Trash2 size={16} aria-hidden="true" /> Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <h3 style={{ margin: '8px 0 0', fontSize: '1rem' }}>Add member</h3>
        <form onSubmit={addUser} className="page-form" style={{ display: 'grid', gap: 14, marginTop: 12 }} noValidate>
          {formError && <Notice kind="error"><p>{formError}</p></Notice>}
          <div className="two">
            <Field label="Name" optional>
              {(p) => <input {...p} className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />}
            </Field>
            <Field label="Email">
              {(p) => <input {...p} className="input" type="email" autoComplete="off" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />}
            </Field>
          </div>
          <Field label="Password" hint="At least 10 characters. Share it with them securely.">
            {(p) => <input {...p} className="input" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />}
          </Field>
          <Field label="Role" hint="Their role controls which admin sections and API actions they can access.">
            {(p) => (
              <select {...p} className="select" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
                {TEAM_ROLES.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}
              </select>
            )}
          </Field>
          <div className="row">
            <button type="submit" className="btn-a primary" disabled={busy}>
              <Plus size={16} aria-hidden="true" /> {busy ? 'Adding…' : 'Add team member'}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}

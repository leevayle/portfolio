import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, Plus, RefreshCw, ShieldCheck, Trash2, UserX } from 'lucide-react';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/util.js';
import { TEAM_ROLES, roleLabel } from '../../functions/_lib/roles.js';
import { ConfirmDialog, Drawer, Field, Notice, useDrawerClose, useToast } from './ui.jsx';
import Modal from './editor/Modal.jsx';

const MIN_PASSWORD = 12;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// A strong password a person can read out loud: no look-alike characters.
function generatePassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => letters[b % letters.length]).join('');
}

const Avatar = ({ name }) => <span className="avatar" aria-hidden="true">{(name || '?').trim().charAt(0).toUpperCase()}</span>;

function PasswordField({ value, onChange, error, label = 'Password', autoFocus }) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} error={error} hint={`At least ${MIN_PASSWORD} characters. Use Generate for a strong one.`}>
      {(p) => (
        <div className="pw-row">
          <div className="pw-wrap">
            <input {...p} className="input" type={show ? 'text' : 'password'} autoComplete="new-password" autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} />
            <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            </button>
          </div>
          <button type="button" className="btn-a secondary" onClick={() => { onChange(generatePassword()); setShow(true); }}>
            <RefreshCw size={15} aria-hidden="true" /> Generate
          </button>
        </div>
      )}
    </Field>
  );
}

function CopyButton({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn-a secondary" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* clipboard blocked */ } }}>
      {done ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {done ? 'Copied' : label}
    </button>
  );
}

/* ---------- Add a member (side panel) ---------- */
function AddForm({ onAdded, onDirty }) {
  const close = useDrawerClose();
  const [d, setD] = useState({ name: '', email: '', role: 'journal', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const [created, setCreated] = useState(null);
  const set = (k) => (v) => { setD((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); onDirty(true); };

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const found = {};
    if (!EMAIL.test(d.email.trim())) found.email = 'Enter an address like name@example.com.';
    if (d.password.length < MIN_PASSWORD) found.password = `Use at least ${MIN_PASSWORD} characters.`;
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setFail('');
    try {
      const { user } = await api.createTeamUser({ name: d.name.trim(), email: d.email.trim(), role: d.role, password: d.password });
      onAdded(user);
      onDirty(false);
      setCreated({ user, password: d.password });
    } catch (err) {
      setFail(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (created) {
    const details = `Sign in to the admin\nAddress: ${location.origin}/admin\nEmail: ${created.user.email}\nPassword: ${created.password}`;
    return (
      <div className="drawer-body">
        <Notice kind="success"><p><strong>{created.user.name} was added as {roleLabel(created.user.role)}.</strong></p></Notice>
        <p>Send them these sign-in details. <strong>The password is shown only now</strong> and can't be looked up later. If it's lost, you can set a new one.</p>
        <pre className="credentials">{details}</pre>
        <div className="row wrap"><CopyButton text={details} label="Copy sign-in details" /><button type="button" className="btn-a primary" onClick={close}>Done</button></div>
      </div>
    );
  }

  return (
    <form className="drawer-form" onSubmit={submit} noValidate>
      <div className="drawer-body">
        {fail && <Notice kind="error"><p><strong>Not added.</strong> {fail}</p></Notice>}
        <div className="two">
          <Field label="Name" optional>
            {(p) => <input {...p} className="input" autoFocus data-autofocus autoComplete="off" value={d.name} onChange={(e) => set('name')(e.target.value)} />}
          </Field>
          <Field label="Email" error={errors.email}>
            {(p) => <input {...p} className="input" type="email" autoComplete="off" value={d.email} onChange={(e) => set('email')(e.target.value)} />}
          </Field>
        </div>
        <fieldset className="field">
          <legend>What can they do?</legend>
          <div className="role-cards">
            {TEAM_ROLES.map((r) => (
              <label key={r.value} className="role-card" data-checked={d.role === r.value}>
                <input type="radio" name="role" value={r.value} checked={d.role === r.value} onChange={() => set('role')(r.value)} />
                <span><strong>{r.label}</strong><span>{r.description}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <PasswordField value={d.password} onChange={set('password')} error={errors.password} />
      </div>
      <div className="drawer-foot">
        <button type="button" className="btn-a secondary" onClick={close}>Cancel</button>
        <button type="submit" className="btn-a primary" disabled={busy}>{busy ? 'Adding…' : 'Add team member'}</button>
      </div>
    </form>
  );
}

/* ---------- Reset a password ---------- */
function ResetDialog({ member, onClose, onDone }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  useEffect(() => { setPassword(''); setError(''); setDone(null); }, [member]);

  async function save() {
    if (password.length < MIN_PASSWORD) return setError(`Use at least ${MIN_PASSWORD} characters.`);
    setBusy(true);
    try {
      await api.updateTeamUser(member.id, { password });
      onDone(member);
      setDone(password);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const details = member ? `Sign in to the admin\nAddress: ${location.origin}/admin\nEmail: ${member.email}\nNew password: ${done}` : '';

  return (
    <Modal open={Boolean(member)} title={member ? `Reset password for ${member.name}` : ''} onClose={onClose}>
      {member && !done && (
        <div className="stack-form">
          <p>They'll be signed out everywhere and must use the new password.</p>
          <PasswordField value={password} onChange={(v) => { setPassword(v); setError(''); }} error={error} label="New password" autoFocus />
          <div className="row end">
            <button type="button" className="btn-a secondary" onClick={onClose}>Cancel</button>
            <button type="button" className="btn-a primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Set new password'}</button>
          </div>
        </div>
      )}
      {member && done && (
        <div className="stack-form">
          <Notice kind="success"><p><strong>Password changed.</strong> It is shown only now.</p></Notice>
          <pre className="credentials">{details}</pre>
          <div className="row end"><CopyButton text={details} label="Copy details" /><button type="button" className="btn-a primary" onClick={onClose}>Done</button></div>
        </div>
      )}
    </Modal>
  );
}

/* ---------- The Team tab ---------- */
export default function TeamPanel() {
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', users: [], ownerEmail: '', me: '', error: '' });
  const [adding, setAdding] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [reset, setReset] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }));
    api.listTeam().then(
      ({ users, ownerEmail, me }) => setState({ status: 'ready', users, ownerEmail, me, error: '' }),
      (e) => setState((s) => ({ ...s, status: 'error', error: e.message }))
    );
  }, []);
  useEffect(load, [load]);

  const replace = (user) => setState((s) => ({ ...s, users: s.users.map((u) => (u.id === user.id ? user : u)) }));

  async function change(member, body, message) {
    setBusyId(member.id);
    try {
      const { user } = await api.updateTeamUser(member.id, body);
      replace(user);
      toast({ message });
    } catch (e) {
      toast({ kind: 'error', message: e.message });
    } finally {
      setBusyId('');
    }
  }

  async function remove() {
    const member = removing;
    setBusyId(member.id);
    try {
      await api.deleteTeamUser(member.id);
      setState((s) => ({ ...s, users: s.users.filter((u) => u.id !== member.id) }));
      toast({ message: `${member.name} was removed and signed out.` });
      setRemoving(null);
    } catch (e) {
      toast({ kind: 'error', message: e.message });
    } finally {
      setBusyId('');
    }
  }

  return (
    <>
      <section className="panel wide" aria-labelledby="team-title">
        <div className="panel-head">
          <div>
            <h2 id="team-title">Team members{state.status === 'ready' && ` (${state.users.length})`}</h2>
            <p className="field-hint">Everyone signs in at <code>/admin</code> with their own email and password, and only sees what their role allows.</p>
          </div>
          <button type="button" className="btn-a primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden="true" /> Add team member</button>
        </div>

        {state.status === 'loading' && <p role="status">Loading your team…</p>}
        {state.status === 'error' && (
          <Notice kind="error" action={<button type="button" className="btn-a secondary" style={{ marginTop: 10 }} onClick={load}>Try again</button>}>
            <p><strong>Your team could not load.</strong> {state.error}</p>
          </Notice>
        )}
        {state.status === 'ready' && (
          <ul className="members">
            <li className="member owner">
              <Avatar name="Owner" />
              <div className="member-main"><strong>Owner</strong><span>{state.ownerEmail || 'Signs in with the Cloudflare password'}</span></div>
              <span className="badge" data-kind="live"><ShieldCheck size={12} aria-hidden="true" /> Owner</span>
              <span className="field-hint member-note">Managed in Cloudflare. Always has full access.</span>
            </li>
            {state.users.map((m) => {
              const self = m.id === state.me;
              return (
                <li key={m.id} className="member" data-suspended={Boolean(m.disabled)}>
                  <Avatar name={m.name} />
                  <div className="member-main">
                    <strong>{m.name}{self && <span className="you"> (you)</span>}</strong>
                    <span>{m.email} · Added {formatDate(m.createdAt)}</span>
                  </div>
                  <label className="member-role">
                    <span className="sr-only">Role for {m.name}</span>
                    <select className="select" value={m.role} disabled={self || busyId === m.id}
                      onChange={(e) => change(m, { role: e.target.value }, `${m.name} is now ${roleLabel(e.target.value)}. They'll sign in again to get the new access.`)}>
                      {TEAM_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                  </label>
                  {m.disabled ? <span className="badge" data-kind="draft">Suspended</span> : <span className="badge" data-kind="live">Active</span>}
                  <div className="row member-actions">
                    <button type="button" className="btn-a secondary sm" onClick={() => setReset(m)}><KeyRound size={14} aria-hidden="true" /> Reset password<span className="sr-only"> for {m.name}</span></button>
                    {!self && (
                      <>
                        <button type="button" className="btn-a secondary sm" disabled={busyId === m.id}
                          onClick={() => change(m, { disabled: !m.disabled }, m.disabled ? `${m.name} can sign in again.` : `${m.name} was suspended and signed out.`)}>
                          <UserX size={14} aria-hidden="true" /> {m.disabled ? 'Reactivate' : 'Suspend'}<span className="sr-only"> {m.name}</span>
                        </button>
                        <button type="button" className="icon-btn danger" aria-label={`Remove ${m.name}`} onClick={() => setRemoving(m)}><Trash2 size={16} aria-hidden="true" /></button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
            {state.users.length === 0 && <li className="member-empty"><p>No team members yet. Add one to let someone help, for example a writer who only needs the Journal.</p></li>}
          </ul>
        )}
      </section>

      <section className="panel wide" aria-labelledby="roles-title">
        <h2 id="roles-title">What each role can do</h2>
        <ul className="role-legend">
          {TEAM_ROLES.map((r) => <li key={r.value}><strong>{r.label}</strong><span>{r.description}</span></li>)}
        </ul>
      </section>

      <Drawer open={adding} title="Add team member" dirty={dirty} onClose={() => { setAdding(false); setDirty(false); }}>
        {adding && <AddForm onDirty={setDirty} onAdded={(user) => setState((s) => ({ ...s, users: [...s.users, user] }))} />}
      </Drawer>

      <ResetDialog member={reset} onClose={() => setReset(null)} onDone={() => {}} />

      <ConfirmDialog
        open={Boolean(removing)}
        title={removing ? `Remove ${removing.name}?` : ''}
        confirmLabel="Remove member"
        cancelLabel="Keep them"
        pendingLabel="Removing…"
        pending={Boolean(removing) && busyId === removing?.id}
        onCancel={() => setRemoving(null)}
        onConfirm={remove}
      >
        <p>{removing?.email} will be signed out right away and can't sign in again. Anything they wrote stays on the site.</p>
      </ConfirmDialog>
    </>
  );
}

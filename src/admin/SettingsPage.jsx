import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { Archive, Globe, Mail, Plus, Search, ShieldCheck, Users } from 'lucide-react';
import { safeHref, uid } from '../lib/util.js';
import { useAdmin } from './store.jsx';
import { SaveBar, useDraft, usePageSave } from './formKit.jsx';
import { ConfirmDialog, Field, ImageField } from './ui.jsx';
import SessionsPanel from './sessions.jsx';
import BackupPanel from './backup.jsx';
import TeamPanel from './team.jsx';
import { canViewArea } from '../../functions/_lib/roles.js';

// Each tab is its own address (/admin/settings/site, /admin/settings/team ...). Tabs with settings to save
// share one form so nothing typed is lost when you switch; Security, Team and Backup act on their own.
const TABS = [
  { id: 'site', label: 'Site', icon: Globe, area: 'settings', form: true, keys: ['name', 'rotatingWords', 'intro', 'ctaTitle', 'availability'], lead: 'Your name, the home page headline and the availability badge.' },
  { id: 'contact', label: 'Contact', icon: Mail, area: 'settings', form: true, keys: ['email', 'phone', 'location', 'socials', 'turnstileSiteKey'], lead: 'How visitors reach you, your social profiles and contact form protection.' },
  { id: 'search', label: 'Search', icon: Search, area: 'settings', form: true, keys: ['seo'], lead: 'How your site appears in Google and when a link to it is shared.' },
  { id: 'security', label: 'Security', icon: ShieldCheck, area: 'security', keys: [], lead: 'Where each person is signed in, and how passwords and access work.' },
  { id: 'team', label: 'Team', icon: Users, area: 'team', keys: [], lead: 'The people who help run the site, and what each of them can do.' },
  { id: 'backup', label: 'Backup', icon: Archive, area: 'backup', keys: [], lead: 'Download a copy of your content, or go back to an earlier version.' },
];
const NETWORKS = ['Instagram', 'Facebook', 'X', 'LinkedIn', 'GitHub', 'Behance', 'Dribbble', 'YouTube', 'TikTok', 'Pinterest', 'WhatsApp'];
const FIELD_LABELS = { name: 'Name', email: 'Email', seoUrl: 'Site address' };

// Which tab a validation error lives on.
const tabOfError = (key) => (key === 'email' || key.startsWith('s-') ? 'contact' : key === 'seoUrl' ? 'search' : 'site');

export default function Settings({ role }) {
  const { doc, save } = useAdmin();
  const { draft: v, setDraft, dirty, changed, discard, markSaved } = useDraft(doc.site);
  const page = usePageSave();
  const navigate = useNavigate();
  const { tab: requested } = useParams();
  const tabs = TABS.filter((t) => canViewArea(role, t.area));
  const tab = tabs.some((t) => t.id === requested) ? requested : '';
  const [errors, setErrors] = useState({});
  const summary = useRef(null);
  const tabRefs = useRef({});

  const blocker = useBlocker(({ nextLocation }) => dirty && !nextLocation.pathname.startsWith('/admin/settings/'));

  const set = (k) => (val) => setDraft((d) => ({ ...d, [k]: val }));
  const setSeo = (k) => (val) => setDraft((d) => ({ ...d, seo: { ...d.seo, [k]: val } }));
  const setAvail = (k) => (val) => setDraft((d) => ({ ...d, availability: { ...d.availability, [k]: val } }));
  const patchSocial = (id, change) => setDraft((d) => ({ ...d, socials: d.socials.map((x) => (x.id === id ? { ...x, ...change } : x)) }));

  function validate(value = v) {
    const e = {};
    if (!value.name.trim()) e.name = 'Add the name shown in the header and footer.';
    if (value.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.email.trim())) e.email = 'Enter an address like name@example.com.';
    if (value.seo.url.trim() && !/^https?:\/\/[^\s/]+\/?$/i.test(value.seo.url.trim())) e.seoUrl = 'Use just the web address, like https://leevayle.com, with no page after it.';
    value.socials.forEach((x, i) => {
      if (!x.label.trim() && !x.url.trim()) return;
      if (!x.label.trim()) e[`s-${x.id}`] = `Link ${i + 1} needs a name, for example Instagram.`;
      else if (!safeHref(x.url)) e[`s-${x.id}`] = `Link ${i + 1} needs a full address like https://instagram.com/yourname.`;
    });
    return e;
  }

  // Once an error is shown it clears as soon as it is fixed. New errors only appear when you save or leave a field.
  useEffect(() => {
    setErrors((prev) => {
      if (!Object.keys(prev).length) return prev;
      const now = validate(v);
      return Object.fromEntries(Object.keys(prev).filter((k) => now[k]).map((k) => [k, now[k]]));
    });
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps

  const errorKeys = Object.keys(errors).filter((k) => errors[k]);
  const invalidTabs = new Set(errorKeys.map(tabOfError));

  const goTab = (id) => navigate(`/admin/settings/${id}`);

  function onTabKeys(e, index) {
    const last = tabs.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    goTab(tabs[next].id);
    tabRefs.current[tabs[next].id]?.focus(); // focus stays on the tab, it does not jump into the panel
  }

  // Jump from the summary to the field, switching tab first when the field is on another one.
  function jumpTo(key) {
    goTab(tabOfError(key));
    setTimeout(() => document.querySelector(`[data-field="${key}"]`)?.focus(), 60);
  }

  async function submit(ev) {
    ev.preventDefault();
    if (!dirty) return page.nothing();
    const found = validate();
    setErrors(found);
    const keys = Object.keys(found);
    if (keys.length) {
      if (!keys.some((k) => tabOfError(k) === tab)) goTab(tabOfError(keys[0]));
      setTimeout(() => summary.current?.focus(), 80);
      return;
    }
    await page.run(async () => {
      const clean = {
        ...v,
        name: v.name.trim(),
        email: v.email.trim(),
        rotatingWords: v.rotatingWords.map((w) => w.trim()).filter(Boolean),
        socials: v.socials.filter((x) => x.label.trim() && x.url.trim()),
        turnstileSiteKey: v.turnstileSiteKey.trim(),
        availability: { show: v.availability.show, text: v.availability.text.trim() || 'Available for new projects' },
        seo: { ...v.seo, url: v.seo.url.trim().replace(/\/+$/, ''), title: v.seo.title.trim(), description: v.seo.description.trim(), googleVerification: v.seo.googleVerification.trim(), bingVerification: v.seo.bingVerification.trim() },
      };
      await save((d) => { d.site = clean; });
      markSaved(clean);
      setDraft(clean);
    }, 'Settings saved.');
  }

  const marker = (t) => (invalidTabs.has(t.id) ? 'invalid' : changed(t.keys) ? 'dirty' : '');
  const markerText = { invalid: 'has errors to fix', dirty: 'has unsaved changes' };

  const serp = useMemo(() => {
    const title = (v.seo.title.trim() || `${v.name} · ${v.role}`).slice(0, 60);
    const description = v.seo.description.trim() || v.intro;
    const host = (v.seo.url.trim() || location.origin).replace(/^https?:\/\//, '').replace(/\/+$/, '');
    return { title, description: description.length > 160 ? `${description.slice(0, 157)}…` : description, host };
  }, [v.seo.title, v.seo.description, v.seo.url, v.name, v.role, v.intro]);

  if (!tab) return <Navigate to={`/admin/settings/${tabs[0]?.id || 'site'}`} replace />;
  const active = tabs.find((t) => t.id === tab);
  const formTab = active.form;

  return (
    <div className="settings">
      <div className="page-title">
        <div>
          <h1>Settings</h1>
          <p>{active.lead}</p>
        </div>
      </div>

      <div className="tabs-bar">
        <div className="tablist" role="tablist" aria-label="Settings sections">
          {tabs.map((t, i) => {
            const m = marker(t);
            return (
              <button
                key={t.id}
                ref={(el) => (tabRefs.current[t.id] = el)}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                className="tab"
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                data-marker={m || undefined}
                onClick={() => goTab(t.id)}
                onKeyDown={(e) => onTabKeys(e, i)}
              >
                <t.icon size={17} aria-hidden="true" />
                {t.label}
                {m && <span className="tab-mark" aria-hidden="true" />}
                {m && <span className="sr-only">, {markerText[m]}</span>}
              </button>
            );
          })}
        </div>
        {/* On a phone the tabs become a list, so nothing is cut off. */}
        <label className="tab-select">
          <span className="sr-only">Settings section</span>
          <select value={tab} onChange={(e) => goTab(e.target.value)}>
            {tabs.map((t) => {
              const m = marker(t);
              return <option key={t.id} value={t.id}>{t.label}{m === 'invalid' ? ' (needs attention)' : m === 'dirty' ? ' (unsaved)' : ''}</option>;
            })}
          </select>
        </label>
      </div>

      {errorKeys.length > 0 && (
        <div className="notice" data-kind="error" role="alert" tabIndex={-1} ref={summary}>
          <p><strong>Fix {errorKeys.length === 1 ? 'this field' : 'these fields'} to save</strong></p>
          <ul>
            {errorKeys.map((k) => (
              <li key={k}>
                <button type="button" className="linklike" onClick={() => jumpTo(k)}>
                  {FIELD_LABELS[k] || errors[k]} <span className="where">in {TABS.find((t) => t.id === tabOfError(k)).label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={submit} noValidate hidden={!formTab}>
        {/* All form tabs stay mounted, so nothing typed is lost when you switch. */}
        <section id="panel-site" role="tabpanel" aria-labelledby="tab-site" className="tab-panel" hidden={tab !== 'site'}>
          <section className="panel">
            <h2>Home page</h2>
            <Field label="Name" error={errors.name} hint="Shown in the header, the footer and your About page title.">
              {(p) => <input {...p} data-field="name" className="input" value={v.name} onChange={(e) => set('name')(e.target.value)} />}
            </Field>
            <Field label="Headline phrases" hint="One per line. The home page headline cycles through them.">
              {(p) => <textarea {...p} className="textarea" rows={4} value={v.rotatingWords.join('\n')} onChange={(e) => set('rotatingWords')(e.target.value.split('\n'))} />}
            </Field>
            <Field label="Introduction" hint="The short paragraph under the headline.">
              {(p) => <textarea {...p} className="textarea" rows={4} value={v.intro} onChange={(e) => set('intro')(e.target.value)} />}
            </Field>
            <Field label="Call to action" hint="The line above the Contact me button.">
              {(p) => <input {...p} className="input" value={v.ctaTitle} onChange={(e) => set('ctaTitle')(e.target.value)} />}
            </Field>
          </section>
          <section className="panel">
            <h2>Availability badge</h2>
            <p className="field-hint">A small badge above your headline that tells visitors you're taking on work.</p>
            <label className="check"><input type="checkbox" checked={v.availability.show} onChange={(e) => setAvail('show')(e.target.checked)} /> Show the badge on the home page</label>
            {v.availability.show && (
              <Field label="Badge text">
                {(p) => <input {...p} className="input" maxLength={80} value={v.availability.text} onChange={(e) => setAvail('text')(e.target.value)} />}
              </Field>
            )}
            <p className="avail-sample" aria-label="Badge preview" data-off={!v.availability.show}>
              <span className="avail"><span className="avail-dot" aria-hidden="true" />{v.availability.text || 'Available for new projects'}</span>
              {!v.availability.show && <span className="field-hint"> Hidden on your site.</span>}
            </p>
          </section>
        </section>

        <section id="panel-contact" role="tabpanel" aria-labelledby="tab-contact" className="tab-panel" hidden={tab !== 'contact'}>
          <section className="panel">
            <h2>Contact details</h2>
            <p className="field-hint">Shown on the Contact page. Empty fields are left out.</p>
            <Field label="Email" optional error={errors.email}>
              {(p) => <input {...p} data-field="email" className="input" type="email" value={v.email} onChange={(e) => set('email')(e.target.value)} />}
            </Field>
            <div className="two">
              <Field label="Phone" optional>
                {(p) => <input {...p} className="input" type="tel" value={v.phone} onChange={(e) => set('phone')(e.target.value)} />}
              </Field>
              <Field label="Location" optional>
                {(p) => <input {...p} className="input" value={v.location} onChange={(e) => set('location')(e.target.value)} />}
              </Field>
            </div>
          </section>
          <section className="panel">
            <h2>Social links</h2>
            <p className="field-hint">Shown in the site footer.</p>
            <datalist id="networks">{NETWORKS.map((n) => <option key={n} value={n} />)}</datalist>
            {v.socials.length === 0 && <p>No links yet. Add your profiles so visitors can find you.</p>}
            <ul className="repeat">
              {v.socials.map((x, i) => (
                <li key={x.id}>
                  <Field label={`Link ${i + 1} name`} className="narrow-select" error={errors[`s-${x.id}`]}>
                    {(p) => <input {...p} data-field={`s-${x.id}`} list="networks" className="input" value={x.label} onChange={(e) => patchSocial(x.id, { label: e.target.value })} />}
                  </Field>
                  <Field label="Address" className="grow">
                    {(p) => <input {...p} className="input" type="url" placeholder="https://" value={x.url} onChange={(e) => patchSocial(x.id, { url: e.target.value })} />}
                  </Field>
                  <button type="button" className="btn-a ghost" onClick={() => setDraft((d) => ({ ...d, socials: d.socials.filter((k) => k.id !== x.id) }))} aria-label={`Remove link ${x.label || i + 1}`}>Remove</button>
                </li>
              ))}
            </ul>
            <div><button type="button" className="btn-a secondary" onClick={() => setDraft((d) => ({ ...d, socials: [...d.socials, { id: uid(), label: '', url: '' }] }))}><Plus size={16} aria-hidden="true" /> Add link</button></div>
          </section>
          <section className="panel">
            <h2>Spam protection</h2>
            <p className="field-hint">Adds Cloudflare Turnstile (a free, privacy-friendly check) to your contact form. Create a widget in Cloudflare, paste its Site key here, and add its Secret key to your project as <code>TURNSTILE_SECRET</code>. Leave empty to turn it off.</p>
            <Field label="Turnstile site key" optional>
              {(p) => <input {...p} className="input" autoComplete="off" value={v.turnstileSiteKey} onChange={(e) => set('turnstileSiteKey')(e.target.value)} />}
            </Field>
          </section>
        </section>

        <section id="panel-search" role="tabpanel" aria-labelledby="tab-search" className="tab-panel" hidden={tab !== 'search'}>
          <section className="panel">
            <h2>Home page in search</h2>
            <Field label="Site address" optional error={errors.seoUrl} hint="Your final web address, for example https://leevayle.com. Used for the sitemap and for the links search engines list.">
              {(p) => <input {...p} data-field="seoUrl" className="input" type="url" placeholder="https://" value={v.seo.url} onChange={(e) => setSeo('url')(e.target.value)} />}
            </Field>
            <Field label="Title" optional hint={`${v.seo.title.length} of 60 characters. Leave empty to use the default.`}>
              {(p) => <input {...p} className="input" maxLength={90} value={v.seo.title} onChange={(e) => setSeo('title')(e.target.value)} />}
            </Field>
            <Field label="Description" optional hint={`${v.seo.description.length} of 160 characters. Shown under your title in results.`}>
              {(p) => <textarea {...p} className="textarea" rows={3} maxLength={300} value={v.seo.description} onChange={(e) => setSeo('description')(e.target.value)} />}
            </Field>
            <label className="check"><input type="checkbox" checked={v.seo.noindex} onChange={(e) => setSeo('noindex')(e.target.checked)} /> Hide my site from search engines</label>
            <p className="field-hint" style={{ marginTop: -8 }}>Turn this on while you are still building. Turn it off when you are ready to be found.</p>
          </section>
          <div className="stack">
            <section className="panel">
              <h2>What searchers see</h2>
              <div className="serp" aria-label="Preview of your Google result">
                <span className="serp-url">{serp.host}</span>
                <p className="serp-title">{serp.title}</p>
                <p className="serp-desc">{serp.description}</p>
              </div>
              <p className="field-hint">Search engines read <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer">/sitemap.xml</a> and <a href="/robots.txt" target="_blank" rel="noopener noreferrer">/robots.txt</a>. Readers can follow your Journal at <a href="/rss.xml" target="_blank" rel="noopener noreferrer">/rss.xml</a>. They update by themselves.</p>
            </section>
            <section className="panel">
              <h2>Sharing and verification</h2>
              <ImageField label="Share image" optional value={v.seo.image} onChange={setSeo('image')} hint="The picture shown when your site is shared. 1200 by 630 pixels works best." />
              <div className="two">
                <Field label="Google Search Console code" optional hint="Only the code from the verification tag.">
                  {(p) => <input {...p} className="input" value={v.seo.googleVerification} onChange={(e) => setSeo('googleVerification')(e.target.value)} />}
                </Field>
                <Field label="Bing Webmaster code" optional>
                  {(p) => <input {...p} className="input" value={v.seo.bingVerification} onChange={(e) => setSeo('bingVerification')(e.target.value)} />}
                </Field>
              </div>
            </section>
          </div>
        </section>

        {page.fail && (
          <div className="notice" data-kind="error" role="alert"><p><strong>Not saved.</strong> {page.fail} Your changes are still on this page.</p></div>
        )}
        {formTab && <SaveBar dirty={dirty} busy={page.busy} saved={page.saved} onDiscard={() => { discard(); setErrors({}); }} />}
      </form>

      {tab === 'security' && (
        <section id="panel-security" role="tabpanel" aria-labelledby="tab-security" className="tab-panel">
          <SessionsPanel />
          <section className="panel">
            <h2>Password and access</h2>
            <p>Your password lives in Cloudflare, not in this page, so it can't be read or changed from here.</p>
            <ul className="plain-list">
              <li>To change it, update <code>ADMIN_PASSWORD</code> under your Pages project's Variables and Secrets, redeploy, then use <strong>Sign out everywhere</strong> above.</li>
              <li>Use at least 12 characters. A long passphrase is best.</li>
              <li>For the strongest protection, put <code>/admin</code> behind Cloudflare Access and turn on 2FA for Cloudflare and GitHub. SECURITY.md in your repository has the steps.</li>
            </ul>
          </section>

        </section>
      )}
      {tab === 'team' && (
        <section id="panel-team" role="tabpanel" aria-labelledby="tab-team" className="tab-panel">
          <TeamPanel />
        </section>
      )}
      {tab === 'backup' && (
        <section id="panel-backup" role="tabpanel" aria-labelledby="tab-backup" className="tab-panel">
          <BackupPanel />
        </section>
      )}

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      >
        <p>Your settings have changes that haven't been saved. If you leave now they will be lost.</p>
      </ConfirmDialog>
    </div>
  );
}

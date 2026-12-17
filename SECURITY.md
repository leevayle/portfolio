# Security checklist

No website can be made impossible to hack, and nobody can honestly promise that. This project does the following to make attacks fail early, limit the damage and make recovery quick. The first half is already built into the code. The second half are **settings you switch on in your Cloudflare and GitHub dashboards**, and they matter just as much.

## Already built in

- **Sign-in:** the admin refuses to start unless `ADMIN_PASSWORD` is 12+ characters and `AUTH_SECRET` is 24+ characters. Passwords are compared in constant time. Cookies are HttpOnly, Secure and SameSite=Strict.
- **Revocable sessions:** every sign-in is a record you can see and sign out under Settings, Active sessions.
- **Forged requests blocked:** every change to the admin must come from your own site (Origin check). Request sizes are checked before they are read.
- **Saves are validated on the server:** unknown sections, script links, plain-http images and oversized text are rejected, so a bug or a stolen session can't write something that breaks the public site.
- **Content is sanitized when shown:** post HTML is cleaned, only colour and alignment styles survive, embeds are limited to YouTube and Vimeo, and uploaded videos must come from your own site.
- **Uploads are checked by their real contents,** not their file name. SVG files are not accepted.
- **Strict security headers:** a Content Security Policy (only your own scripts, no inline scripts, no framing by other sites), HSTS, `nosniff`, a referrer policy and a permissions policy.
- **Public write paths are guarded:** the contact form needs a same-site request, a hidden-field trap, a minimum fill time, and optional Cloudflare Turnstile.
- **Unpublished work never leaks:** drafts and unpublished edits are stripped from every public response.
- **Backups:** a daily copy for 30 days, plus download and restore under Settings.
- **Dependencies:** `npm audit` runs on every push and every week, and Dependabot opens update pull requests.

## Team access

- Each person has their own email and password and a role. The server checks the role on every request, so a person can't reach another area by typing its address, and a Journal-only member who sends a save containing site settings has the extra parts ignored.
- Changing someone's role, suspending them, resetting their password or removing them signs them out everywhere straight away.
- Team passwords are salted (a different random value per person) and need 12+ characters. You can't be locked out by your team: the owner account signs in with the Cloudflare password and can't be removed or demoted.
- The audit log (bottom of Analytics, **See all** for the full list) shows who signed in, published, deleted or changed something.

## Why the login has no lock-out counter

A counter would need a storage write for every wrong guess, and anyone on the internet can make wrong guesses. That would let an attacker use up your free daily storage and lock *you* out. Guessing is stopped at Cloudflare's edge instead, using steps 1 and 2 below.

## Do these in Cloudflare (about 30 minutes, free)

1. **Protect the admin with Cloudflare Access.** Zero Trust, Access, Applications, Add an application, Self-hosted. Add two paths on your domain: `/admin*` and `/api/admin*`. Create an Allow policy for your email address only and use One-time PIN (or Google) as the login method, with MFA if offered. Attackers then can't even reach your login page. Also turn on the Access policy for Pages preview deployments (Pages project, Settings, General, Enable access policy). Check Cloudflare's pricing page for the current free-plan limits.
2. **Add a rate-limit rule.** Security, WAF, Rate limiting rules, Create rule. Expression: `(http.request.method eq "POST" and http.request.uri.path in {"/api/login" "/api/contact"})`. Count per IP address, then Block. Use the strictest window your plan allows (for example 5 requests per 10 seconds).
3. **Turn on Bot Fight Mode** (Security, Bots). If you are ever under attack, use Security, Settings, Security level, **I'm Under Attack** until it stops.
4. **Add Turnstile to the contact form.** Turnstile, Add widget, enter your domain. Paste the **Site key** into Admin, Settings, Spam protection. In your Pages project add the **Secret key** as a secret called `TURNSTILE_SECRET`, then redeploy.
5. **Use a separate KV namespace for previews.** Pages project, Settings, Bindings: add `PORTFOLIO` for the Preview environment pointing at a second namespace, so test deployments can never touch your live content.
6. **Set up email alerts for contact messages (optional).** Create a free Resend account, add `RESEND_API_KEY` and `NOTIFY_EMAIL` (your address) as secrets. `NOTIFY_FROM` is optional (it defaults to Resend's test sender, which only emails the account owner).
7. **Watch your quotas.** Cloudflare already absorbs network-level floods for free. What can actually take a free-plan site down is using up the daily Function and storage allowances. The code keeps usage low (static files never run Functions, public pages are cached for 30 seconds, autosave is paced, the inbox is checked every 5 minutes). If the site ever gets steady traffic, the Workers Paid plan (about $5 a month) removes the daily limits.

## Do these on your accounts

- **Turn on 2FA, ideally passkeys or a hardware key, for both GitHub and Cloudflare.** Anyone who can push to your repository controls your live site, so account takeover is the most likely real attack.
- **GitHub:** Settings, Branches, protect `main` (require a pull request and the CI check). Settings, Code security: enable Dependabot alerts and secret scanning. Consider making the repository private. Cloudflare Pages can still deploy it.
- **Use a long passphrase** for `ADMIN_PASSWORD` and a different random value for `AUTH_SECRET`, stored in a password manager.

## If you think someone got in

1. Admin, Settings, Active sessions, **Sign out everywhere** (or change `AUTH_SECRET` in Cloudflare, which signs everyone out).
2. Change `ADMIN_PASSWORD` and redeploy.
3. Review your content and, if needed, restore a daily copy under Settings, Backup and restore.
4. Check GitHub's security log and Cloudflare's audit log, and change those account passwords too.

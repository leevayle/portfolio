# Leevayle portfolio

A React portfolio with a built-in admin. Visitors see the public site. You sign in at `/admin` to add projects and photos, edit services, write posts, read contact messages and change your details. Everything runs on Cloudflare Pages, so there is no separate server to pay for or maintain.

- **Public site:** Home, About, Portfolio (with filters), project pages, Journal (appears once you publish a post), Contact. Light and dark theme switch in the header.
- **Admin (`/admin`):** Overview, Projects, Services, About, CV, Journal, Messages, Media, Settings.
- **Stack:** Vite + React, Cloudflare Pages Functions (`functions/`), Cloudflare KV for content and images.

## Deploy to Cloudflare Pages

1. **Push to GitHub.** Create a repository, then from this folder:
   ```
   git init
   git add .
   git commit -m "Portfolio"
   git branch -M main
   git remote add origin https://github.com/YOUR-USER/YOUR-REPO.git
   git push -u origin main
   ```
2. **Create the Pages project.** In the Cloudflare dashboard go to Workers & Pages, Create, Pages, Connect to Git, and pick the repository. Use these build settings:
   - Framework preset: None (or Vite)
   - Build command: `npm run build`
   - Build output directory: `dist`
3. **Create a KV namespace.** Workers & Pages, KV, Create a namespace. Name it `portfolio`.
4. **Connect the admin.** Open your Pages project, Settings:
   - Bindings, Add, KV namespace. Variable name must be exactly `PORTFOLIO`. Choose the namespace from step 3. Add it for Production (and Preview if you use previews).
   - Variables and Secrets, Add (type Secret):
     - `ADMIN_PASSWORD`: the password you will sign in with. **At least 12 characters.**
     - `AUTH_SECRET`: a long random string. **At least 24 characters, and different from the password.** It signs your login session. The admin refuses to start if either is missing or too short.
   - Optional extras (see SECURITY.md): `TURNSTILE_SECRET`, `RESEND_API_KEY`, `NOTIFY_EMAIL`, `NOTIFY_FROM`, `SITE_URL`.
5. **Redeploy.** Bindings and variables only apply to new deployments. Deployments, the latest one, Retry deployment (or push any commit)..
6. **Sign in** at `https://your-site.pages.dev/admin`.

Until step 4 is done the public site still works, using the built-in starter content. Only the admin and the contact form need the KV binding.

## Keeping it secure

Read **SECURITY.md** once after your first deploy. It lists what the code already protects and the free Cloudflare and GitHub settings to switch on (Access in front of the admin, a rate-limit rule, Turnstile, 2FA). Those dashboard steps are what make the biggest difference.

## Using the admin

- **Projects:** add a cover image and optional extra images, a description, client, year and link. Reorder with the arrows. Status Draft hides an item from the public site.
- **Services:** same idea. Services appear in the Core services section.
- **Journal:** posts open in a full-page editor. Your writing **autosaves as a draft** a couple of seconds after you stop typing. **Save draft** (Ctrl S, or ⌘ S on Mac) keeps it private; **Publish** (Ctrl Alt P, or ⌘ ⌥ P) makes it live. Editing an already published post saves your changes as a draft too, so visitors keep seeing the published version until you press **Publish changes**. Markdown works as you type (`**bold**`, `*italic*`, `## heading`, `- list`, `> quote`) and pasted markdown is converted. The toolbar has headings, bold, italic, underline, strikethrough, inline code, text colour, highlight, alignment, bulleted and numbered lists, quotes, code blocks, divider lines and links. Add images from your library or by upload (with a description and a size), and videos either by pasting a YouTube or Vimeo link or by uploading an MP4 or WebM clip up to 20 MB. **Preview** opens a pop-up showing the post on the real site, switchable between Desktop and Mobile and between Light and Dark, before you publish. Set the status to Draft to keep a post hidden. Old plain-text posts open in the editor as normal paragraphs. The Journal link shows in the site menu once one post is Published.
- **About:** photo, bio, skill bars and work experience. Empty sections stay off the site.
- **Settings:** your name, the rotating headline phrases, contact details, social links, search and sharing settings, and **Active sessions**: every device signed in to the admin, with a button to sign out any one of them, all the others, or everywhere. Revoking can take up to a minute to reach every Cloudflare location.
- **Overview:** a dashboard with unread messages, counts for projects, posts, services, CVs and images, what needs attention, a setup checklist, search visibility checks, storage and sessions.
- **CV:** add one CV per area, for example Digital marketing and Software development, and upload a PDF or Word file for each. Visitors see a **Download CV** button on the home and About pages. Hovering it (or tapping on a phone) opens a menu where they pick a CV and press Download. With only one published CV the button downloads it directly. A version with no file, or set to Draft, is not shown and its file cannot be fetched. Replacing a file deletes the old one. Files can be up to 10 MB.
- **Messages:** what visitors send from the contact form, kept for a year. The Messages link shows a red bubble with the number of unread messages, which also appears in the browser tab title. It refreshes every minute.
- **Media:** every uploaded image. Images that are in use cannot be deleted.
- **Settings** has its own address for every tab: `/admin/settings/site`, `/contact`, `/search`, `/security`, `/team` and `/backup`. Bookmark or share the one you use most.
- **Team** (Settings, Team): add people with a name, email, role and password (use Generate for a strong one; the details are shown once so you can copy them). Change a role, reset a password, suspend or remove someone at any time, and they are signed out immediately. Roles are enforced on the server, not just hidden in the menu:

  | Role | Can use |
  |---|---|
  | Journal / posts | Journal posts, and uploading pictures and videos for them. Nothing else. |
  | Site content | Projects, services, About, CVs and media. |
  | Messages | The inbox and replies. Nothing else. |
  | Admin | Everything except team, security sessions and backups. Cannot clear analytics. |
  | Superadmin / Owner | Everything. The owner signs in with the Cloudflare password. |

  Everyone can change their own password from **Your account** (click your name at the top of the sidebar). Team passwords are salted and need at least 12 characters.
- **Audit log:** the bottom of Analytics shows the 5 newest entries, and **See all** opens the full list (the latest 300). It records sign-ins, publishing, unpublishing, deleting, settings changes, restores, team changes and session sign-outs: who, what and when. Autosaves and drafts aren't logged, so it stays readable and cheap.
- Deleting a project, service or post can be undone from the message that appears for 10 seconds.
- Changes appear on the public site within about 20 seconds.

Text colours are saved with the post. Pick mid-tone colours so they read well in both the light and dark themes (the preview lets you check both). Posts are cleaned before they are shown, so scripts and unknown embeds are removed, and only YouTube and Vimeo players are allowed.

Photos you upload are resized in your browser to at most 2000 px on the long side, so pages stay fast. Each upload must be under 8 MB.

## Starter content to replace

The six sample projects use the stock images from the original template. Replace them with your own work under Projects. The services, categories and skills are the template's, ready to edit. Experience, email, phone, location and social links start empty.

## Getting found on Google

The site already does the technical work for you. Each page gets its own title, description, social preview card and structured data from the server, `sitemap.xml`, `robots.txt` and `rss.xml` are generated from your content, and missing pages return a proper 404. What's left is a short checklist for you:

1. **Use your own domain.** In Cloudflare, open your Pages project, Custom domains, and add one (for example `leevayle.com`). Then in the admin go to Settings, Search and sharing, and enter it as the Site address. Without this, links point at your `pages.dev` address.
2. **Fill in Settings, Search and sharing.** Write a home page description (up to 160 characters) and add a share image (1200 by 630 pixels).
3. **Add the site to Google Search Console** (search.google.com/search-console). Choose URL prefix, then HTML tag. Copy only the `content` value into Settings, Google Search Console code, save, and press Verify.
4. **Submit your sitemap.** In Search Console, Sitemaps, enter `sitemap.xml`. Do the same at Bing Webmaster Tools (bing.com/webmasters), where you can import from Search Console.
5. **Ask Google to look at your best pages.** In Search Console, paste a post address into the top bar and press Request indexing. New posts are usually found within days.
6. **Make sure "Hide my site from search engines" is off** in Settings, Search and sharing.

Writing posts that rank:

- Use a clear title of 20 to 60 characters that contains the phrase people would search for, such as "How to build a brand identity for a small business".
- Write the Search description yourself (70 to 160 characters). It is the text shown under your title in results. The editor shows a live preview and a checklist.
- Use `##` headings to structure the post. The title is the main heading, so don't add another.
- Add a description to every image (it also helps people using screen readers).
- Aim for 300 words or more, link to your own projects and other posts, and keep the post's web address short and readable.
- Share each post on your social profiles. Links from other sites are the strongest signal.
- Check how a link will look when shared with the debuggers from Facebook, LinkedIn and X.

Results take weeks, not hours. Search Console, Performance shows what people searched to find you. Switch on Cloudflare Web Analytics (free, no cookies) in your Cloudflare dashboard to see visits.

## Run it locally

```
npm install
npm run dev          # public site only, uses starter content
```

To test the admin locally, copy `.dev.vars.example` to `.dev.vars`, then:

```
npm run dev:full     # builds, then runs Pages Functions + KV at http://localhost:8788
npm test             # unit tests
npm run check        # tests, build and a dependency security audit (this also runs on GitHub)
```

## Backups

Settings, Backup and restore downloads everything you've written as one file and can restore from it or from the automatic daily copies (kept 30 days). Images, CV files and videos are stored separately. Settings, Media lists unused videos and CV files so you can delete them.

## Project layout

```
functions/api/        backend (login, content, media, contact, messages)
src/site/             public pages (CV menu is in parts.jsx)
src/admin/            admin screens
src/data/defaultContent.js   starter content
src/styles/           base.css (colours, light/dark), site.css, admin.css
public/               static files and sample images
```

## Notes

- Uploaded videos are stored in KV like images, so keep them short. Use a YouTube or Vimeo embed for anything long.
- Optional: set an environment variable `SITE_URL` (for example `https://leevayle.com`) in Cloudflare if you'd rather not set the Site address in the admin. The admin setting wins when both exist.
- **Free-plan budget.** Cloudflare's free plan allows 100,000 Function requests, 100,000 storage reads and **1,000 storage writes, lists and deletes** a day. The app is built to stay far below that:
  - Static files never run Functions, and every public page already contains its own data, so a visit is one request instead of three.
  - Visit statistics are sent once per visit (when the visitor leaves), skip crawlers, count each page once per visit, and stop recording after 120 visits a day so they can never use up the writes your admin needs. For exact traffic numbers switch on Cloudflare Web Analytics (free, no code).
  - Saving something identical writes nothing. Autosave waits for a pause and runs at most every 20 seconds. The audit log only writes for real events. Backups write once a day.
  - The inbox is checked every 5 minutes (only while the tab is visible), and the media list is remembered for 10 minutes.
  - If you ever see "storage is busy" it means a daily limit was reached. It resets at 00:00 UTC.
- Static files (`/assets`, `/images`) are excluded from Functions in `public/_routes.json`, so they are free and unmetered; only pages and the API run Functions. If you add a new folder of static files, add it to that file's `exclude` list.
- Fonts and images are always built as real files (never embedded), because the Content Security Policy only allows files from your own site.
- Public pages are cached for 30 seconds, so changes can take up to about a minute to appear everywhere.
- The session cookie is HttpOnly and lasts 7 days. Changing `AUTH_SECRET` signs everyone out.
- To change the colours, edit the variables at the top of `src/styles/base.css`. The dark theme has its own set.

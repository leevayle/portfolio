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
     - `ADMIN_PASSWORD`: the password you will sign in with.
     - `AUTH_SECRET`: a long random string (30+ characters). It signs your login session.
5. **Redeploy.** Bindings and variables only apply to new deployments. Deployments, the latest one, Retry deployment (or push any commit).
6. **Sign in** at `https://your-site.pages.dev/admin`.

Until step 4 is done the public site still works, using the built-in starter content. Only the admin and the contact form need the KV binding..

## Using the admin

- **Projects:** add a cover image and optional extra images, a description, client, year and link. Reorder with the arrows. Status Draft hides an item from the public site.
- **Services, Journal:** same idea. Services appear in the Core services section. The Journal link shows in the menu once one post is Published.
- **About:** photo, bio, skill bars and work experience. Empty sections stay off the site.
- **Settings:** your name, the rotating headline phrases, contact details and social links.
- **CV:** add one CV per area, for example Digital marketing and Software development, and upload a PDF or Word file for each. Visitors see a **Download CV** button on the home and About pages. Hovering it (or tapping on a phone) opens a menu where they pick a CV and press Download. With only one published CV the button downloads it directly. A version with no file, or set to Draft, is not shown and its file cannot be fetched. Replacing a file deletes the old one. Files can be up to 10 MB.
- **Messages:** what visitors send from the contact form, kept for a year.
- **Media:** every uploaded image. Images that are in use cannot be deleted.
- Deleting a project, service or post can be undone from the message that appears for 10 seconds.
- Changes appear on the public site within about 20 seconds.

Photos you upload are resized in your browser to at most 2000 px on the long side, so pages stay fast. Each upload must be under 8 MB.

## Starter content to replace

The six sample projects use the stock images from the original template. Replace them with your own work under Projects. The services, categories and skills are the template's, ready to edit. Experience, email, phone, location and social links start empty.

## Run it locally

```
npm install
npm run dev          # public site only, uses starter content
```

To test the admin locally, copy `.dev.vars.example` to `.dev.vars`, then:

```
npm run dev:full     # builds, then runs Pages Functions + KV at http://localhost:8788
```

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

- Free-plan KV allows 1,000 writes a day. Every save in the admin is one write, and each image upload is one write.
- The session cookie is HttpOnly and lasts 7 days. Changing `AUTH_SECRET` signs everyone out.
- To change the colours, edit the variables at the top of `src/styles/base.css`. The dark theme has its own set.

# Leonard Ho Portfolio

A modern static portfolio for Leonard Ho: Java developer, film photographer, and travel-gallery maker.

## Preview

Run a local server from this folder so the Three.js modules and model load correctly:

```sh
python3 -m http.server 5174 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:5174/`.

## Public pages

- `index.html` is the chooser: Work on the left, About Me on the right. Hover-capable desktops use `assets/models/leonard-portrait.glb`. Phones play the silent 60 fps `leonard-idle.mp4` loop after the greeting, without loading Three.js. Reduced motion, data saver and blocked playback retain the still WebP.
- On direct visits and reloads, `js/greeting.js` plays the silent `assets/models/leonard-wave.mp4` and settles it into the portrait. Tap, click or press a key to skip. Internal returns, section links, reduced motion and data saver bypass the clip. Refresh the homepage to preview it again.
- `js/page-pull.js` passes the portrait's position to the selected page for one navigation. The destination slides in with `leonard-pull-work.mp4` or `leonard-pull-about.mp4`. The handle positions in the script are measured from those 60 fps clips. Check both sides if changing the renders. Direct links, history navigation, reduced motion and data saver skip the pull.
- `work.html` includes the ReefRadar movie, Watseng Travel screenshot preview, ESP site and preview, developer profile, About with education, and Contact. Preview images are in `assets/projects/`.
- `about.html` introduces Leonard outside work. The diving photo uses responsive copies of IMG_1973.JPG in `assets/entry/`. The featured frames link to the Vietnam and Japan albums. Add future interests as sections before Contact.
- `photography.html` is Film Diaries. It displays six albums per page, a list view, Random Frame, About with camera details, and Contact.
- `album.html?album=album-id` retains album URLs. Add a one-based frame number to open a particular picture, e.g. `album.html?album=japan23&frame=10`. The album opens in single-frame view; the grid and 3D preview are optional. The original local gallery pages remain intact.
- Old homepage bookmarks for Work, About and Photography forward to their respective pages. Contact bookmarks open the contact section on Work.

## Supabase Album CMS

Use the existing admin to publish and manage albums. The gallery loads published collections via `js/cms-albums.js` and keeps the local entries in `js/portfolio-data.js` as a fallback. Supabase entries take priority for matching slugs. The grid uses lightweight previews; opening a frame loads its original.

- Admin login: `admin-login.html`
- Authenticated upload/manage admin: `admin.html`
- Supabase browser config: `js/cms-config.js`
- Supabase schema: `supabase/schema.sql`
- Setup and migration notes: `docs/supabase-cms.md`
- Audit existing albums: `node tools/audit-existing-albums.mjs`
- Export a dry-run migration payload: `node tools/export-local-albums-for-supabase.mjs`
- Migrate local albums to Supabase: `node tools/migrate-local-albums-to-supabase.mjs --apply`

Do not bulk-upload or move existing full-resolution photos until the audit output has been reviewed.

Delete controls in `admin.html` only apply to Supabase-managed albums and photos. Existing local image folders are not shown in the delete panel.

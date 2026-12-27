# Out of Pocket Gallery 2026

A shared photography gallery built with React, GSAP, Three.js, Netlify Functions and site-wide Netlify Blobs. Visitors can browse and contribute photos and create their own moments and captions. Published photos are available to other visitors.

## Deploy to Netlify

1. Put this project in a Git repository and import it into Netlify. If it is inside a larger repository, set the base directory to this project folder.
2. Netlify reads `netlify.toml`. The build command installs dependencies and builds with the pnpm version pinned in `package.json`, the publish directory is `dist`, and the functions directory is `netlify/functions`.
3. In Netlify environment variables, set `GALLERY_ADMIN_KEY` to a long, unique studio key available to Functions. Redeploy after setting it. Keep the key private.
4. Open the deployed site. **Contribute** publishes photos immediately. **Edit gallery** in the footer lets anyone edit captions, names and moments. Deleting needs the key.

Deploy the project through Netlify's build pipeline so the Function is included. Uploading only `dist` as a static site will not deploy the backend.

The Function uses the site-wide `out-of-pocket-gallery-v1` Blobs store, so new production deploys retain uploads. Deploy previews can share the site-wide store. Use a separate Netlify project for testing if you need isolated data.

## Upload limits and visibility

Uploads are public immediately. Each image may be up to 4 MB. The browser makes a smaller JPEG copy of larger photos before sending them; GIFs over the limit are refused. Supported formats are JPEG, PNG, WebP, GIF and AVIF. The per-file limit leaves room for Netlify Function request overhead. Multiple images are sent one at a time. Captions and custom moments are stored centrally as well.

Anyone with the link can contribute. Files are stored as sent, so they can include the location where they were taken. A deleted photo can stay in caches for up to an hour. Anyone with the link can also edit. Deleting requires the configured key. Consider moderation and usage limits before opening the gallery to a large public audience.

## Local development

Use Node.js 22.12 or newer and pnpm. Run `pnpm install`, then `pnpm dev`. Open the URL printed by Vite. The local API uses `.gallery-dev-data` on disk, shared by browsers visiting that server. The default local studio key is `local-gallery-studio`. Override it with `GALLERY_ADMIN_KEY` in a local `.env` file. The default is for development only.

The deployed Function uses Netlify Blobs. The local file adapter is not included in the production runtime. Set `GALLERY_DEV_DIR` to change the local data directory.

## Older browser-only photos

Use **Contribute → Import photos from this browser**, review the previews and save to publish. This looks for images in any IndexedDB database, because the earlier archive's exact layout is not recorded. It can read them only from the same browser and website origin. If the old photos are on a different address, open the old site to access them or reselect the original files on the new site. Importing never publishes automatically.

## Tests

Run `pnpm build` and `pnpm test:persistence`. The latter requires Chrome or Chromium. Set `CHROME_PATH` if needed. It uses isolated browser profiles and a temporary local storage directory, and checks cross-browser uploads, captions, custom moments, editing, deletion and server restart. It exercises the shared API with the local adapter. A deployed Netlify site is needed to verify the live Blobs integration.

## Project structure

- `netlify/functions/gallery.mjs` connects the Function to Netlify Blobs.
- `server/gallery-api.js` implements the shared gallery API.
- `server/file-store.js` provides local development storage.
- `src/sharedGalleryStore.js` and `src/usePhotoArchive.js` connect React to the API.
- `src/App.jsx`, `src/Contribute.jsx`, `src/Studio.jsx` and `src/Viewer.jsx` are the interface.
- `src/printTable.js` draws the Three.js prints at the top of the page.
- `src/prepareImage.js` checks photos and shrinks those over the limit.
- `src/galleryStore.js` remains for importing older browser data.
- `src/motion.js` and `src/style.css` contain the gallery motion and styling.

Netlify references: https://docs.netlify.com/build/data-and-storage/netlify-blobs/ and https://docs.netlify.com/build/functions/get-started/

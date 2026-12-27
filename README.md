# Out of Pocket Gallery 2026

A shared photography gallery. Anyone with the link can view, upload and edit photographs, and everyone sees the same gallery. Deleting needs the owner passcode.

## Put it online (Netlify)

Run these from this folder with Node.js 20.19+ or 22.12+:

    npm install -g pnpm netlify-cli
    pnpm install
    netlify login
    netlify init          # choose "Create & configure a new project"; if asked about Git, use `netlify sites:create` then `netlify link`
    netlify env:set OWNER_PASSCODE "choose-a-long-secret"
    netlify deploy --build --prod

The last command prints the link to share. Do not use drag-and-drop upload: it publishes the page without the backend.

If you change the passcode, deploy again.

## Run on your computer

    pnpm install
    OWNER_PASSCODE=test-pass pnpm dev          # PowerShell: $env:OWNER_PASSCODE="test-pass"; pnpm dev

Local photos are stored separately from the online gallery. `pnpm test:sharing` checks two visitors against a dev server on port 5189.

## How it works

- `netlify/functions/` is the API; `netlify/lib/gallery.mjs` holds the logic.
- Photos are kept in Netlify Blobs. Deleted or replaced pictures are hidden, not erased.
- The browser shrinks each picture before upload, which also removes camera location data.
- Other visitors' changes appear within 30 seconds or on reload.

## Good to know

There are no accounts. Anyone who gets the link can add or change photographs, so share it only with people you trust. Uploads and edits are rate limited. Hosting usage counts against your Netlify plan's limits.

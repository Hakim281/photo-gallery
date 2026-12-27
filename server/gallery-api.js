import {createHash, randomUUID, timingSafeEqual} from 'node:crypto';

// Storage contract, implemented by netlify/functions/gallery.mjs and server/file-store.js:
//   getJSON(key), setJSON(key, value), getBytes(key), setBytes(key, bytes), delete(key), list(prefix)
//
// Every photo and moment is its own object, so two people publishing at once
// never overwrite each other's entry in a shared index.

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 64 * 1024;
const LIMITS = {caption: 280, by: 60, title: 60, note: 200};
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}
  });

// The declared type is ignored: only bytes that look like a supported image are stored.
export function sniffImage(bytes) {
  const ascii = (from, to) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && ascii(1, 8) === 'PNG\r\n\x1a\n') return 'image/png';
  if (/^GIF8[79]a$/.test(ascii(0, 6))) return 'image/gif';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (ascii(4, 8) === 'ftyp' && /avi[fs]/.test(ascii(8, 32))) return 'image/avif';
  return null;
}

function text(value, field, required = false) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (required && !clean) throw new ApiError(400, `Add a ${field}.`);
  if (clean.length > LIMITS[field]) throw new ApiError(400, `Keep the ${field} under ${LIMITS[field]} characters.`);
  return clean;
}

function idParam(value) {
  if (!ID.test(value || '')) throw new ApiError(404, 'Not found.');
  return value;
}

function dimension(value) {
  const n = Math.round(Number(value));
  return n > 0 && n <= 50000 ? n : null;
}

async function readJSON(request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') throw new ApiError(400, 'The request could not be read.');
  return body;
}

async function readAll(storage, prefix) {
  const keys = await storage.list(prefix);
  const items = [];
  for (let i = 0; i < keys.length; i += 25) {
    items.push(...(await Promise.all(keys.slice(i, i + 25).map(key => storage.getJSON(key)))));
  }
  return items.filter(Boolean); // an item can be deleted between list and read
}

export function createGalleryHandler({getStorage, getAdminKey}) {
  function requireStudio(request) {
    const expected = getAdminKey();
    if (!expected) throw new ApiError(503, 'The studio is off until GALLERY_ADMIN_KEY is set for this site.');
    const digest = value => createHash('sha256').update(value).digest();
    if (!timingSafeEqual(digest(request.headers.get('x-gallery-key') || ''), digest(expected))) {
      throw new ApiError(401, 'That studio key is not right.');
    }
  }

  async function resolveMoment(storage, value) {
    if (!value) return null;
    if (!ID.test(value) || !(await storage.getJSON(`moments/${value}`))) {
      throw new ApiError(400, 'That moment no longer exists. Pick another one.');
    }
    return value;
  }

  async function read(url, storage) {
    if (url.searchParams.has('image')) {
      const id = idParam(url.searchParams.get('image'));
      const photo = await storage.getJSON(`photos/${id}`);
      const bytes = photo && (await storage.getBytes(`images/${id}`));
      if (!bytes) throw new ApiError(404, 'Not found.');
      return new Response(bytes, {
        headers: {
          'content-type': photo.type,
          'x-content-type-options': 'nosniff',
          // Kept to an hour so deleted photos do not linger in caches.
          'cache-control': 'public, max-age=3600'
        }
      });
    }
    const [photos, moments] = await Promise.all([readAll(storage, 'photos/'), readAll(storage, 'moments/')]);
    photos.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    moments.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return json({photos, moments});
  }

  async function publishPhoto(request, storage) {
    if (Number(request.headers.get('content-length')) > MAX_REQUEST_BYTES) {
      throw new ApiError(413, 'Each photo can be up to 4 MB.');
    }
    const form = await request.formData().catch(() => null);
    const file = form?.get('image');
    if (!file || typeof file === 'string') throw new ApiError(400, 'Choose a photo first.');
    if (file.size > MAX_IMAGE_BYTES) throw new ApiError(413, 'Each photo can be up to 4 MB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImage(bytes);
    if (!type) throw new ApiError(415, 'Use a JPEG, PNG, WebP, GIF or AVIF image.');
    const photo = {
      id: randomUUID(),
      caption: text(form.get('caption'), 'caption'),
      by: text(form.get('by'), 'by'),
      momentId: await resolveMoment(storage, form.get('momentId')),
      width: dimension(form.get('width')),
      height: dimension(form.get('height')),
      type,
      createdAt: new Date().toISOString()
    };
    // Image first: a failure halfway leaves an unseen file, not a broken photo.
    await storage.setBytes(`images/${photo.id}`, bytes);
    await storage.setJSON(`photos/${photo.id}`, photo);
    return json({photo}, 201);
  }

  async function createMoment(request, storage) {
    const body = await readJSON(request);
    const moment = {
      id: randomUUID(),
      title: text(body.title, 'title', true),
      note: text(body.note, 'note'),
      createdAt: new Date().toISOString()
    };
    await storage.setJSON(`moments/${moment.id}`, moment);
    return json({moment}, 201);
  }

  async function edit(url, request, storage) {
    const body = await readJSON(request);
    if (url.searchParams.has('photo')) {
      const key = `photos/${idParam(url.searchParams.get('photo'))}`;
      const photo = await storage.getJSON(key);
      if (!photo) throw new ApiError(404, 'That photo has already been deleted.');
      if ('caption' in body) photo.caption = text(body.caption, 'caption');
      if ('by' in body) photo.by = text(body.by, 'by');
      if ('momentId' in body) photo.momentId = await resolveMoment(storage, body.momentId);
      await storage.setJSON(key, photo);
      return json({photo});
    }
    const key = `moments/${idParam(url.searchParams.get('moment'))}`;
    const moment = await storage.getJSON(key);
    if (!moment) throw new ApiError(404, 'That moment has already been deleted.');
    if ('title' in body) moment.title = text(body.title, 'title', true);
    if ('note' in body) moment.note = text(body.note, 'note');
    await storage.setJSON(key, moment);
    return json({moment});
  }

  async function remove(url, storage) {
    if (url.searchParams.has('photo')) {
      const id = idParam(url.searchParams.get('photo'));
      await storage.delete(`photos/${id}`);
      await storage.delete(`images/${id}`);
    } else {
      // Photos in a deleted moment stay; the gallery shows them without one.
      await storage.delete(`moments/${idParam(url.searchParams.get('moment'))}`);
    }
    return json({ok: true});
  }

  return async function handle(request) {
    try {
      const url = new URL(request.url);
      const {method} = request;
      if (method === 'GET' || method === 'HEAD') return await read(url, getStorage());
      if (method === 'POST') {
        const action = url.searchParams.get('action');
        if (action === 'photo') return await publishPhoto(request, getStorage());
        if (action === 'moment') return await createMoment(request, getStorage());
        if (action === 'unlock') {
          requireStudio(request);
          return json({ok: true});
        }
        throw new ApiError(400, 'Unknown action.');
      }
      // Anyone with the link can edit. Only deleting needs the studio key.
      if (method === 'PATCH') return await edit(url, request, getStorage());
      if (method === 'DELETE') {
        requireStudio(request);
        return await remove(url, getStorage());
      }
      throw new ApiError(405, 'Method not allowed.');
    } catch (error) {
      if (error instanceof ApiError) return json({error: error.message}, error.status);
      console.error(error);
      return json({error: 'The gallery is unavailable right now. Try again shortly.'}, 500);
    }
  };
}

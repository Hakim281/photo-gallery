const API = '/api/gallery';

async function call(query = '', options) {
  let response;
  try {
    response = await fetch(API + query, options);
  } catch {
    throw new Error('Could not reach the gallery. Check your connection and try again.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    const error = new Error(body?.error || 'The gallery is unavailable right now. Try again shortly.');
    error.status = response.status;
    throw error;
  }
  return body;
}

const send = (method, data, key) => ({
  method,
  headers: {'content-type': 'application/json', ...(key && {'x-gallery-key': key})},
  body: JSON.stringify(data ?? {})
});

export const loadGallery = () => call();

export function publishPhoto({file, caption, by, momentId, width, height}) {
  const form = new FormData();
  form.set('image', file);
  for (const [name, value] of Object.entries({caption, by, momentId, width, height})) {
    if (value) form.set(name, value);
  }
  return call('?action=photo', {method: 'POST', body: form}).then(result => result.photo);
}

export const createMoment = data => call('?action=moment', send('POST', data)).then(result => result.moment);
export const unlockStudio = key => call('?action=unlock', send('POST', null, key));
// kind is 'photo' or 'moment'
export const updateItem = (kind, id, data, key) => call(`?${kind}=${id}`, send('PATCH', data, key)).then(r => r[kind]);
export const deleteItem = (kind, id, key) => call(`?${kind}=${id}`, send('DELETE', null, key));

export const photoUrl = photo => `${API}?image=${photo.id}`;

// Netlify Image CDN only exists on the deployed site. Components fall back to photoUrl on error.
export function thumbUrl(photo, width) {
  if (!import.meta.env.PROD || photo.type === 'image/gif') return photoUrl(photo);
  return `/.netlify/images?url=${encodeURIComponent(photoUrl(photo))}&w=${width}`;
}

import {getStore} from '@netlify/blobs';
import {createGalleryHandler} from '../../server/gallery-api.js';

function getStorage() {
  // Strong consistency, so a photo is visible to everyone as soon as it is published.
  const store = getStore({name: 'out-of-pocket-gallery-v1', consistency: 'strong'});
  return {
    getJSON: key => store.get(key, {type: 'json'}),
    setJSON: (key, value) => store.setJSON(key, value),
    getBytes: key => store.get(key, {type: 'arrayBuffer'}),
    setBytes: (key, bytes) => store.set(key, bytes.buffer),
    delete: key => store.delete(key),
    list: async prefix => (await store.list({prefix})).blobs.map(blob => blob.key)
  };
}

export default createGalleryHandler({
  getStorage,
  getAdminKey: () => process.env.GALLERY_ADMIN_KEY
});

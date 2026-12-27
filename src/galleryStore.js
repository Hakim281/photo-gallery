// Reads photos that an earlier, browser-only version of the gallery kept in IndexedDB.
// The old database layout is not documented, so this looks through every database on this
// origin for image files or image data URLs. It only reads, and never publishes anything.

const promisify = request =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('blocked'));
  });

async function imagesIn(value, found, depth = 0) {
  if (value instanceof Blob) {
    if (value.type.startsWith('image/')) found.push(value);
  } else if (typeof value === 'string') {
    if (value.startsWith('data:image/')) found.push(await (await fetch(value)).blob());
  } else if (value && typeof value === 'object' && depth < 3) {
    for (const child of Object.values(value)) await imagesIn(child, found, depth + 1);
  }
  return found;
}

export async function readBrowserPhotos() {
  if (!indexedDB.databases) throw new Error('This browser cannot list its saved photos. Choose the original files instead.');
  const photos = [];
  for (const {name} of await indexedDB.databases()) {
    const db = await promisify(indexedDB.open(name));
    try {
      for (const storeName of db.objectStoreNames) {
        const records = await promisify(db.transaction(storeName).objectStore(storeName).getAll());
        for (const record of records) {
          // One photo per record: the largest image, so stored thumbnails are skipped.
          const [image] = (await imagesIn(record, [])).sort((a, b) => b.size - a.size);
          if (!image) continue;
          const caption = [record.caption, record.title].find(v => typeof v === 'string') || '';
          photos.push({file: image, caption: caption.slice(0, 280)});
        }
      }
    } finally {
      db.close();
    }
  }
  return photos;
}

export const MAX_BYTES = 4 * 1024 * 1024;
export const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif';

const toBlob = (canvas, quality) => new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));

// Measures a photo and, when it is over the upload limit, makes a smaller JPEG copy.
export async function prepareImage(file) {
  if (!ACCEPT.split(',').includes(file.type)) throw new Error('Use a JPEG, PNG, WebP, GIF or AVIF image.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error('This file could not be opened as a photo.'); });
    const {naturalWidth: width, naturalHeight: height} = image;
    if (file.size <= MAX_BYTES) return {file, width, height, resized: false};
    if (file.type === 'image/gif') throw new Error('GIFs can be up to 4 MB.');
    for (const edge of [3200, 2400, 1600]) {
      const scale = Math.min(1, edge / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await toBlob(canvas, 0.86);
      if (blob && blob.size <= MAX_BYTES) return {file: blob, width: canvas.width, height: canvas.height, resized: true};
    }
    throw new Error('This photo is over 4 MB and could not be made smaller.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

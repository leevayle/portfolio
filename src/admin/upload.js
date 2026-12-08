import { api } from '../lib/api.js';

const MAX_SIDE = 2000;

// Resize big photos in the browser before uploading so pages stay fast and
// uploads stay well under the size limit. GIF and AVIF are sent as they are.
async function prepare(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.2 * 1024 * 1024) {
      bitmap.close?.();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', 0.88));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export async function uploadImage(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error(`${file.name} is not an image. Choose a JPG, PNG, WebP, GIF or AVIF file.`);
  }
  const blob = await prepare(file);
  const { item } = await api.uploadMedia(blob, file.name);
  return item;
}

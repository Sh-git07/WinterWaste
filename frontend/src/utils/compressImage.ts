const MAX_BYTES = 150 * 1024;
const MAX_DIMENSION = 960;

export async function compressImageToJpegDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }

  const bitmap = await createImageBitmap(file);
  try {
    let width = bitmap.width;
    let height = bitmap.height;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable for image compression.');

    let quality = 0.82;
    let dataUrl = '';

    for (let attempt = 0; attempt < 6; attempt++) {
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      const estimatedBytes = Math.ceil(((dataUrl.length - 'data:image/jpeg;base64,'.length) * 3) / 4);
      if (estimatedBytes <= MAX_BYTES) {
        return dataUrl;
      }
      quality = Math.max(0.35, quality - 0.12);
      width = Math.round(width * 0.82);
      height = Math.round(height * 0.82);
    }

    throw new Error('Could not compress image under 150 KB. Please choose a smaller photo.');
  } finally {
    bitmap.close();
  }
}

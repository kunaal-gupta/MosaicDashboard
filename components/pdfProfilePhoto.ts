const readBlobAsDataUrl = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error ?? new Error('Unable to read profile photo'));
  reader.readAsDataURL(blob);
});

const loadImage = (source: string): Promise<HTMLImageElement> => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Unable to load profile photo'));
  image.src = source;
});

/**
 * Resolves an uploaded or server-hosted profile photo into a circular PNG that
 * jsPDF can embed. Failures intentionally return null so report generation is
 * never blocked by an unavailable image.
 */
export const preparePdfProfilePhoto = async (
  profilePhoto?: string | File | null,
): Promise<string | null> => {
  if (!profilePhoto) return null;

  try {
    const source = profilePhoto instanceof File
      ? await readBlobAsDataUrl(profilePhoto)
      : profilePhoto.startsWith('data:')
        ? profilePhoto
        : await fetch(profilePhoto).then(async response => {
            if (!response.ok) throw new Error('Unable to fetch profile photo');
            return readBlobAsDataUrl(await response.blob());
          });
    const image = await loadImage(source);
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) return null;

    const sourceSize = Math.min(image.naturalWidth, image.naturalHeight);
    const sourceX = (image.naturalWidth - sourceSize) / 2;
    const sourceY = (image.naturalHeight - sourceSize) / 2;
    context.beginPath();
    context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    context.clip();
    context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, size, size);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
};

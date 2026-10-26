import fs from 'fs';
import path from 'path';
import multer from 'multer';

const floorPlanPhotoDirectory = path.join(process.cwd(), 'uploads', 'floor-plans');
fs.mkdirSync(floorPlanPhotoDirectory, { recursive: true });

export const floorPlanPhotoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, floorPlanPhotoDirectory),
    filename: (_req, file, callback) => {
      const extensionsByMimeType: Record<string, string> = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/gif': '.gif'
      };
      callback(
        null,
        `${Date.now()}-${Math.round(Math.random() * 1e9)}${extensionsByMimeType[file.mimetype]}`
      );
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, callback) => {
    callback(null, ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype));
  }
});

export const parseFloorPlanPhotos = (value: unknown): string[] => {
  let photos = value;
  if (typeof photos === 'string') {
    try {
      photos = JSON.parse(photos);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(photos)) return [];
  return [...new Set(photos
    .map(photo => String(photo).trim())
    .filter(photo => /^\/uploads\/floor-plans\/[a-zA-Z0-9._-]+$/.test(photo)))];
};

export const deleteFloorPlanPhotoFiles = (photos: string[]) => {
  photos.forEach(photo => {
    const filePath = path.join(floorPlanPhotoDirectory, path.basename(photo));
    fs.rm(filePath, { force: true }, () => undefined);
  });
};

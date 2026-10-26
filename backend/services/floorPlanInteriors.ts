export interface FloorPlanInterior {
  id: string;
  name: string;
  photo_paths: string[];
}

const photoPattern = /^\/uploads\/floor-plans\/[a-zA-Z0-9._-]+$/;

export function normalizeFloorPlanInteriors(value: unknown): FloorPlanInterior[] {
  if (value === undefined) return [];
  let parsed = value;
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed); } catch { throw new Error('Interiors must be a valid list.'); }
  }
  if (!Array.isArray(parsed) || parsed.length > 50) throw new Error('Provide a list of up to 50 interiors.');
  const names = new Set<string>();
  const ids = new Set<string>();
  return parsed.map(item => {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(item.id)) throw new Error('Each interior needs a valid ID.');
    if (ids.has(item.id)) throw new Error('Interior IDs must be unique within a model.');
    ids.add(item.id);
    if (typeof item.name !== 'string' || !item.name.trim() || item.name.trim().length > 100) throw new Error('Each interior needs a name of up to 100 characters.');
    const name = item.name.trim();
    if (names.has(name.toLowerCase())) throw new Error('Interior names must be unique within a model.');
    names.add(name.toLowerCase());
    if (!Array.isArray(item.photo_paths) || item.photo_paths.length > 500 || item.photo_paths.some((photo: unknown) => typeof photo !== 'string' || !photoPattern.test(photo))) throw new Error('Each interior supports up to 500 uploaded photos.');
    return { id: item.id, name, photo_paths: [...new Set<string>(item.photo_paths)] };
  });
}

export function interiorPhotoPaths(value: unknown): string[] {
  return normalizeFloorPlanInteriors(value).flatMap(interior => interior.photo_paths);
}

export function removedFloorPlanPhotos(
  previous: { photos: string[]; interiors: unknown },
  next: { photos: string[]; interiors: unknown }
): string[] {
  const retained = new Set([...next.photos, ...interiorPhotoPaths(next.interiors)]);
  return [...new Set([...previous.photos, ...interiorPhotoPaths(previous.interiors)])].filter(photo => !retained.has(photo));
}

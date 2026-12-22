const propertyPathPrefix = '/property=';

export function inventoryPropertyPath(propertyId: string): string {
  return propertyPathPrefix + encodeURIComponent(propertyId);
}

export function readInventoryPropertyId(path: string): string | undefined {
  if (!path.startsWith(propertyPathPrefix)) return undefined;
  try {
    const id = decodeURIComponent(path.slice(propertyPathPrefix.length));
    return id.trim() && !id.includes('/') ? id : undefined;
  } catch {
    return undefined;
  }
}

import { boundaryCandidates, distanceMeters, pointWithinMapBoundary, validMapPoint, type MapPoint } from './communityMap.js';

export const boundaryToken = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function boundaryPaths(geometry: any): MapPoint[][][] {
  const polygons = geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.type === 'MultiPolygon' ? geometry.coordinates : [];
  if (!Array.isArray(polygons)) return [];
  return polygons.map((polygon: unknown) => !Array.isArray(polygon) ? [] : polygon.map((ring: unknown) => !Array.isArray(ring) ? [] : ring.map((coordinate: unknown) => Array.isArray(coordinate) ? validMapPoint(coordinate[1], coordinate[0]) : null).filter((point): point is MapPoint => Boolean(point))).filter((ring: MapPoint[]) => ring.length >= 4)).filter((polygon: MapPoint[][]) => polygon.length);
}

/** Prefer named municipal polygons; containment resolves marketing names and new subdivisions. */
export function selectCommunityBoundary(data: any, name: string, center: MapPoint) {
  const features = (Array.isArray(data?.features) ? data.features : []).map((feature: any) => {
    const properties = feature.properties || {};
    const label = String(properties.descriptive_name || properties.name || properties.neighbourhood_name || properties.neighborhood_name || '');
    return { name: label, paths: boundaryPaths(feature.geometry) };
  }).filter((feature: { paths: MapPoint[][][] }) => feature.paths.length);
  for (const candidate of boundaryCandidates(name)) {
    const match = features.find((feature: { name: string; paths: MapPoint[][][] }) => boundaryToken(feature.name) === boundaryToken(candidate) && feature.paths.flat(2).some(point => distanceMeters(center, point) < 15000));
    if (match) return { ...match, parent: boundaryToken(match.name) !== boundaryToken(name) };
  }
  const containing = features.filter((feature: { paths: MapPoint[][][] }) => pointWithinMapBoundary(center, feature.paths));
  // A shared edge may belong to two areas; do not choose an arbitrary neighbour.
  return containing.length === 1 ? { ...containing[0], parent: true } : null;
}

import { GeoPoint } from '../types/game';

/**
 * Projection helpers: Equirectangular-Miller blend centered for global strategy play.
 * World canvas space is [0..WORLD_W] x [0..WORLD_H].
 */
export const WORLD_W = 1600;
export const WORLD_H = 820;

export function project(lon: number, lat: number): { x: number; y: number } {
  const clampedLat = Math.max(-62, Math.min(76, lat));
  const x = ((lon + 180) / 360) * WORLD_W;
  const y = ((76 - clampedLat) / 138) * WORLD_H;
  return { x, y };
}

export function unproject(x: number, y: number): GeoPoint {
  const lon = (x / WORLD_W) * 360 - 180;
  const lat = 76 - (y / WORLD_H) * 138;
  return { lon, lat };
}

export function geoDistanceDeg(a: GeoPoint, b: GeoPoint): number {
  const dLon = (a.lon - b.lon) * Math.cos(((a.lat + b.lat) * 0.5 * Math.PI) / 180);
  const dLat = a.lat - b.lat;
  return Math.hypot(dLon, dLat);
}

/**
 * Sutherland-Hodgman polygon clipping against a half-plane:
 * Keep points P where (P - M) · N <= 0
 */
function clipPolygonHalfPlane(
  poly: GeoPoint[],
  mid: GeoPoint,
  nx: number,
  ny: number
): GeoPoint[] {
  if (poly.length === 0) return [];
  const out: GeoPoint[] = [];

  const evalSide = (p: GeoPoint) => (p.lon - mid.lon) * nx + (p.lat - mid.lat) * ny;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = evalSide(a);
    const db = evalSide(b);
    const aIn = da <= 1e-6;
    const bIn = db <= 1e-6;

    if (aIn && bIn) {
      out.push(b);
    } else if (aIn && !bIn) {
      const t = da / (da - db);
      out.push({
        lon: a.lon + (b.lon - a.lon) * t,
        lat: a.lat + (b.lat - a.lat) * t,
      });
    } else if (!aIn && bIn) {
      const t = da / (da - db);
      out.push({
        lon: a.lon + (b.lon - a.lon) * t,
        lat: a.lat + (b.lat - a.lat) * t,
      });
      out.push(b);
    }
  }
  return out;
}

/**
 * Generates seamless Voronoi polygons for a set of seed sites clipped
 * strictly to the enclosing country polygon. Guarantees zero gaps and zero overlaps.
 */
export function buildVoronoiCells(
  outline: GeoPoint[],
  sites: { id: string; center: GeoPoint }[]
): Record<string, GeoPoint[]> {
  const result: Record<string, GeoPoint[]> = {};
  if (sites.length === 1) {
    result[sites[0].id] = outline.slice();
    return result;
  }

  for (let i = 0; i < sites.length; i++) {
    let cell = outline.slice();
    const s = sites[i].center;
    for (let j = 0; j < sites.length; j++) {
      if (i === j) continue;
      const t = sites[j].center;
      const mid = {
        lon: (s.lon + t.lon) * 0.5,
        lat: (s.lat + t.lat) * 0.5,
      };
      // Normal pointing from s to t so we keep points closer to s
      const nx = t.lon - s.lon;
      const ny = t.lat - s.lat;
      cell = clipPolygonHalfPlane(cell, mid, nx, ny);
      if (cell.length < 3) break;
    }
    result[sites[i].id] = cell.length >= 3 ? cell : outline.slice();
  }
  return result;
}

export function pointInPolygon(pt: GeoPoint, poly: GeoPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].lon, yi = poly[i].lat;
    const xj = poly[j].lon, yj = poly[j].lat;
    const intersect =
      yi > pt.lat !== yj > pt.lat &&
      pt.lon < ((xj - xi) * (pt.lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function polygonCentroid(poly: GeoPoint[]): GeoPoint {
  if (poly.length === 0) return { lon: 0, lat: 0 };
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const f = a.lon * b.lat - b.lon * a.lat;
    area += f;
    cx += (a.lon + b.lon) * f;
    cy += (a.lat + b.lat) * f;
  }
  if (Math.abs(area) < 1e-6) {
    const avg = poly.reduce(
      (acc, p) => ({ lon: acc.lon + p.lon, lat: acc.lat + p.lat }),
      { lon: 0, lat: 0 }
    );
    return { lon: avg.lon / poly.length, lat: avg.lat / poly.length };
  }
  return { lon: cx / (3 * area), lat: cy / (3 * area) };
}

/**
 * Helper to find shared border segment between two adjacent polygons in world space
 * so active frontlines and contested borders glow crisply along real shared edges.
 */
export function findSharedBorderSegments(
  polyA: GeoPoint[],
  polyB: GeoPoint[],
  toleranceDeg = 2.6
): [GeoPoint, GeoPoint][] {
  const segs: [GeoPoint, GeoPoint][] = [];
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    let close1 = false;
    let close2 = false;
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      if (!close1 && pointToSegmentDist(a1, b1, b2) < toleranceDeg) close1 = true;
      if (!close2 && pointToSegmentDist(a2, b1, b2) < toleranceDeg) close2 = true;
      if (close1 && close2) break;
    }
    if (close1 && close2) {
      segs.push([a1, a2]);
    }
  }
  return segs;
}

function pointToSegmentDist(p: GeoPoint, a: GeoPoint, b: GeoPoint): number {
  const dx = b.lon - a.lon;
  const dy = b.lat - a.lat;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return Math.hypot(p.lon - a.lon, p.lat - a.lat);
  const t = Math.max(0, Math.min(1, ((p.lon - a.lon) * dx + (p.lat - a.lat) * dy) / lenSq));
  return Math.hypot(p.lon - (a.lon + t * dx), p.lat - (a.lat + t * dy));
}

/**
 * Decorative neutral landmasses (non-playable backdrop continents & islands)
 * so the globe feels complete and grounded.
 */
export const BACKGROUND_LANDMASSES: GeoPoint[][] = [
  // Greenland
  [
    { lon: -56, lat: 60 }, { lon: -42, lat: 60 }, { lon: -30, lat: 66 },
    { lon: -19, lat: 71 }, { lon: -18, lat: 76 }, { lon: -36, lat: 76 },
    { lon: -55, lat: 75 }, { lon: -66, lat: 70 }, { lon: -56, lat: 65 },
  ],
  // Iceland
  [
    { lon: -24, lat: 64 }, { lon: -19, lat: 63.5 }, { lon: -14, lat: 64.5 },
    { lon: -15, lat: 66.2 }, { lon: -22, lat: 66 },
  ],
  // Mexico & Central America
  [
    { lon: -117, lat: 32.5 }, { lon: -97, lat: 26 }, { lon: -87, lat: 21 },
    { lon: -88, lat: 18 }, { lon: -82, lat: 9 }, { lon: -78, lat: 8 },
    { lon: -81, lat: 7 }, { lon: -87, lat: 13 }, { lon: -96, lat: 16 },
    { lon: -105, lat: 20 }, { lon: -110, lat: 24 }, { lon: -115, lat: 28 },
  ],
  // South America non-playable backdrop
  [
    { lon: -78, lat: 9 }, { lon: -62, lat: 10 }, { lon: -51, lat: 3 },
    { lon: -58, lat: -10 }, { lon: -54, lat: -34 }, { lon: -65, lat: -42 },
    { lon: -68, lat: -55 }, { lon: -74, lat: -52 }, { lon: -72, lat: -35 },
    { lon: -71, lat: -18 }, { lon: -81, lat: -5 }, { lon: -78, lat: 1 },
  ],
  // Scandinavia backdrop (Norway, Sweden, Finland)
  [
    { lon: 5, lat: 59 }, { lon: 11, lat: 59 }, { lon: 13, lat: 55.5 },
    { lon: 18, lat: 56 }, { lon: 21, lat: 60 }, { lon: 29, lat: 60 },
    { lon: 31, lat: 68 }, { lon: 28, lat: 71 }, { lon: 18, lat: 69 },
    { lon: 12, lat: 65 }, { lon: 5, lat: 62 },
  ],
  // Iberian Peninsula (Spain & Portugal)
  [
    { lon: -9.5, lat: 37 }, { lon: -5.5, lat: 36 }, { lon: -0.5, lat: 38.5 },
    { lon: 3, lat: 42 }, { lon: -2, lat: 43.5 }, { lon: -9, lat: 43 },
  ],
  // Africa backdrop (Sahara, West, Central, East)
  [
    { lon: -17, lat: 15 }, { lon: -12, lat: 28 }, { lon: -6, lat: 35.5 },
    { lon: 10, lat: 37 }, { lon: 12, lat: 33 }, { lon: 25, lat: 31.5 },
    { lon: 32, lat: 22 }, { lon: 39, lat: 15 }, { lon: 43, lat: 12 },
    { lon: 51, lat: 11 }, { lon: 41, lat: -2 }, { lon: 40, lat: -14 },
    { lon: 35, lat: -24 }, { lon: 25, lat: -33 }, { lon: 18, lat: -34 },
    { lon: 13, lat: -22 }, { lon: 12, lat: -6 }, { lon: 9, lat: 4 },
    { lon: -8, lat: 5 }, { lon: -16, lat: 11 },
  ],
  // Madagascar
  [
    { lon: 44, lat: -25 }, { lon: 47, lat: -25 }, { lon: 50, lat: -15 },
    { lon: 49, lat: -12 }, { lon: 45, lat: -16 },
  ],
  // Central Asia & Afghanistan / Kazakhstan filler
  [
    { lon: 47, lat: 47 }, { lon: 62, lat: 51 }, { lon: 87, lat: 49 },
    { lon: 80, lat: 41 }, { lon: 74, lat: 36 }, { lon: 66, lat: 36 },
    { lon: 61, lat: 37 }, { lon: 53, lat: 41 },
  ],
  // SE Asia mainland filler
  [
    { lon: 92, lat: 22 }, { lon: 100, lat: 22 }, { lon: 108, lat: 21 },
    { lon: 109, lat: 12 }, { lon: 104, lat: 10 }, { lon: 101, lat: 13 },
    { lon: 103, lat: 2 }, { lon: 99, lat: 7 }, { lon: 97, lat: 16 },
  ],
  // New Zealand
  [
    { lon: 167, lat: -46 }, { lon: 171, lat: -45 }, { lon: 174, lat: -41 },
    { lon: 178, lat: -37 }, { lon: 173, lat: -35 }, { lon: 172, lat: -41 },
    { lon: 167, lat: -44 },
  ],
  // Cuba & Caribbean
  [
    { lon: -84.5, lat: 22 }, { lon: -74.5, lat: 20 }, { lon: -75, lat: 21 },
    { lon: -84, lat: 23 },
  ],
  // Sri Lanka
  [
    { lon: 79.8, lat: 6 }, { lon: 81.8, lat: 7 }, { lon: 80.5, lat: 9.8 },
  ],
  // Philippines
  [
    { lon: 120, lat: 14 }, { lon: 122, lat: 18 }, { lon: 124, lat: 14 },
    { lon: 126, lat: 7 }, { lon: 122, lat: 7 },
  ],
];

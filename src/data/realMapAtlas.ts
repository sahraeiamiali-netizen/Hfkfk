import * as topojson from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';
import world50m from 'world-atlas/countries-50m.json';
import { GeoBounds, GeoPoint } from '../types/game';
import { project } from './geometry';

export interface RealCountryGeom {
  isoId: string;
  englishName: string;
  path: Path2D;
  rings: GeoPoint[][]; // outer rings in lon/lat for accurate hit-testing
  bounds: GeoBounds;
  centroid: GeoPoint;
  areaScore: number;
  neighborIsoIds: string[];
  geometryIndex: number;
}

export interface RealWorldAtlas {
  countriesByIso: Record<string, RealCountryGeom>;
  list: RealCountryGeom[];
  sharedBorders: Map<string, GeoPoint[][]>; // "isoA|isoB" -> exact shared line strings
  coastlinePath: Path2D;
}

let cachedAtlas: RealWorldAtlas | null = null;

function padIso(id: string | number | undefined): string {
  if (id === undefined || id === null) return '';
  return String(id).padStart(3, '0');
}

function addRingToPath(path: Path2D, coords: Position[]) {
  if (coords.length < 3) return;
  // Break lines that cross the antimeridian so Alaska/Russia/Fiji never smear horizontally
  let prevLon = coords[0][0];
  const p0 = project(coords[0][0], coords[0][1]);
  path.moveTo(p0.x, p0.y);
  for (let i = 1; i < coords.length; i++) {
    const lon = coords[i][0];
    const lat = coords[i][1];
    const pt = project(lon, lat);
    if (Math.abs(lon - prevLon) > 180) {
      path.moveTo(pt.x, pt.y);
    } else {
      path.lineTo(pt.x, pt.y);
    }
    prevLon = lon;
  }
  path.closePath();
}

function ringBoundsAndArea(ring: GeoPoint[]): {
  bounds: GeoBounds;
  area: number;
  cx: number;
  cy: number;
} {
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  let area = 0, cx = 0, cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    if (a.lon < minLon) minLon = a.lon;
    if (a.lon > maxLon) maxLon = a.lon;
    if (a.lat < minLat) minLat = a.lat;
    if (a.lat > maxLat) maxLat = a.lat;
    // Skip antimeridian-crossing edge in centroid math
    if (Math.abs(b.lon - a.lon) > 180) continue;
    const f = a.lon * b.lat - b.lon * a.lat;
    area += f;
    cx += (a.lon + b.lon) * f;
    cy += (a.lat + b.lat) * f;
  }
  const absArea = Math.abs(area * 0.5);
  if (Math.abs(area) < 1e-6) {
    return {
      bounds: { minLon, maxLon, minLat, maxLat },
      area: absArea,
      cx: (minLon + maxLon) * 0.5,
      cy: (minLat + maxLat) * 0.5,
    };
  }
  return {
    bounds: { minLon, maxLon, minLat, maxLat },
    area: absArea,
    cx: cx / (3 * area),
    cy: cy / (3 * area),
  };
}

/**
 * Loads and caches the full high-resolution Natural Earth 50m world atlas
 * with exact Path2D silhouettes, exact shared-border topology via topojson.neighbors,
 * and exact international frontier polylines via topojson.mesh for war frontlines!
 */
export function getRealWorldAtlas(): RealWorldAtlas {
  if (cachedAtlas) return cachedAtlas;

  const topo = world50m as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;

  const fc = topojson.feature(
    topo,
    topo.objects.countries
  ) as unknown as FeatureCollection<Polygon | MultiPolygon, { name?: string }>;

  const geoms = topo.objects.countries.geometries;
  const neighborIdxLists = topojson.neighbors(geoms);

  // Coastline outline for subtle outer continental glow
  const coastMesh = topojson.mesh(topo, topo.objects.countries, (a, b) => a === b);
  const coastlinePath = new Path2D();
  if (coastMesh.type === 'MultiLineString') {
    for (const line of coastMesh.coordinates) {
      if (line.length < 2) continue;
      let prevLon = line[0][0];
      const p0 = project(line[0][0], line[0][1]);
      coastlinePath.moveTo(p0.x, p0.y);
      for (let i = 1; i < line.length; i++) {
        const lon = line[i][0];
        const pt = project(lon, line[i][1]);
        if (Math.abs(lon - prevLon) > 180) coastlinePath.moveTo(pt.x, pt.y);
        else coastlinePath.lineTo(pt.x, pt.y);
        prevLon = lon;
      }
    }
  }

  const countriesByIso: Record<string, RealCountryGeom> = {};
  const list: RealCountryGeom[] = [];
  const idxToIso: string[] = [];

  for (let i = 0; i < fc.features.length; i++) {
    const feat = fc.features[i];
    const isoId = padIso(feat.id ?? geoms[i]?.id);
    idxToIso[i] = isoId;

    // Skip Antarctica (010) to keep the strategic map centered cleanly
    if (!isoId || isoId === '010' || !feat.geometry) continue;

    const path = new Path2D();
    const rings: GeoPoint[][] = [];
    let bestArea = -1;
    let bestCentroid: GeoPoint = { lon: 0, lat: 20 };
    let totalArea = 0;
    let gMinLon = Infinity, gMaxLon = -Infinity, gMinLat = Infinity, gMaxLat = -Infinity;

    const polys: Position[][][] =
      feat.geometry.type === 'Polygon'
        ? [feat.geometry.coordinates]
        : feat.geometry.coordinates;

    for (const poly of polys) {
      const outer = poly[0];
      if (!outer || outer.length < 3) continue;
      addRingToPath(path, outer);
      // Include holes (e.g. Caspian Sea cutouts, lakes)
      for (let h = 1; h < poly.length; h++) {
        addRingToPath(path, poly[h]);
      }

      const geoRing: GeoPoint[] = outer.map((c) => ({ lon: c[0], lat: c[1] }));
      rings.push(geoRing);
      const stats = ringBoundsAndArea(geoRing);
      totalArea += stats.area;
      if (stats.area > bestArea) {
        bestArea = stats.area;
        bestCentroid = { lon: stats.cx, lat: stats.cy };
      }
      if (stats.bounds.minLon < gMinLon) gMinLon = stats.bounds.minLon;
      if (stats.bounds.maxLon > gMaxLon) gMaxLon = stats.bounds.maxLon;
      if (stats.bounds.minLat < gMinLat) gMinLat = stats.bounds.minLat;
      if (stats.bounds.maxLat > gMaxLat) gMaxLat = stats.bounds.maxLat;
    }

    if (rings.length === 0) continue;

    const geomProps = geoms[i]?.properties as { name?: string } | undefined;
    const item: RealCountryGeom = {
      isoId,
      englishName: feat.properties?.name ?? geomProps?.name ?? isoId,
      path,
      rings,
      bounds: {
        minLon: gMinLon,
        maxLon: gMaxLon,
        minLat: gMinLat,
        maxLat: gMaxLat,
      },
      centroid: bestCentroid,
      areaScore: totalArea,
      neighborIsoIds: [],
      geometryIndex: i,
    };

    // Keep largest feature if duplicate ISO
    if (!countriesByIso[isoId] || item.areaScore > countriesByIso[isoId].areaScore) {
      countriesByIso[isoId] = item;
    }
    list.push(item);
  }

  // Fill exact mathematical land-border neighbors from topojson.neighbors
  for (let i = 0; i < geoms.length; i++) {
    const isoA = idxToIso[i];
    const cA = countriesByIso[isoA];
    if (!cA) continue;
    const nIndices = neighborIdxLists[i] ?? [];
    const set = new Set<string>(cA.neighborIsoIds);
    for (const j of nIndices) {
      const isoB = idxToIso[j];
      if (isoB && isoB !== isoA && countriesByIso[isoB]) {
        set.add(isoB);
      }
    }
    cA.neighborIsoIds = Array.from(set);
  }

  // Build exact shared border segments map on demand or upfront for all adjacent pairs
  const sharedBorders = new Map<string, GeoPoint[][]>();

  cachedAtlas = {
    countriesByIso,
    list: Object.values(countriesByIso),
    sharedBorders,
    coastlinePath,
  };
  return cachedAtlas;
}

/**
 * Computes exact shared-border line strings between two countries directly from
 * Natural Earth 50m topology so glowing war frontlines hug the exact real frontier!
 */
export function getExactSharedBorderLines(isoA: string, isoB: string): GeoPoint[][] {
  const atlas = getRealWorldAtlas();
  const key = isoA < isoB ? `${isoA}|${isoB}` : `${isoB}|${isoA}`;
  const existing = atlas.sharedBorders.get(key);
  if (existing) return existing;

  const topo = world50m as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const mesh = topojson.mesh(topo, topo.objects.countries, (a, b) => {
    const idA = padIso(a.id);
    const idB = padIso(b.id);
    return (idA === isoA && idB === isoB) || (idA === isoB && idB === isoA);
  });

  const lines: GeoPoint[][] = [];
  if (mesh.type === 'MultiLineString') {
    for (const line of mesh.coordinates) {
      if (line.length >= 2) {
        lines.push(line.map((c) => ({ lon: c[0], lat: c[1] })));
      }
    }
  }
  atlas.sharedBorders.set(key, lines);
  return lines;
}

export function pointInCountryGeom(pt: GeoPoint, geom: RealCountryGeom): boolean {
  const b = geom.bounds;
  if (pt.lon < b.minLon || pt.lon > b.maxLon || pt.lat < b.minLat || pt.lat > b.maxLat) {
    return false;
  }
  for (const ring of geom.rings) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i].lon, yi = ring[i].lat;
      const xj = ring[j].lon, yj = ring[j].lat;
      if (Math.abs(xj - xi) > 180) continue;
      const intersect =
        yi > pt.lat !== yj > pt.lat &&
        pt.lon < ((xj - xi) * (pt.lat - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

/** Complete Persian dictionary for world countries (ISO numeric -> فارسی). */
export const PERSIAN_COUNTRY_NAMES: Record<string, string> = {
  '364': 'ایران',
  '792': 'ترکیه',
  '368': 'عراق',
  '682': 'عربستان سعودی',
  '760': 'سوریه',
  '400': 'اردن',
  '422': 'لبنان',
  '376': 'اسرائیل',
  '275': 'فلسطین',
  '414': 'کویت',
  '634': 'قطر',
  '048': 'بحرین',
  '784': 'امارات متحده',
  '512': 'عمان',
  '887': 'یمن',
  '818': 'مصر',
  '004': 'افغانستان',
  '586': 'پاکستان',
  '356': 'هند',
  '156': 'چین',
  '643': 'روسیه',
  '804': 'اوکراین',
  '112': 'بلاروس',
  '616': 'لهستان',
  '276': 'آلمان',
  '250': 'فرانسه',
  '826': 'بریتانیا',
  '380': 'ایتالیا',
  '724': 'اسپانیا',
  '620': 'پرتغال',
  '300': 'یونان',
  '528': 'هلند',
  '056': 'بلژیک',
  '756': 'سوئیس',
  '040': 'اتریش',
  '203': 'جمهوری چک',
  '703': 'اسلواکی',
  '348': 'مجارستان',
  '642': 'رومانی',
  '100': 'بلغارستان',
  '688': 'صربستان',
  '191': 'کرواسی',
  '070': 'بوسنی و هرزگوین',
  '008': 'آلبانی',
  '807': 'مقدونیه شمالی',
  '499': 'مونته‌نگرو',
  '705': 'اسلوونی',
  '498': 'مولداوی',
  '440': 'لیتوانی',
  '428': 'لتونی',
  '233': 'استونی',
  '246': 'فنلاند',
  '752': 'سوئد',
  '578': 'نروژ',
  '208': 'دانمارک',
  '372': 'ایرلند',
  '352': 'ایسلند',
  '031': 'جمهوری آذربایجان',
  '051': 'ارمنستان',
  '268': 'گرجستان',
  '398': 'قزاقستان',
  '795': 'ترکمنستان',
  '860': 'ازبکستان',
  '762': 'تاجیکستان',
  '417': 'قرقیزستان',
  '496': 'مغولستان',
  '410': 'کره جنوبی',
  '408': 'کره شمالی',
  '392': 'ژاپن',
  '158': 'تایوان',
  '704': 'ویتنام',
  '764': 'تایلند',
  '104': 'میانمار',
  '418': 'لائوس',
  '116': 'کامبوج',
  '458': 'مالزی',
  '360': 'اندونزی',
  '608': 'فیلیپین',
  '050': 'بنگلادش',
  '524': 'نپال',
  '064': 'بوتان',
  '144': 'سری‌لانکا',
  '036': 'استرالیا',
  '554': 'نیوزیلند',
  '598': 'پاپوآ گینه نو',
  '840': 'ایالات متحده',
  '124': 'کانادا',
  '484': 'مکزیک',
  '192': 'کوبا',
  '076': 'برزیل',
  '032': 'آرژانتین',
  '152': 'شیلی',
  '604': 'پرو',
  '170': 'کلمبیا',
  '862': 'ونزوئلا',
  '218': 'اکوادور',
  '068': 'بولیوی',
  '600': 'پاراگوئه',
  '858': 'اروگوئه',
  '710': 'آفریقای جنوبی',
  '434': 'لیبی',
  '012': 'الجزایر',
  '504': 'مراکش',
  '788': 'تونس',
  '729': 'سودان',
  '728': 'سودان جنوبی',
  '231': 'اتیوپی',
  '706': 'سومالی',
  '404': 'کنیا',
  '834': 'تانزانیا',
  '566': 'نیجریه',
  '288': 'غنا',
  '180': 'کنگو (کینشاسا)',
  '178': 'جمهوری کنگو',
  '024': 'آنگولا',
  '516': 'نامیبیا',
  '072': 'بوتسوانا',
  '716': 'زیمبابوه',
  '508': 'موزامبیک',
  '894': 'زامبیا',
  '450': 'ماداگاسکار',
  '148': 'چاد',
  '466': 'مالی',
  '562': 'نیجر',
  '478': 'موریتانی',
  '686': 'سنگال',
  '120': 'کامرون',
  '304': 'گرینلند',
};

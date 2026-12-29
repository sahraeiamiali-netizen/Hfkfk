import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, Crosshair } from 'lucide-react';
import {
  WORLD_H,
  WORLD_W,
  project,
  unproject,
} from '../data/geometry';
import {
  getExactSharedBorderLines,
  getRealWorldAtlas,
  pointInCountryGeom,
} from '../data/realMapAtlas';
import {
  SUPPLY_LABELS,
  TERRAIN_META,
  totalUnits,
} from '../data/constants';
import {
  Country,
  GeoPoint,
  MapAnimation,
  MapMode,
  OrderModeState,
  Province,
  SecretTreaty,
} from '../types/game';
import { canAirborneDrop, canAirstrike } from '../engine/combatEngine';
import { BORDER_THEME_COLORS, type BorderThemeId } from '../lib/storeCatalog';
import { WATER_LABELS } from '../data/worldGeography';

interface Camera {
  lon: number;
  lat: number;
  zoom: number;
}

interface WorldMapProps {
  countries: Record<string, Country>;
  provinces: Record<string, Province>;
  activePlayerCountryId: string;
  humanCountryIds: string[];
  secretTreaties: SecretTreaty[];
  selectedProvinceId: string | null;
  selectedCountryId: string | null;
  mapMode: MapMode;
  orderMode: OrderModeState;
  animations: MapAnimation[];
  isTitleBackdrop?: boolean;
  isSelectionMode?: boolean;
  isOnlineMatch?: boolean;
  claimedCountries?: Record<string, string>;
  activeBorderTheme?: BorderThemeId;
  cameraTarget: { lon: number; lat: number; zoom: number; nonce: number } | null;
  onSelectProvince: (provinceId: string) => void;
  onBackgroundClick: () => void;
  onOrderTargetClick: (targetProvinceId: string) => void;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 100;
  const g = parseInt(clean.slice(2, 4), 16) || 116;
  const b = parseInt(clean.slice(4, 6), 16) || 139;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function tracePoly(ctx: CanvasRenderingContext2D, poly: GeoPoint[]) {
  if (poly.length < 3) return;
  const p0 = project(poly[0].lon, poly[0].lat);
  ctx.moveTo(p0.x, p0.y);
  for (let i = 1; i < poly.length; i++) {
    const p = project(poly[i].lon, poly[i].lat);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

export const WorldMap: React.FC<WorldMapProps> = ({
  countries,
  provinces,
  activePlayerCountryId,
  humanCountryIds,
  secretTreaties,
  selectedProvinceId,
  selectedCountryId,
  mapMode,
  orderMode,
  animations,
  isTitleBackdrop = false,
  isSelectionMode = false,
  isOnlineMatch = false,
  claimedCountries = {},
  activeBorderTheme = 'default',
  cameraTarget,
  onSelectProvince,
  onBackgroundClick,
  onOrderTargetClick,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const camRef = useRef<Camera>({ lon: 48, lat: 31, zoom: 3.1 });
  const targetCamRef = useRef<Camera | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startLon: number;
    startLat: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, startLon: 0, startLat: 0 });
  const pinchDistRef = useRef<number | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    provinceId: string;
  } | null>(null);

  const atlas = useMemo(() => getRealWorldAtlas(), []);
  // Sort ascending by area so small countries/enclaves (Kuwait, Qatar, Israel, Lesotho) win hit-tests
  const hitTestList = useMemo(
    () => [...atlas.list].sort((a, b) => a.areaScore - b.areaScore),
    [atlas]
  );

  // Group provinces by their coreOwner (so every real GeoJSON country clips its own provinces cleanly!)
  const coreProvsByIso = useMemo(() => {
    const map = new Map<string, Province[]>();
    for (const p of Object.values(provinces)) {
      const coreCountry = countries[p.coreOwner];
      if (!coreCountry) continue;
      const iso = coreCountry.isoId;
      let list = map.get(iso);
      if (!list) {
        list = [];
        map.set(iso, list);
      }
      list.push(p);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stateRef = useRef({
    countries,
    provinces,
    activePlayerCountryId,
    humanCountryIds,
    secretTreaties,
    selectedProvinceId,
    selectedCountryId,
    mapMode,
    orderMode,
    animations,
    isTitleBackdrop,
    isSelectionMode,
    isOnlineMatch,
    claimedCountries,
    activeBorderTheme,
  });
  stateRef.current = {
    countries,
    provinces,
    activePlayerCountryId,
    humanCountryIds,
    secretTreaties,
    selectedProvinceId,
    selectedCountryId,
    mapMode,
    orderMode,
    animations,
    isTitleBackdrop,
    isSelectionMode,
    isOnlineMatch,
    claimedCountries,
    activeBorderTheme,
  };

  // Precompute valid targets when in order mode
  const validTargetsSet = useMemo(() => {
    const set = new Set<string>();
    if (orderMode.type === 'none' || !orderMode.sourceProvinceId) return set;
    const src = provinces[orderMode.sourceProvinceId];
    if (!src) return set;

    if (orderMode.type === 'attack') {
      for (const nId of src.landNeighbors) {
        const n = provinces[nId];
        if (n && n.countryId !== src.countryId) set.add(nId);
      }
    } else if (orderMode.type === 'move') {
      for (const nId of src.landNeighbors) {
        const n = provinces[nId];
        if (n && n.countryId === src.countryId) set.add(nId);
      }
      for (const sId of src.seaRoutes) {
        const s = provinces[sId];
        if (s && s.countryId === src.countryId) set.add(sId);
      }
    } else if (orderMode.type === 'amphibious') {
      for (const sId of src.seaRoutes) {
        const s = provinces[sId];
        if (s && s.countryId !== src.countryId) set.add(sId);
      }
    } else if (orderMode.type === 'bombard') {
      for (const nId of src.landNeighbors) {
        const n = provinces[nId];
        if (n && n.countryId !== src.countryId) set.add(nId);
      }
    } else if (orderMode.type === 'airstrike') {
      for (const p of Object.values(provinces)) {
        if (canAirstrike(src, p)) set.add(p.id);
      }
    } else if (orderMode.type === 'airborne') {
      for (const p of Object.values(provinces)) {
        if (canAirborneDrop(src, p)) set.add(p.id);
      }
    }
    return set;
  }, [orderMode, provinces]);

  const validTargetsRef = useRef(validTargetsSet);
  validTargetsRef.current = validTargetsSet;

  useEffect(() => {
    if (!cameraTarget) return;
    targetCamRef.current = {
      lon: cameraTarget.lon,
      lat: cameraTarget.lat,
      zoom: cameraTarget.zoom,
    };
  }, [cameraTarget]);

  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { wx: 0, wy: 0, sx: 0, sy: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cw = rect.width;
    const ch = rect.height;
    const baseScale = Math.max(cw / WORLD_W, ch / WORLD_H) * 0.92;
    const cam = camRef.current;
    const scale = baseScale * cam.zoom;
    const cProj = project(cam.lon, cam.lat);
    const wx = cProj.x + (sx - cw / 2) / scale;
    const wy = cProj.y + (sy - ch / 2) / scale;
    return { wx, wy, sx, sy };
  };

  /** Exact hit-test against real Natural Earth 50m polygons + Voronoi nearest seed inside country! */
  const hitTestProvince = (clientX: number, clientY: number): Province | null => {
    const { wx, wy } = screenToWorld(clientX, clientY);
    const geo = unproject(wx, wy);
    const { provinces: provs } = stateRef.current;

    for (const geom of hitTestList) {
      const localProvs = coreProvsByIso.get(geom.isoId);
      if (!localProvs || localProvs.length === 0) continue;
      if (!pointInCountryGeom(geo, geom)) continue;

      if (localProvs.length === 1) {
        return provs[localProvs[0].id] ?? localProvs[0];
      }
      // Nearest Voronoi seed inside exact real country boundary
      let best = localProvs[0];
      let bestD = Infinity;
      for (const p of localProvs) {
        const d = Math.hypot(
          (p.center.lon - geo.lon) * Math.cos((geo.lat * Math.PI) / 180),
          p.center.lat - geo.lat
        );
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      return provs[best.id] ?? best;
    }
    return null;
  };

  const clampLon = (lon: number) => Math.max(-172, Math.min(172, lon));
  const clampLat = (lat: number) => Math.max(-50, Math.min(72, lat));

  const zoomBy = (factor: number, clientX?: number, clientY?: number) => {
    targetCamRef.current = null;
    const cam = camRef.current;
    const nextZoom = Math.max(1.0, Math.min(14, cam.zoom * factor));
    if (clientX !== undefined && clientY !== undefined && canvasRef.current) {
      const before = screenToWorld(clientX, clientY);
      const geoBefore = unproject(before.wx, before.wy);
      cam.zoom = nextZoom;
      const after = screenToWorld(clientX, clientY);
      const geoAfter = unproject(after.wx, after.wy);
      cam.lon = clampLon(cam.lon + (geoBefore.lon - geoAfter.lon));
      cam.lat = clampLat(cam.lat + (geoBefore.lat - geoAfter.lat));
    } else {
      cam.zoom = nextZoom;
    }
  };

  // Main 60fps Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Diagonal crimson encirclement hatch pattern
    const stripeCanvas = document.createElement('canvas');
    stripeCanvas.width = 14;
    stripeCanvas.height = 14;
    const sCtx = stripeCanvas.getContext('2d');
    if (sCtx) {
      sCtx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
      sCtx.lineWidth = 2.6;
      sCtx.beginPath();
      sCtx.moveTo(-4, 14);
      sCtx.lineTo(14, -4);
      sCtx.moveTo(4, 18);
      sCtx.lineTo(18, 4);
      sCtx.stroke();
    }
    const hatchPattern = ctx.createPattern(stripeCanvas, 'repeat');

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = container.clientWidth;
      const h = container.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();

    const render = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      const pulse = 0.5 + 0.5 * Math.sin(ts * 0.0048);

      const st = stateRef.current;
      const cam = camRef.current;

      // Dramatic live GeoWar backdrop pan over Middle East & Europe on Title Screen
      if (st.isTitleBackdrop && !dragRef.current.active) {
        cam.lon = 44 + Math.sin(ts * 0.00012) * 18;
        cam.lat = 34 + Math.cos(ts * 0.0001) * 6;
        cam.zoom = 2.65 + Math.sin(ts * 0.00009) * 0.35;
      } else if (targetCamRef.current) {
        const tgt = targetCamRef.current;
        const ease = 1 - Math.exp(-dt * 8.5);
        cam.lon += (tgt.lon - cam.lon) * ease;
        cam.lat += (tgt.lat - cam.lat) * ease;
        cam.zoom += (tgt.zoom - cam.zoom) * ease;
        if (
          Math.abs(tgt.lon - cam.lon) < 0.05 &&
          Math.abs(tgt.lat - cam.lat) < 0.05 &&
          Math.abs(tgt.zoom - cam.zoom) < 0.01
        ) {
          targetCamRef.current = null;
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.width / dpr;
      const ch = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Deep GeoWar Satellite War-Room Ocean
      const bgGrad = ctx.createRadialGradient(
        cw * 0.5,
        ch * 0.46,
        60,
        cw * 0.5,
        ch * 0.5,
        Math.max(cw, ch) * 0.78
      );
      bgGrad.addColorStop(0, '#0d1b2e');
      bgGrad.addColorStop(0.55, '#081220');
      bgGrad.addColorStop(1, '#040810');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cw, ch);

      const baseScale = Math.max(cw / WORLD_W, ch / WORLD_H) * 0.92;
      const scale = baseScale * cam.zoom;
      const cProj = project(cam.lon, cam.lat);
      const invScale = 1 / scale;

      ctx.save();
      ctx.translate(cw / 2, ch / 2);
      ctx.scale(scale, scale);
      ctx.translate(-cProj.x, -cProj.y);

      // 2. Crisp tactical lat/lon graticule
      ctx.strokeStyle = 'rgba(110, 152, 204, 0.08)';
      ctx.lineWidth = Math.max(0.35, 0.75 * invScale);
      ctx.beginPath();
      const gridStep = cam.zoom >= 3.5 ? 5 : 15;
      for (let lon = -180; lon <= 180; lon += gridStep) {
        const a = project(lon, -62);
        const b = project(lon, 78);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      for (let lat = -60; lat <= 75; lat += gridStep) {
        const a = project(-180, lat);
        const b = project(180, lat);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();

      // 3. Subtle luminous continental shelf halo around real coastlines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 4.2 * invScale;
      ctx.lineJoin = 'round';
      ctx.stroke(atlas.coastlinePath);

      // 3b. Cartographic Persian Ocean, Sea, Gulf & Strait Labels
      {
        const vHalfLon = (cw / 2 / scale / WORLD_W) * 360 + 18;
        const vHalfLat = (ch / 2 / scale / WORLD_H) * 140 + 12;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl';
        for (const wl of WATER_LABELS) {
          if (cam.zoom < wl.minZoom) continue;
          if (
            wl.lon < cam.lon - vHalfLon ||
            wl.lon > cam.lon + vHalfLon ||
            wl.lat < cam.lat - vHalfLat ||
            wl.lat > cam.lat + vHalfLat
          ) {
            continue;
          }
          const wp = project(wl.lon, wl.lat);
          const isOcean = wl.kind === 'ocean';
          const isStrait = wl.kind === 'strait';
          const pxSize = isOcean
            ? Math.max(11, Math.min(18, 12 + (cam.zoom - 1) * 1.4))
            : isStrait
              ? Math.max(8, Math.min(11, 8.5 + (cam.zoom - 3) * 0.8))
              : Math.max(9.5, Math.min(13.5, 9.2 + (cam.zoom - 1.5) * 1.2));
          ctx.save();
          ctx.translate(wp.x, wp.y);
          if (wl.angle) ctx.rotate(wl.angle);
          ctx.font = `${isOcean ? '700' : '600'} ${pxSize * invScale}px "Vazirmatn", sans-serif`;
          ctx.fillStyle = isOcean
            ? 'rgba(125, 211, 252, 0.34)'
            : isStrait
              ? 'rgba(148, 218, 252, 0.56)'
              : 'rgba(125, 211, 252, 0.48)';
          ctx.strokeStyle = 'rgba(4, 10, 20, 0.45)';
          ctx.lineWidth = 2.0 * invScale;
          ctx.strokeText(wl.name, 0, 0);
          ctx.fillText(wl.name, 0, 0);
          ctx.restore();
        }
      }

      const lodTier: 'far' | 'mid' | 'close' =
        cam.zoom < 2.2 ? 'far' : cam.zoom < 4.0 ? 'mid' : 'close';
      const activeIntelAllies = new Set<string>();
      for (const t of st.secretTreaties) {
        if (t.kind === 'intel_share' && t.status === 'active') {
          if (t.proposerId === st.activePlayerCountryId) activeIntelAllies.add(t.recipientId);
          if (t.recipientId === st.activePlayerCountryId) activeIntelAllies.add(t.proposerId);
        }
      }
      const isCountryUnclaimed = (cId: string) =>
        st.isSelectionMode
          ? !(st.isOnlineMatch && st.claimedCountries[cId])
          : st.isOnlineMatch && !st.claimedCountries[cId];

      const validTargets = validTargetsRef.current;

      // 4. Render EVERY REAL Natural Earth 50m Country + Clipped Voronoi Provinces!
      for (const geom of atlas.list) {
        const localProvs = coreProvsByIso.get(geom.isoId);

        // Micro-territories with no playable province still draw cleanly as dark slate landmass
        if (!localProvs || localProvs.length === 0) {
          ctx.fillStyle = '#141e2e';
          ctx.fill(geom.path);
          ctx.strokeStyle = 'rgba(71, 95, 130, 0.35)';
          ctx.lineWidth = 0.65 * invScale;
          ctx.stroke(geom.path);
          continue;
        }

        // Fast viewport frustum culling per country bbox
        const b = geom.bounds;
        const viewHalfLon = (cw / 2 / scale / WORLD_W) * 360 + 4;
        const viewHalfLat = (ch / 2 / scale / WORLD_H) * 140 + 4;
        if (
          b.maxLon < cam.lon - viewHalfLon ||
          b.minLon > cam.lon + viewHalfLon ||
          b.maxLat < cam.lat - viewHalfLat ||
          b.minLat > cam.lat + viewHalfLat
        ) {
          continue;
        }

        const isSingle = localProvs.length === 1;

        if (isSingle) {
          const p = st.provinces[localProvs[0].id] ?? localProvs[0];
          const owner = st.countries[p.countryId];
          if (!owner) continue;
          const isSelected = p.id === st.selectedProvinceId;
          const isHovered = p.id === hoveredIdRef.current && !st.isTitleBackdrop;
          const isCountrySel = p.countryId === st.selectedCountryId && !st.selectedProvinceId;
          const isValid = validTargets.has(p.id);
          const isSource = st.orderMode.sourceProvinceId === p.id;

          const isUnclaimed = isCountryUnclaimed(p.countryId);
          ctx.fillStyle = isUnclaimed
            ? isSelected || isCountrySel
              ? '#475569'
              : isHovered
                ? '#334155'
                : '#1e293b'
            : getProvinceFill(p, owner, st.mapMode, isSelected, isHovered, isCountrySel, pulse);
          ctx.fill(geom.path);

          if (!isUnclaimed && p.supplyStatus === 'Encircled' && hatchPattern) {
            ctx.fillStyle = hatchPattern;
            ctx.fill(geom.path);
          }

          if (isValid) {
            ctx.fillStyle =
              st.orderMode.type === 'move'
                ? `rgba(16, 185, 129, ${0.26 + pulse * 0.16})`
                : `rgba(249, 115, 22, ${0.28 + pulse * 0.18})`;
            ctx.fill(geom.path);
          }

          if (isSelected || isSource) {
            ctx.strokeStyle = isSource ? '#38bdf8' : '#facc15';
            ctx.lineWidth = 2.4 * invScale;
            ctx.stroke(geom.path);
          } else if (isValid) {
            ctx.strokeStyle = st.orderMode.type === 'move' ? '#34d399' : '#fb923c';
            ctx.lineWidth = 1.9 * invScale;
            ctx.stroke(geom.path);
          }
        } else {
          // Multi-province major nation: clip to EXACT real Natural Earth 50m silhouette!
          ctx.save();
          ctx.clip(geom.path);

          for (const lp of localProvs) {
            const p = st.provinces[lp.id] ?? lp;
            const owner = st.countries[p.countryId];
            if (!owner) continue;
            const isSelected = p.id === st.selectedProvinceId;
            const isHovered = p.id === hoveredIdRef.current && !st.isTitleBackdrop;
            const isCountrySel = p.countryId === st.selectedCountryId && !st.selectedProvinceId;
            const isValid = validTargets.has(p.id);
            const isSource = st.orderMode.sourceProvinceId === p.id;

            ctx.beginPath();
            tracePoly(ctx, p.polygon);
            const isUnclaimed = isCountryUnclaimed(p.countryId);
            ctx.fillStyle = isUnclaimed
              ? isSelected || isCountrySel
                ? '#475569'
                : isHovered
                  ? '#334155'
                  : '#1e293b'
              : getProvinceFill(p, owner, st.mapMode, isSelected, isHovered, isCountrySel, pulse);
            ctx.fill();

            if (!isUnclaimed && p.supplyStatus === 'Encircled' && hatchPattern) {
              ctx.fillStyle = hatchPattern;
              ctx.fill();
            }

            if (isValid) {
              ctx.fillStyle =
                st.orderMode.type === 'move'
                  ? `rgba(16, 185, 129, ${0.28 + pulse * 0.18})`
                  : `rgba(249, 115, 22, ${0.28 + pulse * 0.18})`;
              ctx.fill();
            }

            // Internal province subdivision border (crisp GeoWar style!)
            if (lodTier !== 'far' || isSelected || isValid || isSource || p.countryId !== p.coreOwner) {
              ctx.strokeStyle = isSelected
                ? '#facc15'
                : isSource
                  ? '#38bdf8'
                  : isValid
                    ? st.orderMode.type === 'move'
                      ? '#34d399'
                      : '#fb923c'
                    : p.countryId !== p.coreOwner
                      ? 'rgba(255, 255, 255, 0.72)'
                      : 'rgba(226, 232, 240, 0.34)';
              ctx.lineWidth = (isSelected || isSource ? 2.4 : isValid ? 1.9 : 0.9) * invScale;
              ctx.stroke();
            }
          }

          ctx.restore();
        }

        // Exact crisp outer national border (with custom store skin theme for active player!)
        const isActivePlayerHome =
          !st.isTitleBackdrop &&
          st.countries[st.activePlayerCountryId]?.isoId === geom.isoId;
        const themeStyle = BORDER_THEME_COLORS[st.activeBorderTheme] ?? BORDER_THEME_COLORS.default;
        if (isActivePlayerHome && st.activeBorderTheme !== 'default') {
          ctx.strokeStyle = themeStyle.glow;
          ctx.lineWidth = (lodTier === 'far' ? 4.4 : 5.2) * invScale;
          ctx.stroke(geom.path);
          ctx.strokeStyle = themeStyle.stroke;
          ctx.lineWidth = (lodTier === 'far' ? 1.8 : 2.3) * invScale;
          ctx.stroke(geom.path);
        } else {
          ctx.strokeStyle = 'rgba(241, 245, 249, 0.56)';
          ctx.lineWidth = (lodTier === 'far' ? 0.95 : 1.35) * invScale;
          ctx.stroke(geom.path);
        }
      }

      // 5. Sea Routes (at mid/close zoom or Supply/Amphibious mode)
      const showSea = cam.zoom >= 2.2 || st.mapMode === 'supply' || st.orderMode.type === 'amphibious';
      if (showSea) {
        const drawnSea = new Set<string>();
        ctx.strokeStyle =
          st.orderMode.type === 'amphibious'
            ? 'rgba(56, 189, 248, 0.52)'
            : 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = (st.orderMode.type === 'amphibious' ? 1.7 : 0.9) * invScale;
        ctx.setLineDash([4 * invScale, 4 * invScale]);
        ctx.beginPath();
        for (const p of Object.values(st.provinces)) {
          for (const sId of p.seaRoutes) {
            const key = p.id < sId ? `${p.id}|${sId}` : `${sId}|${p.id}`;
            if (drawnSea.has(key)) continue;
            drawnSea.add(key);
            const s = st.provinces[sId];
            if (!s || Math.abs(p.center.lon - s.center.lon) > 180) continue;
            const a = project(p.center.lon, p.center.lat);
            const b = project(s.center.lon, s.center.lat);
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 6. EXACT REAL SHARED-BORDER GLOWING WAR FRONTLINES (topojson.mesh!)
      if (!st.isSelectionMode) {
        const drawnWarPairs = new Set<string>();
        for (const cA of Object.values(st.countries)) {
          if (isCountryUnclaimed(cA.id)) continue;
          for (const [bId, rel] of Object.entries(cA.diplomacy)) {
            if (rel.status !== 'War') continue;
            if (isCountryUnclaimed(bId)) continue;
            const key = cA.id < bId ? `${cA.id}|${bId}` : `${bId}|${cA.id}`;
            if (drawnWarPairs.has(key)) continue;
            drawnWarPairs.add(key);
            const cB = st.countries[bId];
            if (!cB || !cA.neighbors.includes(bId)) continue;

            const lines = getExactSharedBorderLines(cA.isoId, cB.isoId);
            if (lines.length === 0) continue;

            ctx.beginPath();
            for (const line of lines) {
              if (line.length < 2) continue;
              let prevLon = line[0].lon;
              const p0 = project(line[0].lon, line[0].lat);
              ctx.moveTo(p0.x, p0.y);
              for (let i = 1; i < line.length; i++) {
                const lon = line[i].lon;
                const p = project(lon, line[i].lat);
                if (Math.abs(lon - prevLon) > 180) ctx.moveTo(p.x, p.y);
                else ctx.lineTo(p.x, p.y);
                prevLon = lon;
              }
            }
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 + pulse * 0.35})`;
            ctx.lineWidth = (lodTier === 'far' ? 4.8 : 6.4) * invScale;
            ctx.stroke();

            ctx.strokeStyle = `rgba(254, 226, 226, ${0.82 + pulse * 0.18})`;
            ctx.lineWidth = 1.9 * invScale;
            ctx.stroke();
          }
        }
      }

      // 7. Far Zoom (or Selection Mode): Bold Persian Country Names in Lalezar display font!
      if (lodTier === 'far' || st.isSelectionMode) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl';
        for (const c of Object.values(st.countries)) {
          if (c.capitulated || (!c.isMajor && cam.zoom < 1.85)) continue;
          const owned = Object.values(st.provinces).filter((p) => p.countryId === c.id);
          if (owned.length === 0) continue;
          const pos = project(c.labelPos.lon, c.labelPos.lat);
          const screenPx = c.isMajor
            ? Math.max(11, Math.min(18, 11 + (cam.zoom - 1) * 4.5))
            : Math.max(8, Math.min(11, 7 + (cam.zoom - 1) * 2.5));
          const fontSize = screenPx * invScale;
          const unclaimed = isCountryUnclaimed(c.id);
          const ownerDisplayName = st.isOnlineMatch ? st.claimedCountries[c.id] : null;
          ctx.font = `${c.isMajor ? '400' : '600'} ${fontSize}px "${c.isMajor ? 'Lalezar' : 'Vazirmatn'}", sans-serif`;
          ctx.lineWidth = 3.2 * invScale;
          ctx.strokeStyle = 'rgba(4, 8, 16, 0.92)';
          ctx.strokeText(c.shortName, pos.x, pos.y);
          ctx.fillStyle =
            c.id === st.activePlayerCountryId && !st.isSelectionMode
              ? '#fef08a'
              : unclaimed
                ? c.isMajor
                  ? '#cbd5e1'
                  : 'rgba(148, 163, 184, 0.78)'
                : c.isMajor
                  ? '#f8fafc'
                  : 'rgba(226, 232, 240, 0.85)';
          ctx.fillText(c.shortName, pos.x, pos.y);

          if (ownerDisplayName && st.isOnlineMatch) {
            const subFont = Math.max(8, Math.min(10.5, 8.2 + (cam.zoom - 1) * 0.6)) * invScale;
            ctx.font = `700 ${subFont}px "Vazirmatn", sans-serif`;
            ctx.lineWidth = 2.4 * invScale;
            ctx.strokeStyle = 'rgba(4, 8, 16, 0.92)';
            ctx.strokeText(ownerDisplayName, pos.x, pos.y + fontSize * 0.92);
            ctx.fillStyle = '#fde047';
            ctx.fillText(ownerDisplayName, pos.x, pos.y + fontSize * 0.92);
          }
        }
      }

      // 8. Mid & Close Zoom: Crisp Persian Province/City Markers, Icons, Supply Dots & Garrisons
      if (lodTier === 'mid' || lodTier === 'close') {
        const viewHalfLon = (cw / 2 / scale / WORLD_W) * 360 + 2;
        const viewHalfLat = (ch / 2 / scale / WORLD_H) * 140 + 2;

        for (const p of Object.values(st.provinces)) {
          if (
            p.center.lon < cam.lon - viewHalfLon ||
            p.center.lon > cam.lon + viewHalfLon ||
            p.center.lat < cam.lat - viewHalfLat ||
            p.center.lat > cam.lat + viewHalfLat
          ) {
            continue;
          }
          const owner = st.countries[p.countryId];
          if (!owner) continue;
          if (!owner.isMajor && lodTier === 'mid' && cam.zoom < 2.9) continue;

          const pos = project(p.center.lon, p.center.lat);
          const isCapital = p.id === owner.capitalProvinceId;
          const cityName = p.cities[0]?.name ?? p.name;

          const r = (isCapital ? 5.6 : lodTier === 'close' ? 4.3 : 3.2) * invScale;
          ctx.save();
          ctx.translate(pos.x, pos.y);

          if (p.blockaded) {
            ctx.beginPath();
            ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(248, 113, 113, ${0.6 + pulse * 0.35})`;
            ctx.lineWidth = 1.5 * invScale;
            ctx.stroke();
          }

          if (isCapital) {
            ctx.beginPath();
            for (let i = 0; i < 10; i++) {
              const ang = (i * Math.PI) / 5 - Math.PI / 2;
              const rad = i % 2 === 0 ? r * 1.4 : r * 0.6;
              if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
              else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
            }
            ctx.closePath();
            ctx.fillStyle = '#facc15';
            ctx.fill();
            ctx.strokeStyle = '#050a14';
            ctx.lineWidth = 1.2 * invScale;
            ctx.stroke();
          } else if (p.primaryType === 'Fortress') {
            ctx.beginPath();
            ctx.moveTo(0, -r * 1.15);
            ctx.lineTo(r * 1.05, 0);
            ctx.lineTo(0, r * 1.15);
            ctx.lineTo(-r * 1.05, 0);
            ctx.closePath();
            ctx.fillStyle = '#e2e8f0';
            ctx.fill();
            ctx.strokeStyle = '#050a14';
            ctx.lineWidth = 1 * invScale;
            ctx.stroke();
          } else if (p.primaryType === 'Port') {
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fillStyle = '#38bdf8';
            ctx.fill();
            ctx.strokeStyle = '#050a14';
            ctx.lineWidth = 1 * invScale;
            ctx.stroke();
          } else if (p.primaryType === 'Industrial') {
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#050a14';
            ctx.lineWidth = 1 * invScale;
            ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
            ctx.strokeRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
            ctx.fillStyle = '#e2e8f0';
            ctx.fill();
            ctx.strokeStyle = '#050a14';
            ctx.lineWidth = 0.9 * invScale;
            ctx.stroke();
          }

          // Supply Status Dot
          const supplyColor =
            p.supplyStatus === 'Encircled'
              ? '#ef4444'
              : p.supplyStatus === 'Low'
                ? '#f59e0b'
                : '#10b981';
          ctx.beginPath();
          ctx.arc(r * 1.15, -r * 0.95, 2.3 * invScale, 0, Math.PI * 2);
          ctx.fillStyle = supplyColor;
          ctx.fill();
          ctx.strokeStyle = '#050a14';
          ctx.lineWidth = 0.7 * invScale;
          ctx.stroke();

          // Live capture progress bar if contested
          if (p.captureProgress < 100) {
            const bw = 28 * invScale;
            const bh = 3.5 * invScale;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.fillRect(-bw / 2, r * 1.65, bw, bh);
            ctx.fillStyle = '#f97316';
            ctx.fillRect(-bw / 2, r * 1.65, bw * (p.captureProgress / 100), bh);
          }

          // Persian City Label in Vazirmatn
          const fontSize = (lodTier === 'close' ? 11.2 : 9) * invScale;
          ctx.font = `${isCapital ? '800' : '600'} ${fontSize}px "Vazirmatn", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.direction = 'rtl';
          const labelY = p.captureProgress < 100 ? r * 2.5 : r * 1.35;
          ctx.lineWidth = 2.8 * invScale;
          ctx.strokeStyle = 'rgba(5, 10, 18, 0.94)';
          ctx.strokeText(cityName, 0, labelY);
          ctx.fillStyle = isCapital ? '#fef08a' : '#f1f5f9';
          ctx.fillText(cityName, 0, labelY);

          // Live Garrison Troop Count Badge at close zoom (respects Hotseat secrecy!)
          if (lodTier === 'close' && !st.isTitleBackdrop) {
            const isOtherHuman =
              st.humanCountryIds.includes(p.countryId) &&
              p.countryId !== st.activePlayerCountryId &&
              !activeIntelAllies.has(p.countryId);
            const badgeText = isOtherHuman ? '؟' : `${totalUnits(p.garrison)}`;
            const bFont = 9 * invScale;
            ctx.font = `700 ${bFont}px "JetBrains Mono", monospace`;
            const tw = Math.max(18 * invScale, ctx.measureText(badgeText).width + 9 * invScale);
            const th = 12.5 * invScale;
            ctx.fillStyle = 'rgba(7, 12, 22, 0.92)';
            ctx.strokeStyle = owner.color;
            ctx.lineWidth = 1.25 * invScale;
            ctx.beginPath();
            ctx.roundRect(-tw / 2, -r * 1.5 - th, tw, th, 3 * invScale);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(badgeText, 0, -r * 1.5 - th / 2 + 0.5 * invScale);
          }

          ctx.restore();
        }

        // 8b. Dense Real-World Cities LOD Layer (with simple screen-space collision culling)
        const placedBoxes: { x: number; y: number; w: number; h: number }[] = [];
        for (const p of Object.values(st.provinces)) {
          if (
            p.center.lon < cam.lon - viewHalfLon ||
            p.center.lon > cam.lon + viewHalfLon ||
            p.center.lat < cam.lat - viewHalfLat ||
            p.center.lat > cam.lat + viewHalfLat
          ) {
            continue;
          }
          const pp = project(p.center.lon, p.center.lat);
          const sx = (pp.x - cProj.x) * scale + cw / 2;
          const sy = (pp.y - cProj.y) * scale + ch / 2;
          placedBoxes.push({ x: sx - 30, y: sy - 16, w: 60, h: 32 });
        }

        const extraFontPx = lodTier === 'close' ? 9.5 : 8.2;
        ctx.font = `500 ${extraFontPx * invScale}px "Vazirmatn", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.direction = 'rtl';

        for (const p of Object.values(st.provinces)) {
          if (p.cities.length <= 1) continue;
          if (
            p.center.lon < cam.lon - viewHalfLon - 8 ||
            p.center.lon > cam.lon + viewHalfLon + 8 ||
            p.center.lat < cam.lat - viewHalfLat - 8 ||
            p.center.lat > cam.lat + viewHalfLat + 8
          ) {
            continue;
          }
          for (let ci = 1; ci < p.cities.length; ci++) {
            const city = p.cities[ci];
            const imp = city.importance ?? 2;
            const minZ = imp === 1 ? 2.1 : imp === 2 ? 3.2 : 4.4;
            if (cam.zoom < minZ) continue;
            if (
              city.lon < cam.lon - viewHalfLon ||
              city.lon > cam.lon + viewHalfLon ||
              city.lat < cam.lat - viewHalfLat ||
              city.lat > cam.lat + viewHalfLat
            ) {
              continue;
            }
            const cp = project(city.lon, city.lat);
            const sx = (cp.x - cProj.x) * scale + cw / 2;
            const sy = (cp.y - cProj.y) * scale + ch / 2;

            // Dot always draws nicely when zoomed enough
            const dr = (city.type === 'Port' ? 2.2 : city.type === 'Airbase' ? 2.1 : 1.7) * invScale;
            ctx.beginPath();
            ctx.arc(cp.x, cp.y, dr, 0, Math.PI * 2);
            ctx.fillStyle =
              city.type === 'Port'
                ? 'rgba(56, 189, 248, 0.85)'
                : city.type === 'Industrial'
                  ? 'rgba(251, 191, 36, 0.85)'
                  : city.type === 'Airbase'
                    ? 'rgba(192, 132, 252, 0.85)'
                    : 'rgba(226, 232, 240, 0.72)';
            ctx.fill();

            // Check simple box overlap before drawing label
            const estW = Math.max(36, city.name.length * 6.4);
            const box = { x: sx - estW / 2, y: sy + 2, w: estW, h: 14 };
            let overlaps = false;
            for (const b of placedBoxes) {
              if (
                box.x < b.x + b.w &&
                box.x + box.w > b.x &&
                box.y < b.y + b.h &&
                box.y + box.h > b.y
              ) {
                overlaps = true;
                break;
              }
            }
            if (overlaps) continue;
            placedBoxes.push(box);

            ctx.lineWidth = 2.0 * invScale;
            ctx.strokeStyle = 'rgba(4, 9, 18, 0.9)';
            ctx.strokeText(city.name, cp.x, cp.y + dr * 1.4);
            ctx.fillStyle = 'rgba(226, 232, 240, 0.86)';
            ctx.fillText(city.name, cp.x, cp.y + dr * 1.4);
          }
        }
      }

      // 9. Hover Trajectory Arrow during Tactical Order Mode
      if (st.orderMode.type !== 'none' && st.orderMode.sourceProvinceId && hoveredIdRef.current) {
        const src = st.provinces[st.orderMode.sourceProvinceId];
        const tgt = st.provinces[hoveredIdRef.current];
        if (src && tgt && validTargets.has(tgt.id)) {
          const a = project(src.center.lon, src.center.lat);
          const b = project(tgt.center.lon, tgt.center.lat);
          drawCurvedArrow(
            ctx,
            a.x,
            a.y,
            b.x,
            b.y,
            st.orderMode.type === 'move' ? '#34d399' : st.orderMode.type === 'airstrike' ? '#c084fc' : '#fb923c',
            invScale,
            0.9,
            true
          );
        }
      }

      // 10. Animated Battle / Airstrike / Capture Vectors
      const now = performance.now();
      for (const anim of st.animations) {
        const progress = (now - anim.startedAt) / anim.duration;
        if (progress < 0 || progress > 1) continue;
        const a = project(anim.fromLon, anim.fromLat);
        const b = project(anim.toLon, anim.toLat);
        const alpha = 1 - Math.pow(progress, 2);

        if (anim.kind === 'capture') {
          const radius = (8 + progress * 38) * invScale;
          ctx.beginPath();
          ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba('#facc15', alpha);
          ctx.lineWidth = 2.6 * invScale;
          ctx.stroke();
          drawCurvedArrow(ctx, a.x, a.y, b.x, b.y, '#facc15', invScale, alpha, false, progress);
        } else if (anim.kind === 'airstrike' || anim.kind === 'airborne') {
          drawCurvedArrow(ctx, a.x, a.y, b.x, b.y, '#a78bfa', invScale, alpha, false, progress);
          const ringR = (6 + progress * 24) * invScale;
          ctx.beginPath();
          ctx.arc(b.x, b.y, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba('#c084fc', alpha * 0.85);
          ctx.lineWidth = 1.8 * invScale;
          ctx.stroke();
        } else {
          drawCurvedArrow(ctx, a.x, a.y, b.x, b.y, '#ef4444', invScale, alpha, false, progress);
        }
      }

      ctx.restore();
      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [atlas, coreProvsByIso]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (isTitleBackdrop) return;
    targetCamRef.current = null;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startLon: camRef.current.lon,
      startLat: camRef.current.lat,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isTitleBackdrop) return;
    const drag = dragRef.current;
    if (drag.active && canvasRef.current) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      const rect = canvasRef.current.getBoundingClientRect();
      const baseScale = Math.max(rect.width / WORLD_W, rect.height / WORLD_H) * 0.92;
      const scale = baseScale * camRef.current.zoom;
      const dLon = (-dx / scale / WORLD_W) * 360;
      const dLat = (dy / scale / WORLD_H) * 138;
      camRef.current.lon = clampLon(drag.startLon + dLon);
      camRef.current.lat = clampLat(drag.startLat + dLat);
      setTooltip(null);
      return;
    }

    const hit = hitTestProvince(e.clientX, e.clientY);
    if (hit) {
      hoveredIdRef.current = hit.id;
      const rect = containerRef.current?.getBoundingClientRect();
      setTooltip({
        x: e.clientX - (rect?.left ?? 0),
        y: e.clientY - (rect?.top ?? 0),
        provinceId: hit.id,
      });
    } else {
      hoveredIdRef.current = null;
      setTooltip(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isTitleBackdrop) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) return;

    const hit = hitTestProvince(e.clientX, e.clientY);
    if (!hit) {
      onBackgroundClick();
      return;
    }
    if (orderMode.type !== 'none' && validTargetsSet.has(hit.id)) {
      onOrderTargetClick(hit.id);
      return;
    }
    onSelectProvince(hit.id);
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (isTitleBackdrop) return;
    zoomBy(e.deltaY < 0 ? 1.2 : 0.84, e.clientX, e.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (isTitleBackdrop || e.touches.length !== 2) {
      pinchDistRef.current = null;
      return;
    }
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    if (pinchDistRef.current !== null && pinchDistRef.current > 0) {
      zoomBy(dist / pinchDistRef.current);
    }
    pinchDistRef.current = dist;
  };

  const hoveredProv = tooltip ? provinces[tooltip.provinceId] : null;
  const hoveredOwner = hoveredProv ? countries[hoveredProv.countryId] : null;
  const hasIntelOnHovered =
    hoveredProv &&
    (hoveredProv.countryId === activePlayerCountryId ||
      !humanCountryIds.includes(hoveredProv.countryId) ||
      secretTreaties.some(
        (t) =>
          t.kind === 'intel_share' &&
          t.status === 'active' &&
          ((t.proposerId === activePlayerCountryId && t.recipientId === hoveredProv.countryId) ||
            (t.recipientId === activePlayerCountryId && t.proposerId === hoveredProv.countryId))
      ));

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-[#060b14] cursor-grab active:cursor-grabbing"
      onWheel={handleWheel}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => {
        pinchDistRef.current = null;
      }}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
          hoveredIdRef.current = null;
          setTooltip(null);
        }}
      />

      {/* Zoom Controls (bottom-left in RTL) */}
      {!isTitleBackdrop && (
        <div className="pointer-events-auto absolute bottom-5 left-5 flex flex-col gap-1 z-10">
          <button
            type="button"
            onClick={() => zoomBy(1.36)}
            aria-label="بزرگ‌نمایی"
            className="w-9 h-9 flex items-center justify-center rounded bg-[#0a1324]/92 border border-slate-700/75 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(0.74)}
            aria-label="کوچک‌نمایی"
            className="w-9 h-9 flex items-center justify-center rounded bg-[#0a1324]/92 border border-slate-700/75 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const cap = provinces[countries[activePlayerCountryId]?.capitalProvinceId];
              if (cap) {
                targetCamRef.current = { lon: cap.center.lon, lat: cap.center.lat, zoom: 4.5 };
              }
            }}
            aria-label="تمرکز روی پایتخت"
            title="تمرکز روی پایتخت"
            className="w-9 h-9 flex items-center justify-center rounded bg-[#0a1324]/92 border border-slate-700/75 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Active Order Banner */}
      {!isTitleBackdrop && orderMode.type !== 'none' && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-10 px-4 py-1.5 rounded bg-[#0c1424]/95 border border-amber-500/60 text-amber-200 text-xs font-semibold">
          {orderMode.type === 'attack' && 'یک استان دشمن هم‌مرز برای حمله انتخاب کنید'}
          {orderMode.type === 'move' && 'یک استان خودی متصل برای جابه‌جایی نیرو انتخاب کنید'}
          {orderMode.type === 'amphibious' && 'یک بندر دشمن متصل دریایی برای تهاجم آبی‌خاکی انتخاب کنید'}
          {orderMode.type === 'bombard' && 'یک استان دشمن هم‌مرز برای گلوله‌باران توپخانه انتخاب کنید'}
          {orderMode.type === 'airstrike' && 'یک هدف دشمن در برد پایگاه هوایی برای بمباران انتخاب کنید'}
          {orderMode.type === 'airborne' && 'یک شهر دشمن در برد برای فرود چتربازان انتخاب کنید'}
        </div>
      )}

      {/* Hover Tooltip */}
      {!isTitleBackdrop && tooltip && hoveredProv && hoveredOwner && (
        <div
          className="pointer-events-none fixed z-30 w-56 px-3 py-2 rounded bg-[#09101e]/96 border border-slate-700/80 shadow-xl text-right"
          style={{
            left: Math.min(window.innerWidth - 235, Math.max(12, tooltip.x - 230)),
            top: Math.max(60, Math.min(window.innerHeight - 130, tooltip.y + 18)),
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white truncate">
              {hoveredProv.name}
            </span>
            <span className="text-[11px] text-slate-400 shrink-0">
              {TERRAIN_META[hoveredProv.terrain].label}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1.5">
            {isSelectionMode || (isOnlineMatch && !claimedCountries[hoveredOwner.id]) ? (
              <span className="text-amber-300 font-semibold">
                {isOnlineMatch && claimedCountries[hoveredOwner.id]
                  ? `${hoveredOwner.shortName} · ${claimedCountries[hoveredOwner.id]}`
                  : `${hoveredOwner.shortName} · خالی و آماده تصاحب`}
              </span>
            ) : (
              <>
                <span
                  className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: hoveredOwner.color }}
                />
                <span className="truncate">{hoveredOwner.shortName}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span
                  className={
                    hoveredProv.supplyStatus === 'Encircled'
                      ? 'text-red-400 font-semibold'
                      : hoveredProv.supplyStatus === 'Low'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }
                >
                  {SUPPLY_LABELS[hoveredProv.supplyStatus]}
                </span>
              </>
            )}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800 pt-1">
            {isSelectionMode ? (
              <span className="text-sky-300">برای مشاهده آمار نظامی و غذایی کلیک کنید</span>
            ) : (
              <>
                <span>
                  پادگان:{' '}
                  <strong className="font-mono-num text-slate-100">
                    {hasIntelOnHovered ? totalUnits(hoveredProv.garrison) : 'مخفی'}
                  </strong>
                </span>
                <span>
                  دژ <strong className="font-mono-num text-slate-100">{hoveredProv.fortification}</strong>
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

function getProvinceFill(
  p: Province,
  owner: Country,
  mapMode: MapMode,
  isSelected: boolean,
  isHovered: boolean,
  isCountrySel: boolean,
  pulse: number
): string {
  if (mapMode === 'political') {
    const baseAlpha = isSelected ? 0.88 : isHovered ? 0.78 : isCountrySel ? 0.72 : owner.isMajor ? 0.62 : 0.44;
    return hexToRgba(owner.color, baseAlpha);
  }
  if (mapMode === 'supply') {
    return p.supplyStatus === 'Encircled'
      ? `rgba(220, 38, 38, ${0.46 + pulse * 0.24})`
      : p.supplyStatus === 'Low'
        ? 'rgba(217, 119, 6, 0.56)'
        : 'rgba(16, 185, 129, 0.5)';
  }
  if (mapMode === 'fortifications') {
    const fortColors = ['#1e293b', '#334155', '#475569', '#0284c7', '#d97706', '#dc2626'];
    return hexToRgba(fortColors[Math.min(5, Math.max(0, p.fortification))], 0.82);
  }
  if (mapMode === 'economy') {
    const score = p.economy + p.buildings.factory * 18 + p.oilProduction * 0.8;
    return score >= 95
      ? 'rgba(234, 179, 8, 0.8)'
      : score >= 60
        ? 'rgba(16, 185, 129, 0.68)'
        : score >= 35
          ? 'rgba(14, 116, 144, 0.64)'
          : 'rgba(30, 41, 59, 0.76)';
  }
  return hexToRgba(TERRAIN_META[p.terrain].color, 0.78);
}

function drawCurvedArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  invScale: number,
  alpha: number,
  dashed: boolean,
  progress = 1
) {
  const mx = (x1 + x2) * 0.5;
  const my = (y1 + y2) * 0.5;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const nx = -dy / dist;
  const ny = dx / dist;
  const curveOffset = Math.min(40 * invScale, dist * 0.2);
  const cx = mx + nx * curveOffset;
  const cy = my + ny * curveOffset;

  ctx.save();
  ctx.strokeStyle = hexToRgba(color, alpha);
  ctx.fillStyle = hexToRgba(color, alpha);
  ctx.lineWidth = 2.6 * invScale;
  if (dashed) ctx.setLineDash([6 * invScale, 4 * invScale]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  const t = Math.min(1, Math.max(0, progress));
  const px = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2;
  const py = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2;
  const ang = Math.atan2(
    2 * (1 - t) * (cy - y1) + 2 * t * (y2 - cy),
    2 * (1 - t) * (cx - x1) + 2 * t * (x2 - cx)
  );
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(6 * invScale, 0);
  ctx.lineTo(-4 * invScale, 4 * invScale);
  ctx.lineTo(-4 * invScale, -4 * invScale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

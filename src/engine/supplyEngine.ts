import { Country, Province } from '../types/game';

/**
 * Checks whether two factions can pass supply through each other's provinces
 * (same owner, allied, or vassal/overlord).
 */
export function isSupplyFriendly(
  a: string,
  b: string,
  countries: Record<string, Country>
): boolean {
  if (a === b) return true;
  const rel = countries[a]?.diplomacy[b]?.status;
  return rel === 'Alliance' || rel === 'Vassal' || rel === 'Overlord';
}

/**
 * Runs a multi-source BFS supply connectivity check for every faction.
 * Updates `supplyStatus`, `supplyDistance`, and `blockaded` on every province.
 * Returns the IDs of provinces that newly became encircled.
 */
export function recomputeSupplyNetwork(
  countries: Record<string, Country>,
  provinces: Record<string, Province>
): string[] {
  const prevEncircled = new Set<string>();
  for (const p of Object.values(provinces)) {
    if (p.supplyStatus === 'Encircled') prevEncircled.add(p.id);
  }

  // First, evaluate naval blockades on port provinces
  for (const p of Object.values(provinces)) {
    p.blockaded = false;
    if (p.buildings.port <= 0 && p.primaryType !== 'Port') continue;

    let enemyFleetThreat = 0;
    let friendlyFleetCover = p.garrison.naval;

    for (const seaId of p.seaRoutes) {
      const seaNeighbor = provinces[seaId];
      if (!seaNeighbor) continue;
      if (isSupplyFriendly(p.countryId, seaNeighbor.countryId, countries)) {
        friendlyFleetCover += seaNeighbor.garrison.naval * 0.4;
      } else {
        const rel = countries[p.countryId]?.diplomacy[seaNeighbor.countryId]?.status;
        if (rel === 'War') {
          enemyFleetThreat += seaNeighbor.garrison.naval;
        }
      }
    }

    if (enemyFleetThreat >= 3 && enemyFleetThreat > friendlyFleetCover * 1.15) {
      p.blockaded = true;
    }
  }

  // Per-faction BFS from Capital & unblocked Ports (plus connected level-3+ Supply Hubs)
  for (const country of Object.values(countries)) {
    const ownedProvs = Object.values(provinces).filter(
      (p) => p.countryId === country.id
    );
    if (ownedProvs.length === 0) continue;

    const visited = new Map<string, number>(); // provinceId -> weighted hop distance
    const queue: { id: string; dist: number }[] = [];

    // 1. Seed active Capital
    const cap = provinces[country.capitalProvinceId];
    if (cap && cap.countryId === country.id) {
      visited.set(cap.id, 0);
      queue.push({ id: cap.id, dist: 0 });
    }

    // 2. Seed unblocked level-2+ Ports or core capital-connected maritime hubs
    for (const p of ownedProvs) {
      if (p.blockaded) continue;
      if (p.buildings.port >= 2) {
        if (!visited.has(p.id)) {
          visited.set(p.id, 1);
          queue.push({ id: p.id, dist: 1 });
        }
      } else if (p.buildings.supplyHub >= 4) {
        if (!visited.has(p.id)) {
          visited.set(p.id, 1);
          queue.push({ id: p.id, dist: 1 });
        }
      }
    }

    // Fallback: if country lost its capital AND has no port, allow highest-VP intact hub
    // to supply only its immediate neighbors (so small landlocked remnants still feel fair)
    if (queue.length === 0) {
      const fallback = ownedProvs.slice().sort((a, b) => b.victoryPoints - a.victoryPoints)[0];
      if (fallback) {
        visited.set(fallback.id, 2);
        queue.push({ id: fallback.id, dist: 2 });
      }
    }

    // BFS across friendly land neighbors AND unblocked friendly sea routes
    while (queue.length > 0) {
      queue.sort((a, b) => a.dist - b.dist);
      const curr = queue.shift()!;
      const p = provinces[curr.id];
      if (!p) continue;

      const hubBonus = p.buildings.supplyHub >= 3 ? 0 : 1;
      const stepCost = Math.max(0.5, hubBonus === 0 ? 0.5 : 1 - (p.infrastructure - 1) * 0.1);

      for (const nId of p.landNeighbors) {
        const n = provinces[nId];
        if (!n || !isSupplyFriendly(country.id, n.countryId, countries)) continue;
        const nextDist = curr.dist + stepCost;
        const prev = visited.get(nId);
        if (prev === undefined || nextDist < prev) {
          visited.set(nId, nextDist);
          queue.push({ id: nId, dist: nextDist });
        }
      }

      // Sea route supply transfer between unblocked friendly ports
      if (!p.blockaded && (p.buildings.port >= 1 || p.primaryType === 'Port')) {
        for (const sId of p.seaRoutes) {
          const s = provinces[sId];
          if (!s || s.blockaded) continue;
          if (!isSupplyFriendly(country.id, s.countryId, countries)) continue;
          if (s.buildings.port < 1 && s.primaryType !== 'Port') continue;
          const nextDist = curr.dist + 1.25;
          const prev = visited.get(sId);
          if (prev === undefined || nextDist < prev) {
            visited.set(sId, nextDist);
            queue.push({ id: sId, dist: nextDist });
          }
        }
      }
    }

    // Apply calculated supply status to each owned province
    for (const p of ownedProvs) {
      const dist = visited.get(p.id);
      if (dist === undefined) {
        p.supplyStatus = 'Encircled';
        p.supplyDistance = -1;
      } else {
        p.supplyDistance = Number(dist.toFixed(1));
        const reach = 3.2 + p.buildings.supplyHub * 0.9 + p.infrastructure * 0.45;
        p.supplyStatus = dist <= reach && !p.blockaded ? 'Supplied' : 'Low';
      }
    }
  }

  const newlyEncircled: string[] = [];
  for (const p of Object.values(provinces)) {
    if (p.supplyStatus === 'Encircled' && !prevEncircled.has(p.id)) {
      newlyEncircled.push(p.id);
    }
  }
  return newlyEncircled;
}

/** Applies turn attrition to encircled garrisons and slight stability loss. */
export function applyEncirclementAttrition(provinces: Record<string, Province>): string[] {
  const suffered: string[] = [];
  for (const p of Object.values(provinces)) {
    if (p.supplyStatus !== 'Encircled') continue;
    const total =
      p.garrison.infantry +
      p.garrison.armor +
      p.garrison.artillery +
      p.garrison.air +
      p.garrison.naval +
      p.garrison.paratroopers;
    if (total <= 0) continue;

    p.garrison.infantry = Math.max(0, Math.floor(p.garrison.infantry * 0.88));
    p.garrison.armor = Math.max(0, Math.floor(p.garrison.armor * 0.84));
    p.garrison.artillery = Math.max(0, Math.floor(p.garrison.artillery * 0.86));
    p.garrison.air = Math.max(0, Math.floor(p.garrison.air * 0.85));
    p.garrison.paratroopers = Math.max(0, Math.floor(p.garrison.paratroopers * 0.86));
    p.stability = Math.max(12, p.stability - 6);
    suffered.push(p.id);
  }
  return suffered;
}

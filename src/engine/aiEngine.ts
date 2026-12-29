import {
  UNIT_SPECS,
  buildingUpgradeCost,
  totalUnits,
} from '../data/constants';
import {
  Country,
  Difficulty,
  EventLogEntry,
  MapAnimation,
  Province,
} from '../types/game';
import {
  buildBattleForecast,
  canAirstrike,
  declareWarBetween,
  executeAirstrike,
  executeBattle,
} from './combatEngine';

export interface AITurnResult {
  events: EventLogEntry[];
  animations: MapAnimation[];
}

/**
 * Runs one autonomous strategic AI tick for all non-human factions.
 * AI respects personality (Expansionist / Defensive / Balanced), difficulty,
 * threat evaluation, encirclement opportunities, and economy upgrades.
 */
export function runAITurns(
  countries: Record<string, Country>,
  provinces: Record<string, Province>,
  humanCountryIds: string[],
  difficulty: Difficulty,
  turn: number,
  dateStr: string,
  worldTension: number
): AITurnResult {
  const events: EventLogEntry[] = [];
  const animations: MapAnimation[] = [];
  const humanSet = new Set(humanCountryIds);

  const aggressionMult = difficulty === 'Hard' ? 1.35 : difficulty === 'Easy' ? 0.65 : 1.0;

  // Difficulty resource stipend for Hard AI
  if (difficulty === 'Hard') {
    for (const c of Object.values(countries)) {
      if (humanSet.has(c.id) || c.capitulated) continue;
      c.treasury += 28;
      c.manpower += 22;
      c.oil += 18;
    }
  }

  for (const country of Object.values(countries)) {
    if (humanSet.has(country.id) || country.capitulated) continue;
    // Keep neutral micro-states mostly defensive unless already at war
    if (!country.isMajor && !Object.values(country.diplomacy).some((r) => r.status === 'War')) {
      continue;
    }

    const owned = Object.values(provinces).filter((p) => p.countryId === country.id);
    if (owned.length === 0) continue;

    // 1. Identify enemy border provinces & threatened home provinces
    const atWarWith = Object.entries(country.diplomacy)
      .filter(([, rel]) => rel.status === 'War')
      .map(([id]) => id);

    // 2. Opportunistic war declarations based on personality & tension
    if (atWarWith.length === 0 && country.isMajor && Math.random() < (country.personality === 'Expansionist' ? 0.08 : country.personality === 'Balanced' ? 0.035 : 0.01) * aggressionMult * (0.5 + worldTension / 120)) {
      const borderNeighbors = new Set<string>();
      for (const p of owned) {
        for (const nId of p.landNeighbors) {
          const n = provinces[nId];
          if (!n || n.countryId === country.id) continue;
          const rel = country.diplomacy[n.countryId];
          if (!rel || rel.status !== 'Neutral' || rel.truceTurns > 0) continue;
          if (rel.opinion < -15 || country.personality === 'Expansionist') {
            borderNeighbors.add(n.countryId);
          }
        }
      }
      const myStrength = owned.reduce((s, p) => s + totalUnits(p.garrison), 0);
      for (const targetId of borderNeighbors) {
        const enemyProvs = Object.values(provinces).filter((p) => p.countryId === targetId);
        const enemyStrength = enemyProvs.reduce((s, p) => s + totalUnits(p.garrison), 0);
        if (myStrength > enemyStrength * (country.personality === 'Expansionist' ? 1.05 : 1.3)) {
          declareWarBetween(countries, country.id, targetId);
          atWarWith.push(targetId);
          events.push({
            id: `ai_war_${turn}_${country.id}_${targetId}`,
            turn,
            dateStr,
            category: 'diplomacy',
            message: `${country.shortName} به ${countries[targetId].shortName} اعلام جنگ کرد.`,
            countryId: country.id,
            tone: 'danger',
          });
          break;
        }
      }
    }

    // 3. Economy & Fortification upgrades
    if (country.treasury >= 130) {
      const targetProv =
        atWarWith.length > 0
          ? owned.find((p) => p.id === country.capitalProvinceId) ?? owned[0]
          : owned.slice().sort((a, b) => b.economy - a.economy)[0];

      if (targetProv) {
        const buildType =
          atWarWith.length > 0 && targetProv.buildings.fort < 4
            ? 'fort'
            : targetProv.buildings.factory < 4
              ? 'factory'
              : targetProv.buildings.barracks < 4
                ? 'barracks'
                : 'supplyHub';
        const cost = buildingUpgradeCost(buildType, targetProv.buildings[buildType]);
        if (country.treasury >= cost && targetProv.buildings[buildType] < 5) {
          country.treasury -= cost;
          targetProv.buildings[buildType] += 1;
          if (buildType === 'fort') targetProv.fortification = targetProv.buildings.fort;
          if (buildType === 'supplyHub') targetProv.infrastructure = Math.min(5, targetProv.infrastructure + 1);
        }
      }
    }

    // 4. Recruit troops on frontline or capital
    const frontline = owned.filter((p) =>
      p.landNeighbors.some((nId) => {
        const n = provinces[nId];
        return n && atWarWith.includes(n.countryId);
      })
    );
    const recruitTarget =
      frontline.sort((a, b) => totalUnits(a.garrison) - totalUnits(b.garrison))[0] ??
      provinces[country.capitalProvinceId] ??
      owned[0];

    if (recruitTarget && recruitTarget.supplyStatus !== 'Encircled') {
      const unitToBuy =
        country.oil > 90 && country.treasury >= UNIT_SPECS.armor.costMoney && Math.random() < 0.35
          ? 'armor'
          : country.treasury >= UNIT_SPECS.artillery.costMoney && Math.random() < 0.25
            ? 'artillery'
            : 'infantry';
      const spec = UNIT_SPECS[unitToBuy];
      if (
        country.treasury >= spec.costMoney &&
        country.manpower >= spec.costManpower &&
        country.oil >= spec.costOil
      ) {
        country.treasury -= spec.costMoney;
        country.manpower -= spec.costManpower;
        country.oil -= spec.costOil;
        recruitTarget.garrison[unitToBuy] += spec.recruitBatch;
      }
    }

    // 5. Combat actions if at war
    if (atWarWith.length > 0) {
      // Optional airstrike
      const airSources = owned.filter((p) => p.garrison.air >= 2);
      if (airSources.length > 0 && Math.random() < 0.35 * aggressionMult) {
        const src = airSources[0];
        const enemyTarget = Object.values(provinces).find(
          (p) => atWarWith.includes(p.countryId) && canAirstrike(src, p)
        );
        if (enemyTarget) {
          const msg = executeAirstrike(src, enemyTarget, countries, turn);
          animations.push({
            id: `ai_air_${turn}_${src.id}_${enemyTarget.id}_${Math.random()}`,
            kind: 'airstrike',
            fromLon: src.center.lon,
            fromLat: src.center.lat,
            toLon: enemyTarget.center.lon,
            toLat: enemyTarget.center.lat,
            color: country.accentColor,
            startedAt: performance.now(),
            duration: 1200,
          });
          events.push({
            id: `ai_air_evt_${turn}_${src.id}_${enemyTarget.id}`,
            turn,
            dateStr,
            category: 'airstrike',
            message: `${country.shortName}: ${msg}`,
            provinceId: enemyTarget.id,
            countryId: country.id,
            tone: humanSet.has(enemyTarget.countryId) ? 'danger' : 'warning',
          });
        }
      }

      // Ground offensive — evaluate best attack (prioritize encircled/weak targets)
      let bestForecast = null;
      let bestScore = -1;

      for (const enemyId of atWarWith) {
        const targets = Object.values(provinces).filter((p) => p.countryId === enemyId);
        for (const t of targets) {
          const sources = t.landNeighbors
            .map((id) => provinces[id])
            .filter((s) => s && s.countryId === country.id && totalUnits(s.garrison) >= 10);
          if (sources.length === 0) continue;
          const fc = buildBattleForecast(
            country.id,
            sources.map((s) => s.id),
            t.id,
            provinces,
            'ground'
          );
          if (!fc) continue;
          const encircBonus = t.supplyStatus === 'Encircled' ? 24 : 0;
          const score = fc.winProbability + encircBonus + (t.id === countries[enemyId]?.originalCapitalId ? 12 : 0);
          if (fc.winProbability >= (difficulty === 'Hard' ? 46 : 56) && score > bestScore) {
            bestScore = score;
            bestForecast = fc;
          }
        }
      }

      if (bestForecast) {
        const target = provinces[bestForecast.targetProvinceId];
        const primarySrc = provinces[bestForecast.sourceProvinceIds[0]];
        const prevOwner = target.countryId;
        const result = executeBattle(bestForecast, countries, provinces, turn);

        if (primarySrc && target) {
          animations.push({
            id: `ai_atk_${turn}_${primarySrc.id}_${target.id}_${Math.random()}`,
            kind: result.captured ? 'capture' : 'attack',
            fromLon: primarySrc.center.lon,
            fromLat: primarySrc.center.lat,
            toLon: target.center.lon,
            toLat: target.center.lat,
            color: country.color,
            startedAt: performance.now(),
            duration: 1400,
          });
        }

        events.push({
          id: `ai_bat_${turn}_${country.id}_${target.id}_${Math.random()}`,
          turn,
          dateStr,
          category: result.captured ? 'capture' : 'battle',
          message: result.summary,
          provinceId: target.id,
          countryId: country.id,
          tone: result.captured
            ? humanSet.has(prevOwner)
              ? 'danger'
              : 'warning'
            : 'neutral',
        });
      }
    }
  }

  return { events, animations };
}

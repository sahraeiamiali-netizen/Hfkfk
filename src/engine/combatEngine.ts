import {
  AIRBORNE_BASE_RANGE_DEG,
  AIRSTRIKE_BASE_RANGE_DEG,
  EMPTY_UNITS,
  TERRAIN_META,
  UNIT_FOOD_UPKEEP,
  UNIT_ORDER,
  UNIT_SPECS,
  cloneUnits,
  totalUnits,
} from '../data/constants';
import { geoDistanceDeg } from '../data/geometry';
import {
  BattleForecast,
  Country,
  Province,
  SecretTreaty,
  SurrenderOffer,
  UnitBreakdown,
} from '../types/game';

/** Calculate raw offensive power of a unit group against a terrain. */
export function computeAttackPower(
  units: UnitBreakdown,
  terrain: Province['terrain']
): number {
  let sum = 0;
  for (const u of UNIT_ORDER) {
    const count = units[u];
    if (count <= 0) continue;
    sum += count * UNIT_SPECS[u].attack * UNIT_SPECS[u].terrainAttackMod[terrain];
  }
  return sum;
}

/** Calculate raw defensive power of a garrison on a terrain. */
export function computeDefensePower(
  units: UnitBreakdown,
  terrain: Province['terrain']
): number {
  let sum = 0;
  for (const u of UNIT_ORDER) {
    const count = units[u];
    if (count <= 0) continue;
    sum += count * UNIT_SPECS[u].defense * UNIT_SPECS[u].terrainDefenseMod[terrain];
  }
  return sum;
}

/** Extract committable assault units (keeps a tiny reserve when attacking from land). */
export function extractAssaultUnits(
  prov: Province,
  mode: 'ground' | 'amphibious' | 'airborne',
  ratio = 0.78
): UnitBreakdown {
  const out: UnitBreakdown = { ...EMPTY_UNITS };
  if (mode === 'airborne') {
    out.paratroopers = Math.max(0, prov.garrison.paratroopers);
    return out;
  }
  if (mode === 'amphibious') {
    out.infantry = Math.floor(prov.garrison.infantry * 0.65);
    out.armor = Math.floor(prov.garrison.armor * 0.55);
    out.naval = Math.floor(prov.garrison.naval * 0.85);
    out.paratroopers = Math.floor(prov.garrison.paratroopers * 0.5);
    return out;
  }
  // Standard ground assault leaves small rear guard unless province has few units
  out.infantry =
    prov.garrison.infantry > 4
      ? Math.max(1, Math.floor(prov.garrison.infantry * ratio))
      : prov.garrison.infantry;
  out.armor = Math.floor(prov.garrison.armor * 0.9);
  out.artillery = Math.floor(prov.garrison.artillery * 0.75);
  out.air = Math.floor(prov.garrison.air * 0.65);
  out.paratroopers = Math.floor(prov.garrison.paratroopers * 0.75);
  return out;
}

export function canAirstrike(source: Province, target: Province): boolean {
  if (source.garrison.air <= 0) return false;
  if (source.countryId === target.countryId) return false;
  const maxRange = AIRSTRIKE_BASE_RANGE_DEG + source.buildings.airbase * 5.5;
  return geoDistanceDeg(source.center, target.center) <= maxRange;
}

export function canAirborneDrop(source: Province, target: Province): boolean {
  if (source.garrison.paratroopers < 2) return false;
  if (source.countryId === target.countryId) return false;
  const maxRange = AIRBORNE_BASE_RANGE_DEG + source.buildings.airbase * 5;
  return geoDistanceDeg(source.center, target.center) <= maxRange;
}

/** Check if target has an active Secret Defensive Alliance with any third faction. */
export function getSecretAllianceBonus(
  defenderId: string,
  secretTreaties: SecretTreaty[]
): number {
  const hasSecret = secretTreaties.some(
    (t) =>
      t.kind === 'secret_alliance' &&
      t.status === 'active' &&
      (t.proposerId === defenderId || t.recipientId === defenderId)
  );
  return hasSecret ? 0.14 : 0;
}

/**
 * Generates an accurate Battle Forecast before committing an assault,
 * accounting for combined arms, terrain, fortifications, flanking, supply, and blockades.
 */
export function buildBattleForecast(
  attackerCountryId: string,
  sourceProvinceIds: string[],
  targetProvinceId: string,
  provinces: Record<string, Province>,
  mode: 'ground' | 'amphibious' | 'airborne' = 'ground',
  secretTreaties: SecretTreaty[] = []
): BattleForecast | null {
  const target = provinces[targetProvinceId];
  if (!target) return null;
  const validSources = sourceProvinceIds
    .map((id) => provinces[id])
    .filter((p): p is Province => Boolean(p && p.countryId === attackerCountryId));
  if (validSources.length === 0) return null;

  const committed: UnitBreakdown = { ...EMPTY_UNITS };
  let worstAttSupply: 'Supplied' | 'Low' | 'Encircled' = 'Supplied';

  for (const s of validSources) {
    const chunk = extractAssaultUnits(s, mode);
    for (const u of UNIT_ORDER) {
      committed[u] += chunk[u];
    }
    if (s.supplyStatus === 'Encircled') worstAttSupply = 'Encircled';
    else if (s.supplyStatus === 'Low' && worstAttSupply === 'Supplied') worstAttSupply = 'Low';
  }

  if (totalUnits(committed) <= 0) return null;

  let rawAtk = computeAttackPower(committed, target.terrain);
  // Artillery bonus against fortifications
  const fortLevel = Math.max(0, target.fortification);
  const artilleryMitigation = Math.min(0.6, committed.artillery * 0.06);
  const effectiveFort = Math.max(0, fortLevel * (1 - artilleryMitigation));

  const flankingBonus =
    mode === 'ground' && validSources.length >= 2
      ? Math.min(0.45, (validSources.length - 1) * 0.18)
      : 0;
  const attSupplyPenalty =
    worstAttSupply === 'Encircled' ? -0.4 : worstAttSupply === 'Low' ? -0.15 : 0;
  const amphibiousPenalty = mode === 'amphibious' ? -0.12 : 0;
  const airborneSurprise = mode === 'airborne' && fortLevel <= 2 ? 0.15 : 0;
  const hasWarPartition = secretTreaties.some(
    (t) =>
      t.kind === 'war_partition' &&
      t.status === 'active' &&
      t.targetCountryId === target.countryId &&
      (t.proposerId === attackerCountryId || t.recipientId === attackerCountryId)
  );
  const partitionBonus = hasWarPartition ? 0.12 : 0;

  const atkMultiplier = Math.max(
    0.35,
    1 + flankingBonus + attSupplyPenalty + amphibiousPenalty + airborneSurprise + partitionBonus
  );
  const attackPower = Math.max(1, rawAtk * atkMultiplier);

  // Defender calculations
  const rawDef = Math.max(2, computeDefensePower(target.garrison, target.terrain));
  const terrainModifier = TERRAIN_META[target.terrain].defenseBonus;
  const fortModifier = effectiveFort * 0.14;
  const defSupplyPenalty =
    target.supplyStatus === 'Encircled'
      ? -0.4
      : target.supplyStatus === 'Low'
        ? -0.15
        : 0;
  const blockadePenalty = target.blockaded ? -0.15 : 0;
  const moraleMod = (target.stability - 70) / 300; // -0.23..+0.1
  const secretAllyBonus = getSecretAllianceBonus(target.countryId, secretTreaties);

  const defMultiplier = Math.max(
    0.35,
    1 + terrainModifier + fortModifier + defSupplyPenalty + blockadePenalty + moraleMod + secretAllyBonus
  );
  const defensePower = Math.max(1, rawDef * defMultiplier);

  // Smooth sigmoid win probability from power ratio
  const ratio = attackPower / defensePower;
  const winProbability = Math.round(
    Math.max(4, Math.min(98, 100 / (1 + Math.exp(-3.0 * (ratio - 1.0)))))
  );

  // Estimate casualties
  const attLossRate = Math.max(0.06, Math.min(0.65, 0.34 / Math.pow(ratio, 0.72)));
  const defLossRate = Math.max(0.1, Math.min(0.85, 0.36 * Math.pow(ratio, 0.65)));

  const attackerLosses: UnitBreakdown = {
    infantry: Math.round(committed.infantry * attLossRate),
    armor: Math.round(committed.armor * attLossRate * 0.8),
    artillery: Math.round(committed.artillery * attLossRate * 0.45),
    air: Math.round(committed.air * attLossRate * 0.35),
    naval: Math.round(committed.naval * attLossRate * 0.55),
    paratroopers: Math.round(committed.paratroopers * attLossRate * 0.85),
  };
  const defenderLosses: UnitBreakdown = {
    infantry: Math.round(target.garrison.infantry * defLossRate),
    armor: Math.round(target.garrison.armor * defLossRate * 0.85),
    artillery: Math.round(target.garrison.artillery * defLossRate * 0.75),
    air: Math.round(target.garrison.air * defLossRate * 0.5),
    naval: Math.round(target.garrison.naval * defLossRate * 0.6),
    paratroopers: Math.round(target.garrison.paratroopers * defLossRate * 0.8),
  };

  const remainingDef = Math.max(
    0,
    totalUnits(target.garrison) - totalUnits(defenderLosses)
  );
  const willCapture = ratio >= 1.12 || remainingDef <= 2;
  const estimatedTurnsToTake = willCapture ? 1 : ratio >= 0.85 ? 2 : 3;

  const factors: BattleForecast['factors'] = [];
  if (terrainModifier > 0) {
    factors.push({
      label: `اقلیم ${TERRAIN_META[target.terrain].label}`,
      value: `+${Math.round(terrainModifier * 100)}% دفاع`,
      tone: 'neg',
    });
  }
  if (fortModifier > 0.01) {
    factors.push({
      label: `استحکامات (سطح ${fortLevel})`,
      value: `+${Math.round(fortModifier * 100)}% دفاع`,
      tone: 'neg',
    });
  }
  if (flankingBonus > 0) {
    factors.push({
      label: `حمله جناحی (${validSources.length} محور)`,
      value: `+${Math.round(flankingBonus * 100)}% حمله`,
      tone: 'pos',
    });
  }
  if (attSupplyPenalty < 0) {
    factors.push({
      label: worstAttSupply === 'Encircled' ? 'محاصره مهاجم' : 'کمبود تدارکات مهاجم',
      value: `${Math.round(attSupplyPenalty * 100)}% حمله`,
      tone: 'neg',
    });
  }
  if (defSupplyPenalty < 0) {
    factors.push({
      label: target.supplyStatus === 'Encircled' ? 'مدافع محاصره‌شده' : 'کمبود تدارکات مدافع',
      value: `${Math.round(defSupplyPenalty * 100)}% دفاع`,
      tone: 'pos',
    });
  }
  if (blockadePenalty < 0) {
    factors.push({
      label: 'محاصره دریایی',
      value: `${Math.round(blockadePenalty * 100)}% دفاع`,
      tone: 'pos',
    });
  }
  if (airborneSurprise > 0) {
    factors.push({
      label: 'غافلگیری هوابرد',
      value: `+${Math.round(airborneSurprise * 100)}% حمله`,
      tone: 'pos',
    });
  }
  if (partitionBonus > 0) {
    factors.push({
      label: 'پیمان مخفی تقسیم',
      value: `+${Math.round(partitionBonus * 100)}% حمله`,
      tone: 'pos',
    });
  }

  return {
    attackerCountryId,
    defenderCountryId: target.countryId,
    sourceProvinceIds: validSources.map((s) => s.id),
    targetProvinceId,
    mode,
    attackPower: Math.round(attackPower),
    defensePower: Math.round(defensePower),
    terrainModifier,
    fortModifier,
    flankingBonus,
    supplyPenalty: attSupplyPenalty,
    defenderSupplyPenalty: defSupplyPenalty,
    blockadePenalty,
    winProbability,
    attackerLosses,
    defenderLosses,
    estimatedTurnsToTake,
    willCapture,
    committedUnits: committed,
    factors,
  };
}

/**
 * Executes a committed battle forecast against the live world state.
 * Handles partial occupation: ONLY the target province changes hands on capture.
 */
export function executeBattle(
  forecast: BattleForecast,
  countries: Record<string, Country>,
  provinces: Record<string, Province>,
  turn: number
): { captured: boolean; summary: string; attackerTotalLoss: number; defenderTotalLoss: number } {
  const target = provinces[forecast.targetProvinceId];
  const attacker = countries[forecast.attackerCountryId];
  const defender = countries[forecast.defenderCountryId];
  if (!target || !attacker || !defender) {
    return { captured: false, summary: 'Invalid target.', attackerTotalLoss: 0, defenderTotalLoss: 0 };
  }

  // Ensure war is declared
  if (attacker.diplomacy[defender.id]?.status !== 'War') {
    declareWarBetween(countries, attacker.id, defender.id);
  }

  // Small tactical variance
  const roll = 0.88 + Math.random() * 0.24;
  const effectiveRatio = (forecast.attackPower * roll) / Math.max(1, forecast.defensePower);

  // Deduct committed & calculate survivors to march in if victorious
  const survivors: UnitBreakdown = { ...EMPTY_UNITS };
  const sources = forecast.sourceProvinceIds.map((id) => provinces[id]).filter(Boolean);
  const attackerLossFactor = Math.max(0.55, Math.min(1.35, 1 / roll));

  let actualAttLoss = 0;
  for (const s of sources) {
    const chunk = extractAssaultUnits(s, forecast.mode);
    const lossScale = (forecast.attackerLosses.infantry / Math.max(1, forecast.committedUnits.infantry)) * attackerLossFactor;
    for (const u of UNIT_ORDER) {
      const sent = Math.min(s.garrison[u], chunk[u]);
      s.garrison[u] = Math.max(0, s.garrison[u] - sent);
      const lost = Math.min(
        sent,
        Math.round(sent * Math.max(0.05, Math.min(0.68, lossScale * (u === 'artillery' ? 0.5 : u === 'air' ? 0.4 : 1))))
      );
      actualAttLoss += lost;
      survivors[u] += sent - lost;
    }
  }

  // Consume fuel for armor / air / naval operations
  const fuelBurn = Math.round(
    forecast.committedUnits.armor * 0.9 +
      forecast.committedUnits.air * 1.6 +
      forecast.committedUnits.naval * 1.4 +
      forecast.committedUnits.paratroopers * 0.8
  );
  attacker.oil = Math.max(0, attacker.oil - fuelBurn);

  // Apply defender casualties
  const defScale = Math.max(0.65, Math.min(1.4, roll));
  let actualDefLoss = 0;
  for (const u of UNIT_ORDER) {
    const lost = Math.min(target.garrison[u], Math.round(forecast.defenderLosses[u] * defScale));
    target.garrison[u] = Math.max(0, target.garrison[u] - lost);
    actualDefLoss += lost;
  }

  target.lastBattleTurn = turn;
  const remainingDef = totalUnits(target.garrison);
  const captured = effectiveRatio >= 1.04 || remainingDef <= 2;

  if (captured) {
    const oldOwner = target.countryId;
    target.countryId = attacker.id;
    target.cities.forEach((c) => {
      c.countryId = attacker.id;
    });
    // Captured garrison moves in (keep minimum small holding force)
    target.garrison = cloneUnits(survivors);
    if (totalUnits(target.garrison) < 3) {
      target.garrison.infantry = Math.max(target.garrison.infantry, 3);
    }
    target.captureProgress = 100;
    target.contestedBy = null;
    target.stability = 54;
    // Slight war damage to fortifications on capture
    target.fortification = Math.max(0, target.fortification - 1);
    target.buildings.fort = Math.max(0, target.buildings.fort - 1);

    // If defender lost their capital, reassign capital to highest VP remaining province
    if (defender.capitalProvinceId === target.id) {
      const nextCap = Object.values(provinces)
        .filter((p) => p.countryId === oldOwner)
        .sort((a, b) => b.victoryPoints - a.victoryPoints)[0];
      if (nextCap) defender.capitalProvinceId = nextCap.id;
    }

    // Update war scores
    const vpSwing = Math.max(8, target.victoryPoints * 1.4);
    if (attacker.diplomacy[defender.id]) {
      attacker.diplomacy[defender.id].warScore = Math.min(100, attacker.diplomacy[defender.id].warScore + vpSwing);
    }
    if (defender.diplomacy[attacker.id]) {
      defender.diplomacy[attacker.id].warScore = Math.max(-100, defender.diplomacy[attacker.id].warScore - vpSwing);
    }

    return {
      captured: true,
      summary: `${attacker.shortName} استان ${target.name} را فتح کرد (${actualAttLoss} در برابر ${actualDefLoss} تلفات).`,
      attackerTotalLoss: actualAttLoss,
      defenderTotalLoss: actualDefLoss,
    };
  } else {
    // Repulsed — surviving attackers fall back to primary source province
    const primarySource = sources[0];
    if (primarySource) {
      for (const u of UNIT_ORDER) {
        primarySource.garrison[u] += survivors[u];
      }
    }
    // Contested province reflects partial battle progress
    target.captureProgress = Math.max(25, Math.min(85, Math.round(100 - effectiveRatio * 48)));
    target.contestedBy = attacker.id;
    target.stability = Math.max(20, target.stability - 8);

    const vpShift = Math.max(2, Math.round(effectiveRatio * 4));
    if (attacker.diplomacy[defender.id]) {
      attacker.diplomacy[defender.id].warScore = Math.min(100, attacker.diplomacy[defender.id].warScore + vpShift);
    }
    if (defender.diplomacy[attacker.id]) {
      defender.diplomacy[attacker.id].warScore = Math.max(-100, defender.diplomacy[attacker.id].warScore - vpShift);
    }

    return {
      captured: false,
      summary: `حمله به ${target.name} دفع شد (${actualAttLoss} در برابر ${actualDefLoss} تلفات).`,
      attackerTotalLoss: actualAttLoss,
      defenderTotalLoss: actualDefLoss,
    };
  }
}

/** Artillery bombardment reduces fortifications, morale & garrison. */
export function executeBombardment(
  source: Province,
  target: Province,
  countries: Record<string, Country>,
  turn: number
): string {
  const guns = source.garrison.artillery;
  if (guns <= 0) return 'توپخانه‌ای در این استان مستقر نیست.';
  if (countries[source.countryId]?.diplomacy[target.countryId]?.status !== 'War') {
    declareWarBetween(countries, source.countryId, target.countryId);
  }
  const fortDmg = guns >= 4 ? 1 : Math.random() < 0.55 ? 1 : 0;
  target.fortification = Math.max(0, target.fortification - fortDmg);
  target.buildings.fort = Math.max(0, target.buildings.fort - fortDmg);
  const infLoss = Math.min(target.garrison.infantry, Math.max(1, Math.round(guns * 0.9)));
  const armLoss = Math.min(target.garrison.armor, Math.round(guns * 0.35));
  target.garrison.infantry -= infLoss;
  target.garrison.armor -= armLoss;
  target.stability = Math.max(15, target.stability - Math.min(16, guns * 2));
  target.lastBattleTurn = turn;
  return `گلوله‌باران ${target.name}: -${infLoss + armLoss} نیرو${fortDmg ? '، تخریب استحکامات' : ''}.`;
}

/** Tactical airstrike damages forts, infrastructure, supply hubs & troops. */
export function executeAirstrike(
  source: Province,
  target: Province,
  countries: Record<string, Country>,
  turn: number
): string {
  const planes = source.garrison.air;
  if (planes <= 0) return 'نیروی هوایی در این استان مستقر نیست.';
  const att = countries[source.countryId];
  if (att) {
    if (att.diplomacy[target.countryId]?.status !== 'War') {
      declareWarBetween(countries, source.countryId, target.countryId);
    }
    att.oil = Math.max(0, att.oil - Math.min(att.oil, planes * 3));
  }
  const fortDmg = planes >= 3 && target.fortification > 0 ? 1 : 0;
  const infraDmg = planes >= 4 && target.infrastructure > 1 ? 1 : 0;
  target.fortification = Math.max(0, target.fortification - fortDmg);
  target.buildings.fort = Math.max(0, target.buildings.fort - fortDmg);
  target.infrastructure = Math.max(1, target.infrastructure - infraDmg);
  const troopDmg = Math.max(2, Math.round(planes * 1.45));
  const infLoss = Math.min(target.garrison.infantry, troopDmg);
  const artLoss = Math.min(target.garrison.artillery, Math.round(planes * 0.35));
  target.garrison.infantry -= infLoss;
  target.garrison.artillery -= artLoss;
  target.stability = Math.max(15, target.stability - Math.min(18, planes * 3));
  target.lastBattleTurn = turn;
  const extras = [fortDmg ? 'تخریب دژ' : '', infraDmg ? 'تخریب راه‌آهن تدارکاتی' : '']
    .filter(Boolean)
    .join('، ');
  return `حمله هوایی به ${target.name}: -${infLoss + artLoss} نیرو${extras ? `، ${extras}` : ''}.`;
}

export function declareWarBetween(
  countries: Record<string, Country>,
  aId: string,
  bId: string
) {
  const a = countries[aId];
  const b = countries[bId];
  if (!a || !b || aId === bId) return;
  a.diplomacy[bId] = {
    status: 'War',
    opinion: Math.max(-100, (a.diplomacy[bId]?.opinion ?? 0) - 70),
    truceTurns: 0,
    warScore: a.diplomacy[bId]?.warScore ?? 0,
  };
  b.diplomacy[aId] = {
    status: 'War',
    opinion: Math.max(-100, (b.diplomacy[aId]?.opinion ?? 0) - 70),
    truceTurns: 0,
    warScore: b.diplomacy[aId]?.warScore ?? 0,
  };
}

/**
 * Evaluates whether any country at war has reached its capitulation threshold:
 * Lost its original capital AND lost >= 65% of its initial Victory Points.
 */
export function checkCapitulations(
  countries: Record<string, Country>,
  provinces: Record<string, Province>,
  humanCountryIds: string[]
): { playerPrompt: SurrenderOffer | null; aiAutoAnnexes: SurrenderOffer[] } {
  let playerPrompt: SurrenderOffer | null = null;
  const aiAutoAnnexes: SurrenderOffer[] = [];

  for (const loser of Object.values(countries)) {
    if (loser.capitulated) continue;
    const ownedProvs = Object.values(provinces).filter((p) => p.countryId === loser.id);
    const currentVP = ownedProvs.reduce((acc, p) => acc + p.victoryPoints, 0);
    const lostCap = provinces[loser.originalCapitalId]?.countryId !== loser.id;
    const vpLossPct =
      loser.initialVictoryPoints > 0
        ? 1 - currentVP / loser.initialVictoryPoints
        : 1;

    if (ownedProvs.length === 0 || (lostCap && vpLossPct >= 0.62)) {
      // Find dominant enemy who captured the most core provinces
      const enemyCounts: Record<string, number> = {};
      for (const p of Object.values(provinces)) {
        if (p.coreOwner === loser.id && p.countryId !== loser.id) {
          enemyCounts[p.countryId] = (enemyCounts[p.countryId] ?? 0) + p.victoryPoints;
        }
      }
      const winnerId = Object.entries(enemyCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
      if (!winnerId || !countries[winnerId]) continue;

      const offer: SurrenderOffer = {
        loserId: loser.id,
        winnerId,
        warScore: Math.min(100, Math.round(vpLossPct * 100 + (lostCap ? 20 : 0))),
        occupiedProvinceIds: Object.values(provinces)
          .filter((p) => p.coreOwner === loser.id && p.countryId === winnerId)
          .map((p) => p.id),
        remainingProvinceIds: ownedProvs.map((p) => p.id),
      };

      if (humanCountryIds.includes(winnerId) && !playerPrompt) {
        playerPrompt = offer;
      } else if (!humanCountryIds.includes(winnerId) && !humanCountryIds.includes(loser.id)) {
        aiAutoAnnexes.push(offer);
      } else if (humanCountryIds.includes(loser.id) && ownedProvs.length === 0) {
        loser.capitulated = true;
      }
    }
  }

  return { playerPrompt, aiAutoAnnexes };
}

/** Calculates income & updates resources for all countries each turn. */
export function runEconomyTick(
  countries: Record<string, Country>,
  provinces: Record<string, Province>,
  secretTreaties: SecretTreaty[]
) {
  for (const c of Object.values(countries)) {
    const owned = Object.values(provinces).filter((p) => p.countryId === c.id);
    if (owned.length === 0) {
      c.incomeTreasury = 0;
      c.incomeManpower = 0;
      c.incomeOil = 0;
      c.incomeFood = 0;
      c.foodConsumption = 0;
      continue;
    }

    let money = 0;
    let mp = 0;
    let oil = 0;
    let foodIn = 0;
    let foodOut = 0;
    let stabSum = 0;

    for (const p of owned) {
      const supplyMult =
        p.supplyStatus === 'Supplied' ? 1 : p.supplyStatus === 'Low' ? 0.72 : 0.35;
      const blockadeMult = p.blockaded ? 0.65 : 1;
      money += (p.economy + p.buildings.factory * 18) * supplyMult * blockadeMult;
      mp += (p.manpowerBase + p.buildings.barracks * 16) * (p.supplyStatus === 'Encircled' ? 0 : 1);
      oil += (p.oilProduction + p.buildings.factory * 8) * supplyMult;
      foodIn += p.foodProduction * supplyMult * blockadeMult;
      foodOut += UNIT_ORDER.reduce((s, u) => s + p.garrison[u] * UNIT_FOOD_UPKEEP[u], 0);
      stabSum += p.stability;

      // Passive garrison recovery in supplied provinces (only if not starving)
      if (
        p.supplyStatus === 'Supplied' &&
        c.food > 0 &&
        p.garrison.infantry < 10 + p.buildings.barracks * 3
      ) {
        p.garrison.infantry += 1;
      }
      // Gradual stabilization & capture bar recovery when peaceful
      if (p.captureProgress < 100 && p.lastBattleTurn < 0) {
        p.captureProgress = Math.min(100, p.captureProgress + 10);
      } else if (p.captureProgress < 100) {
        p.captureProgress = Math.min(100, p.captureProgress + 8);
        if (p.captureProgress === 100) p.contestedBy = null;
      }
      if (p.stability < 86 && p.supplyStatus === 'Supplied' && c.food > 0) {
        p.stability = Math.min(86, p.stability + 2);
      }
    }

    // Tributary income from puppet/vassal states
    for (const other of Object.values(countries)) {
      if (other.overlordId === c.id) {
        money += Math.max(25, Math.round(other.incomeTreasury * 0.28));
        mp += Math.max(10, Math.round(other.incomeManpower * 0.2));
        foodIn += Math.max(10, Math.round(other.incomeFood * 0.15));
      }
    }

    c.incomeTreasury = Math.round(money);
    c.incomeManpower = Math.round(mp);
    c.incomeOil = Math.round(oil);
    c.incomeFood = Math.round(foodIn);
    c.foodConsumption = Math.round(foodOut);
    c.treasury = Math.max(0, c.treasury + c.incomeTreasury);
    c.manpower = Math.max(0, c.manpower + c.incomeManpower);
    c.oil = Math.max(0, c.oil + c.incomeOil);
    c.food = Math.max(0, Math.round(c.food + c.incomeFood - c.foodConsumption));

    // Starvation penalty when food runs completely dry
    if (c.food === 0 && c.foodConsumption > 0) {
      for (const p of owned) {
        p.stability = Math.max(15, p.stability - 2);
        if (p.garrison.infantry > 2) {
          p.garrison.infantry -= 1;
        }
      }
      stabSum = owned.reduce((acc, p) => acc + p.stability, 0);
    }

    c.stability = Math.round(stabSum / owned.length);

    // Decrement truces
    for (const rel of Object.values(c.diplomacy)) {
      if (rel.truceTurns > 0) rel.truceTurns -= 1;
    }
  }

  // Process active secret subsidies
  for (const t of secretTreaties) {
    if (t.status !== 'active' || t.kind !== 'secret_subsidy') continue;
    const sender = countries[t.proposerId];
    const receiver = countries[t.recipientId];
    if (!sender || !receiver) continue;
    const moneyAmt = Math.min(sender.treasury, t.moneyPerTurn ?? 0);
    const oilAmt = Math.min(sender.oil, t.oilPerTurn ?? 0);
    sender.treasury -= moneyAmt;
    receiver.treasury += moneyAmt;
    sender.oil -= oilAmt;
    receiver.oil += oilAmt;
    if (t.durationTurns > 0) {
      t.durationTurns -= 1;
      if (t.durationTurns === 0) t.status = 'broken';
    }
  }
}

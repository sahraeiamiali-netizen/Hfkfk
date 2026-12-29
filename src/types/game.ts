export type TerrainType =
  | 'Plains'
  | 'Mountains'
  | 'Urban'
  | 'Desert'
  | 'Forest'
  | 'Coastal';

export type NodeType =
  | 'Capital'
  | 'Industrial'
  | 'Port'
  | 'Fortress'
  | 'Airbase'
  | 'Resource'
  | 'Standard';

export type SupplyStatus = 'Supplied' | 'Low' | 'Encircled';

export type UnitType =
  | 'infantry'
  | 'armor'
  | 'artillery'
  | 'air'
  | 'naval'
  | 'paratroopers';

export type BuildingType =
  | 'factory'
  | 'fort'
  | 'supplyHub'
  | 'airbase'
  | 'port'
  | 'barracks';

export type MapMode =
  | 'political'
  | 'supply'
  | 'fortifications'
  | 'economy'
  | 'terrain';

export type AIPersonality = 'Expansionist' | 'Defensive' | 'Balanced';

export type DiplomaticStatus =
  | 'Neutral'
  | 'War'
  | 'Alliance'
  | 'NAP'
  | 'Vassal'
  | 'Overlord';

export type ScenarioId = 'modern' | 'coldfront' | 'fragmented';
export type Difficulty = 'Easy' | 'Normal' | 'Hard';
export type GameSpeed = 0 | 1 | 2;
export type AppScreen = 'TITLE' | 'SELECTING' | 'PLAYING' | 'VICTORY' | 'DEFEAT';

export interface GeoPoint {
  lon: number;
  lat: number;
}

export interface GeoBounds {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

export interface UnitBreakdown {
  infantry: number;
  armor: number;
  artillery: number;
  air: number;
  naval: number;
  paratroopers: number;
}

export interface BuildingLevels {
  factory: number;
  fort: number;
  supplyHub: number;
  airbase: number;
  port: number;
  barracks: number;
}

export interface City {
  id: string;
  name: string;
  provinceId: string;
  countryId: string;
  lon: number;
  lat: number;
  type: NodeType;
  population: number;
  victoryPoints: number;
  isCapital?: boolean;
  importance?: 1 | 2 | 3; // 1 = capital/megacity, 2 = regional city, 3 = secondary city (close zoom)
}

export interface Province {
  id: string;
  name: string;
  countryId: string; // current owner faction ID
  coreOwner: string; // original country ID (matches GeoJSON country)
  terrain: TerrainType;
  primaryType: NodeType;
  center: GeoPoint;
  polygon: GeoPoint[]; // Voronoi bounding cell clipped visually via real country Path2D
  cities: City[];
  landNeighbors: string[];
  seaRoutes: string[];
  population: number;
  manpowerBase: number;
  economy: number;
  oilProduction: number;
  foodProduction: number;
  infrastructure: number;
  fortification: number;
  stability: number;
  victoryPoints: number;
  buildings: BuildingLevels;
  garrison: UnitBreakdown;
  supplyStatus: SupplyStatus;
  supplyDistance: number;
  captureProgress: number;
  contestedBy: string | null;
  blockaded: boolean;
  lastBattleTurn: number;
}

export interface DiplomacyRelation {
  status: DiplomaticStatus;
  opinion: number;
  truceTurns: number;
  warScore: number;
}

export interface Country {
  id: string;
  isoId: string; // Natural Earth ISO numeric string (e.g. "364" for Iran)
  name: string;
  shortName: string;
  code: string;
  color: string;
  accentColor: string;
  region: RegionId;
  capitalProvinceId: string;
  originalCapitalId: string;
  personality: AIPersonality;
  treasury: number;
  manpower: number;
  oil: number;
  food: number;
  stability: number;
  incomeTreasury: number;
  incomeManpower: number;
  incomeOil: number;
  incomeFood: number;
  foodConsumption: number;
  diplomacy: Record<string, DiplomacyRelation>;
  capitulated: boolean;
  overlordId: string | null;
  initialVictoryPoints: number;
  flagColors: [string, string, string];
  outline: GeoPoint[];
  labelPos: GeoPoint;
  isMajor: boolean;
  neighbors: string[]; // exact Natural Earth country IDs sharing a land border
  bounds?: GeoBounds;
}

export type RegionId =
  | 'world'
  | 'middle_east'
  | 'europe'
  | 'asia'
  | 'americas'
  | 'africa'
  | 'oceania';

export interface WorldData {
  name: string;
  version: string;
  countries: Country[];
  provinces: Province[];
}

export type GameMode = 'single' | 'hotseat';

export type SecretTreatyKind =
  | 'secret_nap'
  | 'secret_alliance'
  | 'war_partition'
  | 'intel_share'
  | 'secret_subsidy';

export type SecretTreatyStatus = 'pending' | 'active' | 'rejected' | 'broken' | 'exposed';

export interface SecretTreaty {
  id: string;
  kind: SecretTreatyKind;
  proposerId: string;
  recipientId: string;
  targetCountryId?: string;
  moneyPerTurn?: number;
  oilPerTurn?: number;
  lumpSumMoney?: number;
  terms: string;
  status: SecretTreatyStatus;
  createdTurn: number;
  durationTurns: number;
  visibleTo: string[];
}

export interface HotseatPlayer {
  id: string;
  name: string;
  countryId: string;
}

export interface EventLogEntry {
  id: string;
  turn: number;
  dateStr: string;
  category:
    | 'capture'
    | 'battle'
    | 'encirclement'
    | 'airstrike'
    | 'diplomacy'
    | 'capitulation'
    | 'economy'
    | 'airborne'
    | 'secret';
  message: string;
  provinceId?: string;
  countryId?: string;
  tone: 'neutral' | 'positive' | 'danger' | 'warning';
  visibleTo?: string[];
}

export interface MapAnimation {
  id: string;
  kind: 'attack' | 'airstrike' | 'bombard' | 'airborne' | 'capture' | 'naval';
  fromLon: number;
  fromLat: number;
  toLon: number;
  toLat: number;
  color: string;
  startedAt: number;
  duration: number;
  label?: string;
}

export interface BattleForecast {
  attackerCountryId: string;
  defenderCountryId: string;
  sourceProvinceIds: string[];
  targetProvinceId: string;
  mode: 'ground' | 'amphibious' | 'airborne';
  attackPower: number;
  defensePower: number;
  terrainModifier: number;
  fortModifier: number;
  flankingBonus: number;
  supplyPenalty: number;
  defenderSupplyPenalty: number;
  blockadePenalty: number;
  winProbability: number;
  attackerLosses: UnitBreakdown;
  defenderLosses: UnitBreakdown;
  estimatedTurnsToTake: number;
  willCapture: boolean;
  committedUnits: UnitBreakdown;
  factors: { label: string; value: string; tone: 'pos' | 'neg' | 'neutral' }[];
}

export interface SurrenderOffer {
  loserId: string;
  winnerId: string;
  warScore: number;
  occupiedProvinceIds: string[];
  remainingProvinceIds: string[];
}

export interface OrderModeState {
  type: 'none' | 'attack' | 'move' | 'airstrike' | 'bombard' | 'airborne' | 'amphibious';
  sourceProvinceId: string | null;
}

export interface GameState {
  screen: AppScreen;
  gameMode: GameMode;
  hotseatPlayers: HotseatPlayer[];
  activePlayerIndex: number;
  handoffPending: boolean;
  secretTreaties: SecretTreaty[];
  turn: number;
  year: number;
  month: number;
  week: number;
  speed: GameSpeed;
  scenario: ScenarioId;
  difficulty: Difficulty;
  playerCountryId: string;
  worldTension: number;
  countries: Record<string, Country>;
  provinces: Record<string, Province>;
  events: EventLogEntry[];
  activeSurrender: SurrenderOffer | null;
  selectedCountryId: string | null;
  selectedProvinceId: string | null;
  mapMode: MapMode;
  orderMode: OrderModeState;
  pendingForecast: BattleForecast | null;
  soundEnabled: boolean;
  lastSavedAt: string | null;
}

export interface UnitSpec {
  id: UnitType;
  name: string;
  costMoney: number;
  costManpower: number;
  costOil: number;
  attack: number;
  defense: number;
  speed: number;
  recruitBatch: number;
  strengths: string;
  weaknesses: string;
  terrainAttackMod: Record<TerrainType, number>;
  terrainDefenseMod: Record<TerrainType, number>;
}

export interface BuildingSpec {
  id: BuildingType;
  name: string;
  shortDesc: string;
  baseCost: number;
  costStep: number;
  maxLevel: number;
}

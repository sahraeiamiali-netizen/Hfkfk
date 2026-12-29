import {
  AIPersonality,
  BuildingLevels,
  City,
  Country,
  DiplomacyRelation,
  GeoBounds,
  GeoPoint,
  NodeType,
  Province,
  RegionId,
  ScenarioId,
  TerrainType,
  UnitBreakdown,
  WorldData,
} from '../types/game';
import { FOOD_TERRAIN_MULT, UNIT_FOOD_UPKEEP, UNIT_ORDER } from './constants';
import { buildVoronoiCells } from './geometry';
import { PERSIAN_COUNTRY_NAMES, getRealWorldAtlas } from './realMapAtlas';
import { EXTRA_WORLD_CITIES } from './worldGeography';

interface ProvinceSeed {
  id: string;
  name: string;
  city: string;
  secondaryCity?: string;
  lon: number;
  lat: number;
  terrain: TerrainType;
  type: NodeType;
  pop: number;
  econ: number;
  oil: number;
  infra?: number;
  fort?: number;
  vp?: number;
  isCapital?: boolean;
  buildings?: Partial<BuildingLevels>;
  garrison?: Partial<UnitBreakdown>;
}

interface MajorCountryConfig {
  id: string;
  isoId: string;
  name: string;
  shortName: string;
  code: string;
  color: string;
  accentColor: string;
  region: RegionId;
  personality: AIPersonality;
  flagColors: [string, string, string];
  labelPos?: GeoPoint;
  treasury: number;
  manpower: number;
  oil: number;
  provinces: ProvinceSeed[];
}

const pt = (lon: number, lat: number): GeoPoint => ({ lon, lat });

const MAJOR_CONFIGS: MajorCountryConfig[] = [
  {
    id: 'iran',
    isoId: '364',
    name: 'ایران',
    shortName: 'ایران',
    code: 'IRN',
    color: '#059669',
    accentColor: '#34d399',
    region: 'middle_east',
    personality: 'Expansionist',
    flagColors: ['#16a34a', '#f8fafc', '#dc2626'],
    labelPos: pt(54.2, 32.6),
    treasury: 340,
    manpower: 390,
    oil: 380,
    provinces: [
      { id: 'irn_teh', name: 'تهران و البرز', city: 'تهران', secondaryCity: 'کرج', lon: 51.39, lat: 35.69, terrain: 'Urban', type: 'Capital', pop: 15800, econ: 48, oil: 16, fort: 3, infra: 4, vp: 20, isCapital: true, buildings: { fort: 3, factory: 3, supplyHub: 4, airbase: 3, barracks: 3 }, garrison: { infantry: 28, armor: 8, artillery: 6, air: 5, paratroopers: 3 } },
      { id: 'irn_azr', name: 'آذربایجان', city: 'تبریز', secondaryCity: 'ارومیه', lon: 46.29, lat: 38.08, terrain: 'Mountains', type: 'Fortress', pop: 7400, econ: 26, oil: 12, fort: 3, infra: 3, vp: 10, buildings: { fort: 3, barracks: 2, supplyHub: 2 }, garrison: { infantry: 20, artillery: 5, armor: 4 } },
      { id: 'irn_krm', name: 'زاگرس و کردستان', city: 'کرمانشاه', secondaryCity: 'همدان', lon: 47.07, lat: 34.32, terrain: 'Mountains', type: 'Fortress', pop: 5800, econ: 22, oil: 14, fort: 3, infra: 3, vp: 9, buildings: { fort: 3, airbase: 2, barracks: 2 }, garrison: { infantry: 18, artillery: 5 } },
      { id: 'irn_khu', name: 'خوزستان', city: 'اهواز', secondaryCity: 'آبادان', lon: 48.67, lat: 31.32, terrain: 'Coastal', type: 'Resource', pop: 5200, econ: 36, oil: 58, fort: 2, infra: 3, vp: 12, buildings: { port: 3, factory: 4, fort: 2 }, garrison: { infantry: 18, armor: 6, artillery: 4, naval: 4 } },
      { id: 'irn_isf', name: 'اصفهان و مرکز', city: 'اصفهان', secondaryCity: 'یزد', lon: 51.67, lat: 32.65, terrain: 'Desert', type: 'Industrial', pop: 7200, econ: 34, oil: 16, fort: 3, infra: 3, vp: 11, buildings: { factory: 4, airbase: 3, supplyHub: 2 }, garrison: { infantry: 16, armor: 5, air: 4 } },
      { id: 'irn_fas', name: 'فارس', city: 'شیراز', secondaryCity: 'بوشهر', lon: 52.53, lat: 29.59, terrain: 'Mountains', type: 'Standard', pop: 6200, econ: 26, oil: 24, fort: 2, infra: 3, vp: 9, buildings: { port: 2, airbase: 2, factory: 2 }, garrison: { infantry: 14, naval: 3 } },
      { id: 'irn_hrm', name: 'هرمزگان و تنگه هرمز', city: 'بندرعباس', secondaryCity: 'جاسک', lon: 56.28, lat: 27.19, terrain: 'Coastal', type: 'Port', pop: 2400, econ: 28, oil: 32, fort: 2, infra: 3, vp: 11, buildings: { port: 4, airbase: 2, fort: 2 }, garrison: { infantry: 14, naval: 6, artillery: 3 } },
      { id: 'irn_kho', name: 'خراسان بزرگ', city: 'مشهد', secondaryCity: 'بیرجند', lon: 59.6, lat: 36.29, terrain: 'Mountains', type: 'Industrial', pop: 8600, econ: 30, oil: 14, fort: 2, infra: 3, vp: 11, buildings: { factory: 3, barracks: 3, supplyHub: 3 }, garrison: { infantry: 18, armor: 5, artillery: 3 } },
      { id: 'irn_sis', name: 'سیستان و کرمان', city: 'کرمان', secondaryCity: 'چابهار', lon: 58.5, lat: 29.0, terrain: 'Desert', type: 'Port', pop: 5400, econ: 22, oil: 12, infra: 2, vp: 8, buildings: { port: 2, supplyHub: 2 }, garrison: { infantry: 12, armor: 3 } },
    ],
  },
  {
    id: 'turkey',
    isoId: '792',
    name: 'ترکیه',
    shortName: 'ترکیه',
    code: 'TUR',
    color: '#dc2626',
    accentColor: '#fca5a5',
    region: 'middle_east',
    personality: 'Balanced',
    flagColors: ['#dc2626', '#f8fafc', '#dc2626'],
    labelPos: pt(34.5, 39.2),
    treasury: 310,
    manpower: 340,
    oil: 140,
    provinces: [
      { id: 'tur_ank', name: 'آناتولی مرکزی', city: 'آنکارا', lon: 32.86, lat: 39.93, terrain: 'Mountains', type: 'Capital', pop: 9200, econ: 34, oil: 6, fort: 3, infra: 4, vp: 16, isCapital: true, buildings: { fort: 3, supplyHub: 3, barracks: 3, airbase: 3 }, garrison: { infantry: 24, armor: 7, artillery: 5, air: 4 } },
      { id: 'tur_ist', name: 'مرمره و تنگه‌ها', city: 'استانبول', secondaryCity: 'بورسا', lon: 28.97, lat: 41.01, terrain: 'Urban', type: 'Port', pop: 18500, econ: 52, oil: 8, fort: 2, infra: 4, vp: 14, buildings: { port: 4, factory: 4, supplyHub: 2 }, garrison: { infantry: 22, naval: 6, air: 3 } },
      { id: 'tur_izm', name: 'اژه و غرب', city: 'ازمیر', secondaryCity: 'آنتالیا', lon: 28.2, lat: 37.8, terrain: 'Coastal', type: 'Port', pop: 9600, econ: 30, oil: 6, infra: 3, vp: 9, buildings: { port: 3, factory: 2 }, garrison: { infantry: 14, naval: 4 } },
      { id: 'tur_eas', name: 'شرق و قفقاز', city: 'ارزروم', secondaryCity: 'دیاربکر', lon: 41.27, lat: 39.2, terrain: 'Mountains', type: 'Fortress', pop: 6800, econ: 22, oil: 10, fort: 3, infra: 2, vp: 9, buildings: { fort: 3, airbase: 2, barracks: 2 }, garrison: { infantry: 18, artillery: 4, armor: 4 } },
      { id: 'tur_med', name: 'آدانا و مدیترانه', city: 'آدانا', secondaryCity: 'غازی‌عینتاب', lon: 35.8, lat: 37.1, terrain: 'Coastal', type: 'Industrial', pop: 7400, econ: 26, oil: 6, infra: 3, vp: 8, buildings: { port: 2, airbase: 2, factory: 2 }, garrison: { infantry: 14, air: 3 } },
    ],
  },
  {
    id: 'iraq',
    isoId: '368',
    name: 'عراق',
    shortName: 'عراق',
    code: 'IRQ',
    color: '#a16207',
    accentColor: '#facc15',
    region: 'middle_east',
    personality: 'Balanced',
    flagColors: ['#dc2626', '#f8fafc', '#0f172a'],
    labelPos: pt(43.8, 33.1),
    treasury: 210,
    manpower: 210,
    oil: 290,
    provinces: [
      { id: 'irq_bgd', name: 'بین‌النهرین و بغداد', city: 'بغداد', lon: 44.36, lat: 33.31, terrain: 'Urban', type: 'Capital', pop: 9600, econ: 28, oil: 26, fort: 2, infra: 3, vp: 14, isCapital: true, buildings: { fort: 2, supplyHub: 2, barracks: 2, airbase: 2 }, garrison: { infantry: 20, armor: 5, artillery: 3, air: 2 } },
      { id: 'irq_mos', name: 'موصل و شمال', city: 'موصل', secondaryCity: 'اربیل', lon: 43.13, lat: 36.34, terrain: 'Mountains', type: 'Resource', pop: 5600, econ: 20, oil: 28, fort: 2, infra: 2, vp: 8, buildings: { fort: 2, factory: 2 }, garrison: { infantry: 14, artillery: 2 } },
      { id: 'irq_bsr', name: 'بصره و جنوب', city: 'بصره', secondaryCity: 'ناصریه', lon: 47.78, lat: 30.51, terrain: 'Desert', type: 'Port', pop: 4800, econ: 22, oil: 36, infra: 2, vp: 9, buildings: { port: 2, factory: 2 }, garrison: { infantry: 12, naval: 2 } },
    ],
  },
  {
    id: 'syria',
    isoId: '760',
    name: 'سوریه',
    shortName: 'سوریه',
    code: 'SYR',
    color: '#6d28d9',
    accentColor: '#c4b5fd',
    region: 'middle_east',
    personality: 'Defensive',
    flagColors: ['#dc2626', '#f8fafc', '#0f172a'],
    treasury: 140,
    manpower: 160,
    oil: 80,
    provinces: [
      { id: 'syr_dam', name: 'دمشق و جنوب', city: 'دمشق', lon: 36.29, lat: 33.51, terrain: 'Urban', type: 'Capital', pop: 5400, econ: 18, oil: 8, fort: 2, infra: 2, vp: 11, isCapital: true, buildings: { fort: 2, barracks: 2 }, garrison: { infantry: 14, armor: 3 } },
      { id: 'syr_alp', name: 'حلب و شرق', city: 'حلب', secondaryCity: 'دیرالزور', lon: 38.2, lat: 35.8, terrain: 'Desert', type: 'Standard', pop: 4600, econ: 16, oil: 16, fort: 2, infra: 2, vp: 7, garrison: { infantry: 12, artillery: 2 } },
    ],
  },
  {
    id: 'saudi',
    isoId: '682',
    name: 'عربستان سعودی',
    shortName: 'عربستان',
    code: 'SAU',
    color: '#15803d',
    accentColor: '#86efac',
    region: 'middle_east',
    personality: 'Defensive',
    flagColors: ['#15803d', '#f8fafc', '#15803d'],
    labelPos: pt(44.8, 23.8),
    treasury: 500,
    manpower: 230,
    oil: 520,
    provinces: [
      { id: 'sau_riy', name: 'نجد و ریاض', city: 'ریاض', lon: 46.72, lat: 24.69, terrain: 'Desert', type: 'Capital', pop: 8800, econ: 42, oil: 30, fort: 2, infra: 4, vp: 15, isCapital: true, buildings: { fort: 2, factory: 3, supplyHub: 3, airbase: 3 }, garrison: { infantry: 20, armor: 8, artillery: 4, air: 5 } },
      { id: 'sau_eas', name: 'میدان‌های نفتی شرق', city: 'دمام', secondaryCity: 'ظهران', lon: 50.1, lat: 26.2, terrain: 'Desert', type: 'Resource', pop: 5800, econ: 48, oil: 68, infra: 4, vp: 12, buildings: { port: 3, factory: 4, airbase: 2 }, garrison: { infantry: 14, armor: 5, naval: 4 } },
      { id: 'sau_jed', name: 'حجاز و دریای سرخ', city: 'جده', secondaryCity: 'مدینه', lon: 39.2, lat: 22.8, terrain: 'Coastal', type: 'Port', pop: 7600, econ: 32, oil: 16, infra: 3, vp: 9, buildings: { port: 3, barracks: 2 }, garrison: { infantry: 14, naval: 4 } },
      { id: 'sau_tab', name: 'شمال و تبوک', city: 'تبوک', lon: 39.2, lat: 28.4, terrain: 'Desert', type: 'Airbase', pop: 2400, econ: 18, oil: 12, infra: 3, vp: 6, buildings: { airbase: 2, fort: 2 }, garrison: { infantry: 10, air: 3 } },
    ],
  },
  {
    id: 'egypt',
    isoId: '818',
    name: 'مصر',
    shortName: 'مصر',
    code: 'EGY',
    color: '#ca8a04',
    accentColor: '#fde047',
    region: 'middle_east',
    personality: 'Balanced',
    flagColors: ['#dc2626', '#f8fafc', '#0f172a'],
    labelPos: pt(29.8, 26.6),
    treasury: 260,
    manpower: 330,
    oil: 150,
    provinces: [
      { id: 'egy_cai', name: 'دلتای نیل و قاهره', city: 'قاهره', secondaryCity: 'اسکندریه', lon: 31.23, lat: 30.04, terrain: 'Urban', type: 'Capital', pop: 22000, econ: 40, oil: 12, fort: 2, infra: 3, vp: 15, isCapital: true, buildings: { fort: 2, port: 3, supplyHub: 3, barracks: 3, airbase: 2 }, garrison: { infantry: 24, armor: 7, artillery: 4, naval: 4, air: 3 } },
      { id: 'egy_sin', name: 'سینا و کانال سوئز', city: 'سوئز', secondaryCity: 'پورت‌سعید', lon: 33.4, lat: 29.6, terrain: 'Desert', type: 'Fortress', pop: 3200, econ: 28, oil: 14, fort: 3, infra: 3, vp: 10, buildings: { fort: 3, port: 3, airbase: 2 }, garrison: { infantry: 16, armor: 5, artillery: 3 } },
      { id: 'egy_upp', name: 'مصر علیا', city: 'اقصر', secondaryCity: 'اسوان', lon: 31.2, lat: 25.0, terrain: 'Desert', type: 'Standard', pop: 8400, econ: 22, oil: 8, infra: 2, vp: 7, buildings: { barracks: 2, factory: 1 }, garrison: { infantry: 12, armor: 3 } },
    ],
  },
  {
    id: 'israel',
    isoId: '376',
    name: 'اسرائیل',
    shortName: 'اسرائیل',
    code: 'ISR',
    color: '#0369a1',
    accentColor: '#7dd3fc',
    region: 'middle_east',
    personality: 'Expansionist',
    flagColors: ['#f8fafc', '#2563eb', '#f8fafc'],
    treasury: 330,
    manpower: 170,
    oil: 110,
    provinces: [
      { id: 'isr_jer', name: 'مرکز و تل‌آویو', city: 'تل‌آویو', secondaryCity: 'حیفا', lon: 34.85, lat: 32.08, terrain: 'Urban', type: 'Capital', pop: 6800, econ: 42, oil: 8, fort: 4, infra: 4, vp: 15, isCapital: true, buildings: { fort: 4, airbase: 4, factory: 3, supplyHub: 3, barracks: 3 }, garrison: { infantry: 18, armor: 8, artillery: 5, air: 6, paratroopers: 3 } },
      { id: 'isr_neg', name: 'نگب و جنوب', city: 'ایلات', lon: 34.95, lat: 30.2, terrain: 'Desert', type: 'Fortress', pop: 2400, econ: 20, oil: 10, fort: 3, infra: 3, vp: 7, buildings: { fort: 3, port: 3, airbase: 2 }, garrison: { infantry: 12, armor: 4, naval: 3 } },
    ],
  },
  {
    id: 'russia',
    isoId: '643',
    name: 'روسیه',
    shortName: 'روسیه',
    code: 'RUS',
    color: '#b91c1c',
    accentColor: '#f87171',
    region: 'europe',
    personality: 'Expansionist',
    flagColors: ['#f8fafc', '#2563eb', '#dc2626'],
    labelPos: pt(88, 62),
    treasury: 460,
    manpower: 520,
    oil: 450,
    provinces: [
      { id: 'rus_mos', name: 'مسکو و مرکز', city: 'مسکو', lon: 37.62, lat: 55.75, terrain: 'Urban', type: 'Capital', pop: 18500, econ: 50, oil: 16, fort: 3, infra: 4, vp: 18, isCapital: true, buildings: { fort: 3, factory: 4, supplyHub: 4, airbase: 3, barracks: 3 }, garrison: { infantry: 34, armor: 12, artillery: 8, air: 5, paratroopers: 4 } },
      { id: 'rus_spb', name: 'شمال‌غرب و بالتیک', city: 'سن‌پترزبورگ', lon: 30.33, lat: 59.93, terrain: 'Forest', type: 'Port', pop: 8200, econ: 34, oil: 14, fort: 2, infra: 3, vp: 11, buildings: { port: 3, factory: 3, airbase: 2 }, garrison: { infantry: 20, naval: 5, armor: 5 } },
      { id: 'rus_ros', name: 'جنوب و قفقاز', city: 'روستوف', secondaryCity: 'ولگوگراد', lon: 42.5, lat: 47.8, terrain: 'Plains', type: 'Fortress', pop: 9400, econ: 30, oil: 26, fort: 3, infra: 3, vp: 10, buildings: { fort: 3, supplyHub: 3, barracks: 3, airbase: 2 }, garrison: { infantry: 26, armor: 11, artillery: 7, air: 3 } },
      { id: 'rus_url', name: 'اورال', city: 'یکاترینبورگ', lon: 60.6, lat: 56.8, terrain: 'Mountains', type: 'Industrial', pop: 9800, econ: 38, oil: 44, infra: 3, vp: 9, buildings: { factory: 4, supplyHub: 3 }, garrison: { infantry: 18, armor: 7, artillery: 4 } },
      { id: 'rus_sib', name: 'سیبری مرکزی', city: 'نووسیبیرسک', lon: 88, lat: 59, terrain: 'Forest', type: 'Resource', pop: 7600, econ: 30, oil: 52, infra: 2, vp: 8, buildings: { factory: 3, supplyHub: 2, airbase: 2 }, garrison: { infantry: 16, armor: 4 } },
      { id: 'rus_fe', name: 'خاور دور', city: 'ولادی‌وستوک', lon: 132, lat: 51, terrain: 'Coastal', type: 'Port', pop: 5800, econ: 26, oil: 26, infra: 2, vp: 8, buildings: { port: 3, airbase: 2, fort: 2 }, garrison: { infantry: 16, naval: 5, air: 3 } },
    ],
  },
  {
    id: 'ukraine',
    isoId: '804',
    name: 'اوکراین',
    shortName: 'اوکراین',
    code: 'UKR',
    color: '#eab308',
    accentColor: '#fde047',
    region: 'europe',
    personality: 'Defensive',
    flagColors: ['#2563eb', '#facc15', '#2563eb'],
    labelPos: pt(31.2, 49.0),
    treasury: 250,
    manpower: 300,
    oil: 95,
    provinces: [
      { id: 'ukr_kyi', name: 'کی‌یف و مرکز', city: 'کی‌یف', lon: 30.52, lat: 50.45, terrain: 'Urban', type: 'Capital', pop: 7200, econ: 30, oil: 6, fort: 3, infra: 3, vp: 15, isCapital: true, buildings: { fort: 3, supplyHub: 3, barracks: 3, airbase: 2 }, garrison: { infantry: 24, armor: 6, artillery: 5, air: 3 } },
      { id: 'ukr_lvi', name: 'لویو و غرب', city: 'لویو', lon: 24.03, lat: 49.84, terrain: 'Forest', type: 'Fortress', pop: 4800, econ: 22, oil: 4, fort: 2, infra: 3, vp: 8, buildings: { fort: 2, supplyHub: 2 }, garrison: { infantry: 14, artillery: 3 } },
      { id: 'ukr_kha', name: 'خارکیف و شرق', city: 'خارکیف', secondaryCity: 'دنیپرو', lon: 36.23, lat: 49.5, terrain: 'Plains', type: 'Industrial', pop: 6800, econ: 26, oil: 8, fort: 3, infra: 3, vp: 10, buildings: { fort: 3, factory: 2, barracks: 2 }, garrison: { infantry: 18, armor: 7, artillery: 5 } },
      { id: 'ukr_ode', name: 'اودسا و دریای سیاه', city: 'اودسا', lon: 30.73, lat: 46.48, terrain: 'Coastal', type: 'Port', pop: 4600, econ: 24, oil: 6, fort: 2, infra: 3, vp: 9, buildings: { port: 3, fort: 2 }, garrison: { infantry: 15, naval: 3, artillery: 3 } },
    ],
  },
  {
    id: 'germany',
    isoId: '276',
    name: 'آلمان',
    shortName: 'آلمان',
    code: 'DEU',
    color: '#64748b',
    accentColor: '#cbd5e1',
    region: 'europe',
    personality: 'Balanced',
    flagColors: ['#0f172a', '#dc2626', '#facc15'],
    treasury: 430,
    manpower: 290,
    oil: 140,
    provinces: [
      { id: 'deu_ber', name: 'برلین و شرق', city: 'برلین', lon: 13.4, lat: 52.52, terrain: 'Urban', type: 'Capital', pop: 10200, econ: 50, oil: 6, fort: 2, infra: 4, vp: 16, isCapital: true, buildings: { fort: 2, factory: 4, supplyHub: 3, airbase: 3, barracks: 2 }, garrison: { infantry: 22, armor: 8, artillery: 5, air: 4 } },
      { id: 'deu_rur', name: 'راین و رور', city: 'کلن', secondaryCity: 'هامبورگ', lon: 8.6, lat: 51.8, terrain: 'Urban', type: 'Industrial', pop: 18000, econ: 56, oil: 10, infra: 4, vp: 12, buildings: { factory: 4, port: 2, supplyHub: 3 }, garrison: { infantry: 18, armor: 6, naval: 3 } },
      { id: 'deu_bav', name: 'بایرن و جنوب', city: 'مونیخ', secondaryCity: 'اشتوتگارت', lon: 11.4, lat: 48.3, terrain: 'Mountains', type: 'Industrial', pop: 13200, econ: 42, oil: 6, fort: 2, infra: 4, vp: 10, buildings: { factory: 3, fort: 2, airbase: 2 }, garrison: { infantry: 16, armor: 5, artillery: 3 } },
    ],
  },
  {
    id: 'france',
    isoId: '250',
    name: 'فرانسه',
    shortName: 'فرانسه',
    code: 'FRA',
    color: '#4f46e5',
    accentColor: '#818cf8',
    region: 'europe',
    personality: 'Balanced',
    flagColors: ['#1d4ed8', '#f8fafc', '#dc2626'],
    labelPos: pt(2.2, 46.6),
    treasury: 380,
    manpower: 270,
    oil: 130,
    provinces: [
      { id: 'fra_par', name: 'پاریس و شمال', city: 'پاریس', lon: 2.35, lat: 48.85, terrain: 'Urban', type: 'Capital', pop: 14000, econ: 54, oil: 6, fort: 2, infra: 4, vp: 16, isCapital: true, buildings: { fort: 2, factory: 3, supplyHub: 3, airbase: 3, barracks: 2 }, garrison: { infantry: 22, armor: 6, artillery: 4, air: 4 } },
      { id: 'fra_est', name: 'آلزاس و لیون', city: 'لیون', secondaryCity: 'استراسبورگ', lon: 5.5, lat: 46.4, terrain: 'Mountains', type: 'Fortress', pop: 9200, econ: 34, oil: 8, fort: 3, infra: 3, vp: 9, buildings: { fort: 3, factory: 2, supplyHub: 2 }, garrison: { infantry: 16, artillery: 4, armor: 3 } },
      { id: 'fra_med', name: 'پروانس و مدیترانه', city: 'مارسی', secondaryCity: 'تولون', lon: 4.5, lat: 43.6, terrain: 'Coastal', type: 'Port', pop: 7400, econ: 30, oil: 10, infra: 3, vp: 8, buildings: { port: 3, airbase: 2 }, garrison: { infantry: 12, naval: 5 } },
      { id: 'fra_atl', name: 'غرب آتلانتیک', city: 'بوردو', secondaryCity: 'نانت', lon: -0.9, lat: 45.2, terrain: 'Plains', type: 'Port', pop: 8000, econ: 28, oil: 6, infra: 3, vp: 7, buildings: { port: 2, factory: 2 }, garrison: { infantry: 12, paratroopers: 3 } },
    ],
  },
  {
    id: 'uk',
    isoId: '826',
    name: 'بریتانیا',
    shortName: 'بریتانیا',
    code: 'GBR',
    color: '#0284c7',
    accentColor: '#38bdf8',
    region: 'europe',
    personality: 'Defensive',
    flagColors: ['#1e3a8a', '#f8fafc', '#dc2626'],
    treasury: 360,
    manpower: 230,
    oil: 180,
    provinces: [
      { id: 'uk_lon', name: 'لندن بزرگ', city: 'لندن', lon: -0.12, lat: 51.5, terrain: 'Urban', type: 'Capital', pop: 14500, econ: 54, oil: 8, fort: 2, infra: 4, vp: 16, isCapital: true, buildings: { fort: 2, factory: 3, port: 3, airbase: 3, supplyHub: 3 }, garrison: { infantry: 20, armor: 5, air: 5, naval: 6 } },
      { id: 'uk_mid', name: 'شمال انگلستان', city: 'منچستر', lon: -2.2, lat: 53.5, terrain: 'Plains', type: 'Industrial', pop: 12000, econ: 38, oil: 10, infra: 3, vp: 9, buildings: { factory: 3, barracks: 2 }, garrison: { infantry: 14, armor: 4, artillery: 3 } },
      { id: 'uk_sco', name: 'اسکاتلند', city: 'ادینبرو', secondaryCity: 'گلاسکو', lon: -4.0, lat: 56.6, terrain: 'Mountains', type: 'Port', pop: 5600, econ: 26, oil: 26, infra: 3, vp: 8, buildings: { port: 3, airbase: 2, fort: 2 }, garrison: { infantry: 12, naval: 4 } },
    ],
  },
  {
    id: 'italy',
    isoId: '380',
    name: 'ایتالیا',
    shortName: 'ایتالیا',
    code: 'ITA',
    color: '#0d9488',
    accentColor: '#2dd4bf',
    region: 'europe',
    personality: 'Defensive',
    flagColors: ['#16a34a', '#f8fafc', '#dc2626'],
    treasury: 310,
    manpower: 220,
    oil: 110,
    provinces: [
      { id: 'ita_rom', name: 'رم و مرکز', city: 'رم', lon: 12.5, lat: 41.9, terrain: 'Urban', type: 'Capital', pop: 9800, econ: 40, oil: 6, fort: 2, infra: 3, vp: 14, isCapital: true, buildings: { fort: 2, factory: 2, port: 2, airbase: 2, supplyHub: 2 }, garrison: { infantry: 18, armor: 4, naval: 4, air: 3 } },
      { id: 'ita_mil', name: 'لومباردی و شمال', city: 'میلان', secondaryCity: 'ونیز', lon: 10.6, lat: 45.3, terrain: 'Plains', type: 'Industrial', pop: 14200, econ: 48, oil: 8, fort: 2, infra: 4, vp: 11, buildings: { factory: 4, supplyHub: 2, fort: 2 }, garrison: { infantry: 16, armor: 5, artillery: 3 } },
      { id: 'ita_nap', name: 'جنوب و ناپل', city: 'ناپل', secondaryCity: 'پالرمو', lon: 15.2, lat: 40.2, terrain: 'Coastal', type: 'Port', pop: 8400, econ: 26, oil: 6, infra: 3, vp: 7, buildings: { port: 3, barracks: 2 }, garrison: { infantry: 12, naval: 5 } },
    ],
  },
  {
    id: 'spain',
    isoId: '724',
    name: 'اسپانیا',
    shortName: 'اسپانیا',
    code: 'ESP',
    color: '#d97706',
    accentColor: '#fcd34d',
    region: 'europe',
    personality: 'Balanced',
    flagColors: ['#dc2626', '#facc15', '#dc2626'],
    treasury: 300,
    manpower: 220,
    oil: 105,
    provinces: [
      { id: 'esp_mad', name: 'مادرید و مرکز', city: 'مادرید', lon: -3.7, lat: 40.42, terrain: 'Plains', type: 'Capital', pop: 10200, econ: 40, oil: 6, fort: 2, infra: 4, vp: 14, isCapital: true, buildings: { factory: 3, supplyHub: 3, airbase: 2 }, garrison: { infantry: 18, armor: 5, air: 3 } },
      { id: 'esp_bcn', name: 'کاتالونیا', city: 'بارسلون', lon: 1.5, lat: 41.3, terrain: 'Coastal', type: 'Port', pop: 7600, econ: 36, oil: 6, infra: 4, vp: 9, buildings: { port: 3, factory: 3 }, garrison: { infantry: 14, naval: 4 } },
      { id: 'esp_and', name: 'اندلس و جنوب', city: 'سویا', lon: -5.4, lat: 37.3, terrain: 'Coastal', type: 'Port', pop: 8400, econ: 26, oil: 8, infra: 3, vp: 8, buildings: { port: 2, barracks: 2 }, garrison: { infantry: 12, naval: 3 } },
    ],
  },
  {
    id: 'poland',
    isoId: '616',
    name: 'لهستان',
    shortName: 'لهستان',
    code: 'POL',
    color: '#d946ef',
    accentColor: '#f0abfc',
    region: 'europe',
    personality: 'Defensive',
    flagColors: ['#f8fafc', '#dc2626', '#f8fafc'],
    treasury: 270,
    manpower: 260,
    oil: 95,
    provinces: [
      { id: 'pol_war', name: 'ورشو و مرکز', city: 'ورشو', lon: 21.01, lat: 52.23, terrain: 'Plains', type: 'Capital', pop: 8400, econ: 36, oil: 6, fort: 2, infra: 3, vp: 14, isCapital: true, buildings: { fort: 2, factory: 3, supplyHub: 3, barracks: 2 }, garrison: { infantry: 20, armor: 7, artillery: 4, air: 2 } },
      { id: 'pol_gdn', name: 'گدانسک و شمال', city: 'گدانسک', lon: 18.2, lat: 54.0, terrain: 'Coastal', type: 'Port', pop: 6600, econ: 28, oil: 6, infra: 3, vp: 8, buildings: { port: 3, airbase: 2 }, garrison: { infantry: 14, naval: 3, armor: 3 } },
      { id: 'pol_krk', name: 'کراکوف و جنوب', city: 'کراکوف', lon: 19.6, lat: 50.1, terrain: 'Forest', type: 'Industrial', pop: 8200, econ: 32, oil: 8, fort: 2, infra: 3, vp: 9, buildings: { factory: 3, fort: 2 }, garrison: { infantry: 15, artillery: 4 } },
    ],
  },
  {
    id: 'usa',
    isoId: '840',
    name: 'ایالات متحده',
    shortName: 'آمریکا',
    code: 'USA',
    color: '#2563eb',
    accentColor: '#60a5fa',
    region: 'americas',
    personality: 'Balanced',
    flagColors: ['#1d4ed8', '#f8fafc', '#dc2626'],
    labelPos: pt(-97, 39),
    treasury: 560,
    manpower: 490,
    oil: 380,
    provinces: [
      { id: 'usa_dc', name: 'واشنگتن و شرق', city: 'واشنگتن', secondaryCity: 'بالتیمور', lon: -77.04, lat: 38.9, terrain: 'Urban', type: 'Capital', pop: 9500, econ: 50, oil: 6, fort: 3, infra: 4, vp: 18, isCapital: true, buildings: { fort: 3, supplyHub: 3, airbase: 3, barracks: 3, factory: 3 }, garrison: { infantry: 28, armor: 8, artillery: 6, air: 5, paratroopers: 4 } },
      { id: 'usa_ny', name: 'نیویورک و شمال‌شرق', city: 'نیویورک', secondaryCity: 'بوستون', lon: -73.9, lat: 41.2, terrain: 'Urban', type: 'Port', pop: 18000, econ: 68, oil: 8, infra: 5, vp: 14, buildings: { port: 4, factory: 4, supplyHub: 3, airbase: 2 }, garrison: { infantry: 24, naval: 6, air: 4 } },
      { id: 'usa_fl', name: 'فلوریدا و جنوب‌شرق', city: 'میامی', secondaryCity: 'آتلانتا', lon: -82.5, lat: 30.2, terrain: 'Coastal', type: 'Port', pop: 11200, econ: 40, oil: 10, infra: 3, vp: 9, buildings: { port: 3, airbase: 2, barracks: 2 }, garrison: { infantry: 18, naval: 5, paratroopers: 4 } },
      { id: 'usa_tx', name: 'تگزاس و خلیج', city: 'هیوستون', secondaryCity: 'دالاس', lon: -97.0, lat: 31.2, terrain: 'Plains', type: 'Resource', pop: 14800, econ: 54, oil: 46, infra: 4, vp: 11, buildings: { factory: 4, port: 2, supplyHub: 2, barracks: 2 }, garrison: { infantry: 20, armor: 10, artillery: 4 } },
      { id: 'usa_mw', name: 'دریاچه‌های بزرگ', city: 'شیکاگو', secondaryCity: 'دیترویت', lon: -88.5, lat: 42.2, terrain: 'Plains', type: 'Industrial', pop: 13200, econ: 58, oil: 12, infra: 4, vp: 10, buildings: { factory: 4, supplyHub: 3, barracks: 2 }, garrison: { infantry: 18, armor: 8, artillery: 4 } },
      { id: 'usa_ca', name: 'کالیفرنیا', city: 'لس‌آنجلس', secondaryCity: 'سانفرانسیسکو', lon: -119.4, lat: 36.4, terrain: 'Coastal', type: 'Port', pop: 19500, econ: 66, oil: 18, infra: 4, vp: 13, buildings: { port: 4, airbase: 3, factory: 3 }, garrison: { infantry: 22, armor: 6, air: 5, naval: 6 } },
      { id: 'usa_nw', name: 'شمال‌غرب و کوهستان', city: 'سیاتل', secondaryCity: 'دنور', lon: -113.0, lat: 44.5, terrain: 'Mountains', type: 'Airbase', pop: 7600, econ: 36, oil: 14, infra: 3, vp: 8, buildings: { airbase: 3, fort: 2, supplyHub: 2 }, garrison: { infantry: 16, air: 4, paratroopers: 4 } },
    ],
  },
  {
    id: 'canada',
    isoId: '124',
    name: 'کانادا',
    shortName: 'کانادا',
    code: 'CAN',
    color: '#e11d48',
    accentColor: '#fb7185',
    region: 'americas',
    personality: 'Defensive',
    flagColors: ['#dc2626', '#f8fafc', '#dc2626'],
    labelPos: pt(-102, 57),
    treasury: 360,
    manpower: 250,
    oil: 280,
    provinces: [
      { id: 'can_on', name: 'انتاریو', city: 'اتاوا', secondaryCity: 'تورنتو', lon: -81, lat: 49, terrain: 'Urban', type: 'Capital', pop: 11200, econ: 44, oil: 8, fort: 2, infra: 4, vp: 14, isCapital: true, buildings: { fort: 2, factory: 3, supplyHub: 3, airbase: 2 }, garrison: { infantry: 20, armor: 5, air: 3 } },
      { id: 'can_qc', name: 'کبک و شرق', city: 'مونترال', lon: -68, lat: 51, terrain: 'Forest', type: 'Port', pop: 7400, econ: 32, oil: 6, infra: 3, vp: 8, buildings: { port: 3, supplyHub: 2 }, garrison: { infantry: 14, naval: 4 } },
      { id: 'can_ab', name: 'آلبرتا و دشت‌ها', city: 'کلگری', lon: -110, lat: 54, terrain: 'Plains', type: 'Resource', pop: 6200, econ: 34, oil: 40, infra: 3, vp: 8, buildings: { factory: 2, supplyHub: 2, airbase: 2 }, garrison: { infantry: 14, armor: 6, artillery: 2 } },
      { id: 'can_bc', name: 'بریتیش کلمبیا', city: 'ونکوور', lon: -124, lat: 53.5, terrain: 'Mountains', type: 'Port', pop: 5100, econ: 28, oil: 8, infra: 3, vp: 7, buildings: { port: 3, fort: 2 }, garrison: { infantry: 12, naval: 3 } },
    ],
  },
  {
    id: 'brazil',
    isoId: '076',
    name: 'برزیل',
    shortName: 'برزیل',
    code: 'BRA',
    color: '#16a34a',
    accentColor: '#4ade80',
    region: 'americas',
    personality: 'Balanced',
    flagColors: ['#16a34a', '#facc15', '#1d4ed8'],
    labelPos: pt(-52, -13),
    treasury: 330,
    manpower: 370,
    oil: 190,
    provinces: [
      { id: 'bra_bs', name: 'برازیلیا', city: 'برازیلیا', lon: -48, lat: -15.8, terrain: 'Plains', type: 'Capital', pop: 8200, econ: 36, oil: 10, fort: 2, infra: 3, vp: 14, isCapital: true, buildings: { fort: 2, supplyHub: 2, barracks: 2, airbase: 2 }, garrison: { infantry: 22, armor: 6, artillery: 3, air: 2 } },
      { id: 'bra_sp', name: 'سائوپائولو و ریو', city: 'سائوپائولو', secondaryCity: 'ریودوژانیرو', lon: -45, lat: -22.5, terrain: 'Urban', type: 'Industrial', pop: 21000, econ: 52, oil: 18, infra: 4, vp: 12, buildings: { port: 3, factory: 4, barracks: 2 }, garrison: { infantry: 20, naval: 4, armor: 4 } },
      { id: 'bra_ne', name: 'شمال‌شرق', city: 'سالوادور', lon: -39, lat: -10.5, terrain: 'Coastal', type: 'Port', pop: 12400, econ: 28, oil: 14, infra: 2, vp: 7, buildings: { port: 2, factory: 2 }, garrison: { infantry: 14, naval: 3 } },
      { id: 'bra_am', name: 'آمازون', city: 'مانائوس', lon: -61, lat: -4.5, terrain: 'Forest', type: 'Resource', pop: 4200, econ: 22, oil: 16, infra: 2, vp: 6, buildings: { airbase: 2, supplyHub: 1 }, garrison: { infantry: 12, paratroopers: 2 } },
    ],
  },
  {
    id: 'china',
    isoId: '156',
    name: 'چین',
    shortName: 'چین',
    code: 'CHN',
    color: '#991b1b',
    accentColor: '#fb923c',
    region: 'asia',
    personality: 'Expansionist',
    flagColors: ['#dc2626', '#facc15', '#dc2626'],
    labelPos: pt(104, 35.5),
    treasury: 540,
    manpower: 720,
    oil: 280,
    provinces: [
      { id: 'chn_bei', name: 'پکن و شمال', city: 'پکن', secondaryCity: 'تیانجین', lon: 116.4, lat: 39.9, terrain: 'Urban', type: 'Capital', pop: 32000, econ: 60, oil: 16, fort: 3, infra: 4, vp: 18, isCapital: true, buildings: { fort: 3, factory: 4, supplyHub: 4, airbase: 3, barracks: 4 }, garrison: { infantry: 34, armor: 12, artillery: 7, air: 5, paratroopers: 4 } },
      { id: 'chn_man', name: 'منچوری', city: 'شن‌یانگ', lon: 124.8, lat: 44.5, terrain: 'Forest', type: 'Industrial', pop: 24000, econ: 40, oil: 24, fort: 2, infra: 3, vp: 10, buildings: { factory: 3, barracks: 3, supplyHub: 2 }, garrison: { infantry: 22, armor: 8, artillery: 4 } },
      { id: 'chn_sha', name: 'شانگهای و یانگ‌تسه', city: 'شانگهای', secondaryCity: 'نانجینگ', lon: 120.2, lat: 31.2, terrain: 'Urban', type: 'Port', pop: 42000, econ: 70, oil: 14, infra: 5, vp: 15, buildings: { port: 4, factory: 5, airbase: 3, supplyHub: 3 }, garrison: { infantry: 26, naval: 7, air: 4 } },
      { id: 'chn_gua', name: 'جنوب و گوانگژو', city: 'گوانگژو', secondaryCity: 'شنژن', lon: 113.5, lat: 24.2, terrain: 'Coastal', type: 'Port', pop: 38000, econ: 58, oil: 12, infra: 4, vp: 12, buildings: { port: 4, factory: 4, airbase: 2 }, garrison: { infantry: 22, naval: 6, paratroopers: 3 } },
      { id: 'chn_sic', name: 'سیچوان و مرکز', city: 'چنگدو', secondaryCity: 'ووهان', lon: 105, lat: 30.8, terrain: 'Mountains', type: 'Industrial', pop: 28000, econ: 42, oil: 18, fort: 2, infra: 3, vp: 10, buildings: { factory: 3, barracks: 3, supplyHub: 3 }, garrison: { infantry: 22, armor: 5, artillery: 5 } },
      { id: 'chn_xin', name: 'سین‌کیانگ و تبت', city: 'اورومچی', lon: 88, lat: 37.5, terrain: 'Mountains', type: 'Resource', pop: 9200, econ: 26, oil: 36, fort: 2, infra: 2, vp: 8, buildings: { fort: 2, supplyHub: 2, airbase: 2 }, garrison: { infantry: 16, armor: 4 } },
    ],
  },
  {
    id: 'india',
    isoId: '356',
    name: 'هند',
    shortName: 'هند',
    code: 'IND',
    color: '#ea580c',
    accentColor: '#fdba74',
    region: 'asia',
    personality: 'Balanced',
    flagColors: ['#ea580c', '#f8fafc', '#16a34a'],
    labelPos: pt(79, 22),
    treasury: 410,
    manpower: 650,
    oil: 180,
    provinces: [
      { id: 'ind_del', name: 'دهلی و شمال', city: 'دهلی نو', lon: 77.2, lat: 28.6, terrain: 'Urban', type: 'Capital', pop: 38000, econ: 50, oil: 10, fort: 3, infra: 4, vp: 16, isCapital: true, buildings: { fort: 3, factory: 3, supplyHub: 3, barracks: 4, airbase: 3 }, garrison: { infantry: 32, armor: 9, artillery: 6, air: 4 } },
      { id: 'ind_mum', name: 'بمبئی و غرب', city: 'بمبئی', lon: 73.2, lat: 19.2, terrain: 'Coastal', type: 'Port', pop: 28000, econ: 54, oil: 16, infra: 4, vp: 12, buildings: { port: 4, factory: 4, airbase: 2 }, garrison: { infantry: 20, naval: 5, air: 3 } },
      { id: 'ind_kol', name: 'بنگال و شرق', city: 'کلکته', lon: 88, lat: 23.2, terrain: 'Forest', type: 'Industrial', pop: 26000, econ: 38, oil: 12, infra: 3, vp: 9, buildings: { factory: 3, port: 2, barracks: 3 }, garrison: { infantry: 22, artillery: 4 } },
      { id: 'ind_che', name: 'جنوب و دکن', city: 'چنای', secondaryCity: 'بنگلور', lon: 78.2, lat: 13, terrain: 'Plains', type: 'Industrial', pop: 25000, econ: 44, oil: 8, infra: 3, vp: 10, buildings: { port: 3, factory: 3, airbase: 2 }, garrison: { infantry: 18, naval: 4, paratroopers: 3 } },
    ],
  },
  {
    id: 'pakistan',
    isoId: '586',
    name: 'پاکستان',
    shortName: 'پاکستان',
    code: 'PAK',
    color: '#047857',
    accentColor: '#6ee7b7',
    region: 'asia',
    personality: 'Defensive',
    flagColors: ['#065f46', '#f8fafc', '#065f46'],
    treasury: 220,
    manpower: 350,
    oil: 110,
    provinces: [
      { id: 'pak_isl', name: 'پنجاب و اسلام‌آباد', city: 'اسلام‌آباد', secondaryCity: 'لاهور', lon: 72.8, lat: 32.8, terrain: 'Plains', type: 'Capital', pop: 24000, econ: 30, oil: 8, fort: 3, infra: 3, vp: 14, isCapital: true, buildings: { fort: 3, barracks: 3, supplyHub: 2, airbase: 2 }, garrison: { infantry: 24, armor: 6, artillery: 4, air: 3 } },
      { id: 'pak_kar', name: 'سند و کراچی', city: 'کراچی', lon: 67.2, lat: 25.5, terrain: 'Coastal', type: 'Port', pop: 21000, econ: 28, oil: 10, infra: 3, vp: 10, buildings: { port: 3, factory: 2, fort: 2 }, garrison: { infantry: 16, naval: 3, armor: 3 } },
      { id: 'pak_bal', name: 'بلوچستان', city: 'کویته', secondaryCity: 'گوادر', lon: 64.5, lat: 28.5, terrain: 'Mountains', type: 'Port', pop: 6200, econ: 18, oil: 12, infra: 2, vp: 7, buildings: { port: 2, fort: 2 }, garrison: { infantry: 12, artillery: 3 } },
    ],
  },
  {
    id: 'afghanistan',
    isoId: '004',
    name: 'افغانستان',
    shortName: 'افغانستان',
    code: 'AFG',
    color: '#57534e',
    accentColor: '#d6d3d1',
    region: 'asia',
    personality: 'Defensive',
    flagColors: ['#0f172a', '#dc2626', '#16a34a'],
    treasury: 130,
    manpower: 190,
    oil: 60,
    provinces: [
      { id: 'afg_kbl', name: 'کابل و شرق', city: 'کابل', lon: 69.18, lat: 34.53, terrain: 'Mountains', type: 'Capital', pop: 6200, econ: 16, oil: 6, fort: 3, infra: 2, vp: 10, isCapital: true, buildings: { fort: 3, barracks: 2 }, garrison: { infantry: 16, artillery: 2 } },
      { id: 'afg_her', name: 'هرات و قندهار', city: 'هرات', secondaryCity: 'قندهار', lon: 63.6, lat: 33.4, terrain: 'Mountains', type: 'Fortress', pop: 4800, econ: 14, oil: 6, fort: 2, infra: 2, vp: 7, garrison: { infantry: 12 } },
    ],
  },
  {
    id: 'south_korea',
    isoId: '410',
    name: 'کره جنوبی',
    shortName: 'کره جنوبی',
    code: 'KOR',
    color: '#3b82f6',
    accentColor: '#93c5fd',
    region: 'asia',
    personality: 'Defensive',
    flagColors: ['#f8fafc', '#dc2626', '#1d4ed8'],
    treasury: 350,
    manpower: 220,
    oil: 120,
    provinces: [
      { id: 'kor_seo', name: 'سئول و شمال', city: 'سئول', lon: 127.0, lat: 37.55, terrain: 'Urban', type: 'Capital', pop: 24000, econ: 52, oil: 8, fort: 4, infra: 4, vp: 16, isCapital: true, buildings: { fort: 4, factory: 4, airbase: 3, supplyHub: 3, barracks: 3 }, garrison: { infantry: 22, armor: 8, artillery: 6, air: 4 } },
      { id: 'kor_bus', name: 'بوسان و جنوب', city: 'بوسان', lon: 128.4, lat: 35.3, terrain: 'Coastal', type: 'Port', pop: 9200, econ: 34, oil: 6, infra: 4, vp: 9, buildings: { port: 4, factory: 3 }, garrison: { infantry: 14, naval: 5 } },
    ],
  },
  {
    id: 'japan',
    isoId: '392',
    name: 'ژاپن',
    shortName: 'ژاپن',
    code: 'JPN',
    color: '#be123c',
    accentColor: '#fda4af',
    region: 'asia',
    personality: 'Balanced',
    flagColors: ['#f8fafc', '#dc2626', '#f8fafc'],
    treasury: 430,
    manpower: 250,
    oil: 130,
    provinces: [
      { id: 'jpn_tok', name: 'توکیو و کانتو', city: 'توکیو', lon: 139.7, lat: 35.7, terrain: 'Urban', type: 'Capital', pop: 36000, econ: 62, oil: 6, fort: 2, infra: 5, vp: 16, isCapital: true, buildings: { fort: 2, factory: 4, port: 4, airbase: 3, supplyHub: 4 }, garrison: { infantry: 22, armor: 5, naval: 7, air: 5 } },
      { id: 'jpn_osa', name: 'اوساکا و غرب', city: 'اوساکا', lon: 134.5, lat: 34.4, terrain: 'Coastal', type: 'Port', pop: 21000, econ: 46, oil: 6, infra: 4, vp: 10, buildings: { port: 3, factory: 3, barracks: 2 }, garrison: { infantry: 16, naval: 5, paratroopers: 3 } },
      { id: 'jpn_hok', name: 'هوکایدو و شمال', city: 'ساپورو', lon: 142.2, lat: 42.5, terrain: 'Mountains', type: 'Airbase', pop: 8400, econ: 26, oil: 8, fort: 2, infra: 3, vp: 7, buildings: { airbase: 3, fort: 2, port: 2 }, garrison: { infantry: 12, air: 3 } },
    ],
  },
  {
    id: 'indonesia',
    isoId: '360',
    name: 'اندونزی',
    shortName: 'اندونزی',
    code: 'IDN',
    color: '#c2410c',
    accentColor: '#fb923c',
    region: 'asia',
    personality: 'Balanced',
    flagColors: ['#dc2626', '#f8fafc', '#dc2626'],
    treasury: 270,
    manpower: 370,
    oil: 210,
    provinces: [
      { id: 'idn_jak', name: 'جاوه و جاکارتا', city: 'جاکارتا', lon: 109.5, lat: -7.0, terrain: 'Urban', type: 'Capital', pop: 42000, econ: 40, oil: 16, infra: 3, vp: 15, isCapital: true, buildings: { port: 3, factory: 3, barracks: 3, airbase: 2 }, garrison: { infantry: 22, naval: 5, air: 2 } },
      { id: 'idn_sum', name: 'سوماترا', city: 'مدان', lon: 101.5, lat: 0.2, terrain: 'Forest', type: 'Resource', pop: 18000, econ: 28, oil: 28, infra: 2, vp: 8, buildings: { port: 2, factory: 2 }, garrison: { infantry: 14, naval: 3 } },
      { id: 'idn_kal', name: 'کالیمانتان', city: 'بالی‌کپاپان', lon: 117, lat: -1.2, terrain: 'Forest', type: 'Port', pop: 12000, econ: 26, oil: 22, infra: 2, vp: 7, buildings: { port: 2, airbase: 2 }, garrison: { infantry: 12, naval: 3 } },
    ],
  },
  {
    id: 'australia',
    isoId: '036',
    name: 'استرالیا',
    shortName: 'استرالیا',
    code: 'AUS',
    color: '#0891b2',
    accentColor: '#67e8f9',
    region: 'oceania',
    personality: 'Defensive',
    flagColors: ['#1e3a8a', '#f8fafc', '#dc2626'],
    labelPos: pt(134, -25),
    treasury: 360,
    manpower: 200,
    oil: 190,
    provinces: [
      { id: 'aus_can', name: 'سیدنی و کانبرا', city: 'کانبرا', secondaryCity: 'سیدنی', lon: 148, lat: -33, terrain: 'Coastal', type: 'Capital', pop: 8800, econ: 44, oil: 10, fort: 2, infra: 4, vp: 15, isCapital: true, buildings: { port: 3, factory: 3, airbase: 3, supplyHub: 2 }, garrison: { infantry: 16, armor: 4, naval: 5, air: 4 } },
      { id: 'aus_qld', name: 'کوئینزلند', city: 'بریزبن', lon: 142, lat: -20, terrain: 'Plains', type: 'Airbase', pop: 5800, econ: 30, oil: 18, infra: 3, vp: 8, buildings: { airbase: 3, port: 2 }, garrison: { infantry: 12, air: 3, paratroopers: 3 } },
      { id: 'aus_wa', name: 'استرالیای غربی', city: 'پرت', lon: 122, lat: -27, terrain: 'Desert', type: 'Resource', pop: 3200, econ: 32, oil: 28, infra: 3, vp: 8, buildings: { port: 3, factory: 2 }, garrison: { infantry: 10, naval: 3 } },
    ],
  },
  {
    id: 'south_africa',
    isoId: '710',
    name: 'آفریقای جنوبی',
    shortName: 'آفریقای جنوبی',
    code: 'ZAF',
    color: '#65a30d',
    accentColor: '#bef264',
    region: 'africa',
    personality: 'Balanced',
    flagColors: ['#16a34a', '#facc15', '#dc2626'],
    treasury: 250,
    manpower: 240,
    oil: 120,
    provinces: [
      { id: 'zaf_pre', name: 'پرتوریا و گائوتنگ', city: 'پرتوریا', secondaryCity: 'ژوهانسبورگ', lon: 27.9, lat: -26, terrain: 'Plains', type: 'Capital', pop: 14500, econ: 36, oil: 12, fort: 2, infra: 3, vp: 14, isCapital: true, buildings: { factory: 3, supplyHub: 2, barracks: 2, airbase: 2 }, garrison: { infantry: 18, armor: 5, artillery: 3, air: 2 } },
      { id: 'zaf_cpt', name: 'کیپ و ساحل', city: 'کیپ‌تاون', lon: 21.5, lat: -32.2, terrain: 'Coastal', type: 'Port', pop: 11200, econ: 30, oil: 10, infra: 3, vp: 10, buildings: { port: 3, factory: 2 }, garrison: { infantry: 14, naval: 4 } },
    ],
  },
];

/** Curated sea routes spanning Persian Gulf, Caspian, Mediterranean, Black Sea, Atlantic, Pacific & Indian Ocean. */
const SEA_LINKS: [string, string][] = [
  ['irn_hrm', 'sau_eas'], ['irn_hrm', 'iso_784'], ['irn_hrm', 'iso_512'], ['irn_hrm', 'pak_bal'],
  ['irn_khu', 'irq_bsr'], ['irn_khu', 'iso_414'], ['irn_khu', 'sau_eas'], ['irn_sis', 'ind_mum'],
  ['irn_azr', 'iso_031'], ['irn_teh', 'iso_795'], ['irn_teh', 'iso_398'],
  ['tur_ist', 'ukr_ode'], ['tur_ist', 'rus_ros'], ['tur_ist', 'iso_300'], ['tur_izm', 'iso_300'],
  ['tur_med', 'egy_cai'], ['tur_med', 'isr_jer'], ['tur_med', 'syr_dam'],
  ['egy_sin', 'sau_jed'], ['egy_cai', 'ita_nap'], ['egy_cai', 'fra_med'],
  ['usa_ny', 'uk_lon'], ['usa_ny', 'fra_atl'], ['usa_ny', 'can_qc'], ['usa_fl', 'bra_ne'],
  ['usa_ca', 'jpn_tok'], ['usa_ca', 'aus_can'], ['usa_tx', 'bra_ne'],
  ['uk_lon', 'fra_par'], ['uk_lon', 'deu_rur'], ['uk_sco', 'rus_spb'],
  ['fra_med', 'ita_rom'], ['fra_med', 'esp_bcn'], ['ita_nap', 'tur_izm'],
  ['chn_sha', 'jpn_osa'], ['chn_sha', 'kor_bus'], ['chn_gua', 'jpn_osa'],
  ['kor_bus', 'jpn_osa'], ['jpn_hok', 'rus_fe'], ['jpn_tok', 'aus_can'],
  ['idn_jak', 'aus_wa'], ['idn_kal', 'aus_qld'], ['idn_jak', 'chn_gua'],
  ['ind_mum', 'sau_eas'], ['ind_che', 'idn_sum'], ['aus_wa', 'zaf_cpt'],
  ['pol_gdn', 'rus_spb'], ['deu_rur', 'pol_gdn'], ['esp_and', 'egy_cai'],
];

const MINOR_PALETTE = [
  '#475569', '#52525b', '#3f6212', '#1e40af', '#7c2d12',
  '#3730a3', '#155e75', '#831843', '#4c1d95', '#065f46',
  '#713f12', '#334155', '#1d4e89', '#6b4226', '#2e5e4e',
];

function hashColor(iso: string): string {
  let h = 0;
  for (let i = 0; i < iso.length; i++) h = (h * 31 + iso.charCodeAt(i)) >>> 0;
  return MINOR_PALETTE[h % MINOR_PALETTE.length];
}

function inferRegion(lon: number, lat: number): RegionId {
  if (lon >= 24 && lon <= 64 && lat >= 12 && lat <= 42) return 'middle_east';
  if (lon >= -25 && lon <= 45 && lat >= 35) return 'europe';
  if (lon >= 45 && lat >= 5) return 'asia';
  if (lon < -25) return 'americas';
  if (lon >= 110 && lat < 5) return 'oceania';
  return 'africa';
}

function defaultBuildings(partial?: Partial<BuildingLevels>, type?: NodeType): BuildingLevels {
  return {
    factory: partial?.factory ?? (type === 'Industrial' ? 3 : 1),
    fort: partial?.fort ?? (type === 'Fortress' ? 3 : 1),
    supplyHub: partial?.supplyHub ?? (type === 'Capital' ? 3 : 1),
    airbase: partial?.airbase ?? (type === 'Airbase' ? 3 : 0),
    port: partial?.port ?? (type === 'Port' ? 3 : 0),
    barracks: partial?.barracks ?? 1,
  };
}

function defaultGarrison(partial?: Partial<UnitBreakdown>): UnitBreakdown {
  return {
    infantry: partial?.infantry ?? 8,
    armor: partial?.armor ?? 1,
    artillery: partial?.artillery ?? 1,
    air: partial?.air ?? 0,
    naval: partial?.naval ?? 0,
    paratroopers: partial?.paratroopers ?? 0,
  };
}

function boundsToBox(b: GeoBounds): GeoPoint[] {
  const padLon = Math.max(1.5, (b.maxLon - b.minLon) * 0.25);
  const padLat = Math.max(1.5, (b.maxLat - b.minLat) * 0.25);
  return [
    pt(b.minLon - padLon, b.minLat - padLat),
    pt(b.maxLon + padLon, b.minLat - padLat),
    pt(b.maxLon + padLon, b.maxLat + padLat),
    pt(b.minLon - padLon, b.maxLat + padLat),
  ];
}

function addUnique(arr: string[], val: string) {
  if (!arr.includes(val)) arr.push(val);
}

export function loadWorldData(): WorldData {
  const atlas = getRealWorldAtlas();
  const countries: Country[] = [];
  const provinces: Province[] = [];
  const provinceMap: Record<string, Province> = {};
  const isoToCountryId: Record<string, string> = {};
  const majorByIso = new Map(MAJOR_CONFIGS.map((m) => [m.isoId, m]));

  for (const geom of atlas.list) {
    // Skip ultra-tiny micro-specks that cannot be meaningfully clicked
    if (!majorByIso.has(geom.isoId) && geom.areaScore < 0.35) continue;

    const major = majorByIso.get(geom.isoId);
    const countryId = major ? major.id : `iso_${geom.isoId}`;
    isoToCountryId[geom.isoId] = countryId;

    const persianName =
      major?.name ?? PERSIAN_COUNTRY_NAMES[geom.isoId] ?? geom.englishName;

    if (major) {
      const bbox = boundsToBox(geom.bounds);
      const cells = buildVoronoiCells(
        bbox,
        major.provinces.map((p) => ({ id: p.id, center: pt(p.lon, p.lat) }))
      );

      let capitalId = major.provinces[0].id;
      let totalVP = 0;
      const myProvs: Province[] = [];

      for (const ps of major.provinces) {
        if (ps.isCapital) capitalId = ps.id;
        const buildings = defaultBuildings(ps.buildings, ps.type);
        const vp = ps.vp ?? (ps.isCapital ? 16 : 8);
        totalVP += vp;

        const cities: City[] = [
          {
            id: `${ps.id}_c1`,
            name: ps.city,
            provinceId: ps.id,
            countryId,
            lon: ps.lon,
            lat: ps.lat,
            type: ps.type,
            population: Math.round(ps.pop * (ps.secondaryCity ? 0.65 : 1)),
            victoryPoints: vp,
            isCapital: Boolean(ps.isCapital),
            importance: 1,
          },
        ];
        if (ps.secondaryCity) {
          cities.push({
            id: `${ps.id}_c2`,
            name: ps.secondaryCity,
            provinceId: ps.id,
            countryId,
            lon: ps.lon + 0.85,
            lat: ps.lat - 0.55,
            type: 'Standard',
            population: Math.round(ps.pop * 0.35),
            victoryPoints: 3,
            importance: 2,
          });
        }

        const infra = ps.infra ?? 3;
        const foodProduction = Math.max(
          6,
          Math.round((Math.sqrt(ps.pop) * 0.42 + ps.econ * 0.35) * FOOD_TERRAIN_MULT[ps.terrain] * (1 + infra * 0.08))
        );

        const prov: Province = {
          id: ps.id,
          name: ps.name,
          countryId,
          coreOwner: countryId,
          terrain: ps.terrain,
          primaryType: ps.type,
          center: pt(ps.lon, ps.lat),
          polygon: cells[ps.id] ?? bbox,
          cities,
          landNeighbors: [],
          seaRoutes: [],
          population: ps.pop,
          manpowerBase: Math.max(8, Math.round(ps.pop / 900)),
          economy: ps.econ,
          oilProduction: ps.oil,
          foodProduction,
          infrastructure: infra,
          fortification: buildings.fort,
          stability: 85,
          victoryPoints: vp,
          buildings,
          garrison: defaultGarrison(ps.garrison),
          supplyStatus: 'Supplied',
          supplyDistance: ps.isCapital ? 0 : 1,
          captureProgress: 100,
          contestedBy: null,
          blockaded: false,
          lastBattleTurn: -10,
        };
        myProvs.push(prov);
        provinces.push(prov);
        provinceMap[prov.id] = prov;
      }

      // Guarantee connected internal province graph inside each major country
      for (let i = 0; i < myProvs.length; i++) {
        const dists = myProvs
          .map((o, j) => ({
            j,
            d: Math.hypot(o.center.lon - myProvs[i].center.lon, o.center.lat - myProvs[i].center.lat),
          }))
          .filter((x) => x.j !== i)
          .sort((a, b) => a.d - b.d);
        for (let k = 0; k < Math.min(3, dists.length); k++) {
          const target = myProvs[dists[k].j];
          addUnique(myProvs[i].landNeighbors, target.id);
          addUnique(target.landNeighbors, myProvs[i].id);
        }
      }

      const initIncomeFood = myProvs.reduce((acc, p) => acc + p.foodProduction, 0);
      const initFoodConsumption = Math.round(
        myProvs.reduce(
          (acc, p) =>
            acc + UNIT_ORDER.reduce((s, u) => s + p.garrison[u] * UNIT_FOOD_UPKEEP[u], 0),
          0
        )
      );

      countries.push({
        id: countryId,
        isoId: geom.isoId,
        name: major.name,
        shortName: major.shortName,
        code: major.code,
        color: major.color,
        accentColor: major.accentColor,
        region: major.region,
        capitalProvinceId: capitalId,
        originalCapitalId: capitalId,
        personality: major.personality,
        treasury: major.treasury,
        manpower: major.manpower,
        oil: major.oil,
        food: Math.max(120, initIncomeFood * 6),
        stability: 85,
        incomeTreasury: 0,
        incomeManpower: 0,
        incomeOil: 0,
        incomeFood: initIncomeFood,
        foodConsumption: initFoodConsumption,
        diplomacy: {},
        capitulated: false,
        overlordId: null,
        initialVictoryPoints: totalVP,
        flagColors: major.flagColors,
        outline: geom.rings[0],
        labelPos: major.labelPos ?? geom.centroid,
        isMajor: true,
        neighbors: [],
        bounds: geom.bounds,
      });
    } else {
      // Auto-create real minor sovereign state with exact Natural Earth border!
      const c = hashColor(geom.isoId);
      const provId = `iso_${geom.isoId}`;
      const sizeScale = Math.min(2.2, Math.max(0.65, Math.sqrt(geom.areaScore / 18)));
      const garrisonSize = Math.round(7 + sizeScale * 6);
      const econ = Math.round(14 + sizeScale * 14);
      const oil = ['414', '634', '784', '512', '434', '012', '398', '031', '795', '862'].includes(geom.isoId)
        ? Math.round(28 + sizeScale * 12)
        : Math.round(4 + sizeScale * 5);

      const minorTerrain: TerrainType =
        Math.abs(geom.centroid.lat) < 28 && geom.centroid.lon > -15 && geom.centroid.lon < 65
          ? 'Desert'
          : 'Plains';
      const minorPop = Math.round(2200 * sizeScale);
      const minorFoodProd = Math.max(
        6,
        Math.round((Math.sqrt(minorPop) * 0.42 + econ * 0.35) * FOOD_TERRAIN_MULT[minorTerrain] * (1 + 2 * 0.08))
      );
      const minorGarrison: UnitBreakdown = {
        infantry: garrisonSize,
        armor: Math.floor(sizeScale * 2),
        artillery: 1,
        air: 0,
        naval: 0,
        paratroopers: 0,
      };
      const minorFoodCons = Math.round(
        UNIT_ORDER.reduce((s, u) => s + minorGarrison[u] * UNIT_FOOD_UPKEEP[u], 0)
      );

      const prov: Province = {
        id: provId,
        name: persianName,
        countryId,
        coreOwner: countryId,
        terrain: minorTerrain,
        primaryType: 'Capital',
        center: geom.centroid,
        polygon: boundsToBox(geom.bounds),
        cities: [
          {
            id: `${provId}_c1`,
            name: persianName,
            provinceId: provId,
            countryId,
            lon: geom.centroid.lon,
            lat: geom.centroid.lat,
            type: 'Capital',
            population: minorPop,
            victoryPoints: 8,
            isCapital: true,
            importance: 1,
          },
        ],
        landNeighbors: [],
        seaRoutes: [],
        population: minorPop,
        manpowerBase: Math.round(8 * sizeScale),
        economy: econ,
        oilProduction: oil,
        foodProduction: minorFoodProd,
        infrastructure: 2,
        fortification: 1,
        stability: 80,
        victoryPoints: 8,
        buildings: defaultBuildings({ fort: 1, factory: 1, supplyHub: 1, barracks: 1 }, 'Capital'),
        garrison: minorGarrison,
        supplyStatus: 'Supplied',
        supplyDistance: 0,
        captureProgress: 100,
        contestedBy: null,
        blockaded: false,
        lastBattleTurn: -10,
      };
      provinces.push(prov);
      provinceMap[provId] = prov;

      countries.push({
        id: countryId,
        isoId: geom.isoId,
        name: persianName,
        shortName: persianName,
        code: geom.isoId,
        color: c,
        accentColor: '#94a3b8',
        region: inferRegion(geom.centroid.lon, geom.centroid.lat),
        capitalProvinceId: provId,
        originalCapitalId: provId,
        personality: 'Defensive',
        treasury: Math.round(110 + sizeScale * 60),
        manpower: Math.round(120 + sizeScale * 50),
        oil: Math.round(60 + oil * 2),
        food: Math.max(120, minorFoodProd * 6),
        stability: 80,
        incomeTreasury: 0,
        incomeManpower: 0,
        incomeOil: 0,
        incomeFood: minorFoodProd,
        foodConsumption: minorFoodCons,
        diplomacy: {},
        capitulated: false,
        overlordId: null,
        initialVictoryPoints: 8,
        flagColors: [c, '#e2e8f0', '#0f172a'],
        outline: geom.rings[0],
        labelPos: geom.centroid,
        isMajor: false,
        neighbors: [],
        bounds: geom.bounds,
      });
    }
  }

  // Wire EXACT land-border neighbors from Natural Earth 50m topology!
  const countryMap = new Map(countries.map((c) => [c.id, c]));
  for (const geom of atlas.list) {
    const aId = isoToCountryId[geom.isoId];
    const cA = countryMap.get(aId);
    if (!cA) continue;
    const provsA = provinces.filter((p) => p.coreOwner === aId);

    for (const nIso of geom.neighborIsoIds) {
      const bId = isoToCountryId[nIso];
      const cB = countryMap.get(bId);
      if (!cB || aId === bId) continue;
      addUnique(cA.neighbors, bId);

      // Link the closest province pair across this real shared border
      const provsB = provinces.filter((p) => p.coreOwner === bId);
      let bestPair: [Province, Province] | null = null;
      let bestDist = Infinity;
      for (const pA of provsA) {
        for (const pB of provsB) {
          const d = Math.hypot(pA.center.lon - pB.center.lon, pA.center.lat - pB.center.lat);
          if (d < bestDist) {
            bestDist = d;
            bestPair = [pA, pB];
          }
        }
      }
      if (bestPair) {
        addUnique(bestPair[0].landNeighbors, bestPair[1].id);
        addUnique(bestPair[1].landNeighbors, bestPair[0].id);
      }
    }
  }

  // Apply explicit maritime sea routes
  for (const [a, b] of SEA_LINKS) {
    if (provinceMap[a] && provinceMap[b]) {
      addUnique(provinceMap[a].seaRoutes, b);
      addUnique(provinceMap[b].seaRoutes, a);
    }
  }

  // Initialize neutral diplomatic relations
  for (const c of countries) {
    for (const o of countries) {
      if (c.id === o.id) continue;
      c.diplomacy[o.id] = {
        status: 'Neutral',
        opinion: 0,
        truceTurns: 0,
        warScore: 0,
      };
    }
  }

  // Attach dense real-world cities to the closest province of matching coreOwner
  let extraCityIdx = 0;
  const provsByCountry = new Map<string, Province[]>();
  for (const p of provinces) {
    const arr = provsByCountry.get(p.coreOwner) ?? [];
    arr.push(p);
    provsByCountry.set(p.coreOwner, arr);
  }
  for (const seed of EXTRA_WORLD_CITIES) {
    const pool = provsByCountry.get(seed.countryId);
    if (!pool || pool.length === 0) continue;
    // Skip duplicate names inside the same country
    const already = pool.some((p) => p.cities.some((c) => c.name === seed.name));
    if (already) continue;
    let best = pool[0];
    let bestDist = Infinity;
    for (const p of pool) {
      const d = Math.hypot(p.center.lon - seed.lon, p.center.lat - seed.lat);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    extraCityIdx += 1;
    best.cities.push({
      id: `${best.id}_ex_${extraCityIdx}`,
      name: seed.name,
      provinceId: best.id,
      countryId: best.countryId,
      lon: seed.lon,
      lat: seed.lat,
      type: seed.type,
      population: seed.pop,
      victoryPoints: seed.importance === 1 ? 3 : seed.importance === 2 ? 2 : 1,
      importance: seed.importance,
    });
  }

  return {
    name: 'اطلس نبرد',
    version: '2.1-ne50m-geo',
    countries,
    provinces,
  };
}

/** Applies scenario-specific initial wars, alliances, and world tension. */
export function applyScenario(
  countries: Record<string, Country>,
  scenario: ScenarioId
): number {
  const setRel = (
    a: string,
    b: string,
    status: DiplomacyRelation['status'],
    opinion: number
  ) => {
    if (!countries[a] || !countries[b]) return;
    countries[a].diplomacy[b] = { status, opinion, truceTurns: 0, warScore: 0 };
    countries[b].diplomacy[a] = { status, opinion, truceTurns: 0, warScore: 0 };
  };

  if (scenario === 'modern') {
    setRel('russia', 'ukraine', 'War', -90);
    setRel('usa', 'uk', 'Alliance', 75);
    setRel('usa', 'canada', 'Alliance', 85);
    setRel('usa', 'france', 'Alliance', 65);
    setRel('usa', 'germany', 'Alliance', 65);
    setRel('usa', 'poland', 'Alliance', 70);
    setRel('usa', 'japan', 'Alliance', 75);
    setRel('usa', 'south_korea', 'Alliance', 75);
    setRel('uk', 'france', 'Alliance', 70);
    setRel('france', 'germany', 'Alliance', 70);
    setRel('germany', 'poland', 'Alliance', 60);
    setRel('israel', 'usa', 'Alliance', 72);
    setRel('iran', 'israel', 'Neutral', -80);
    setRel('iran', 'syria', 'Alliance', 55);
    setRel('iran', 'iraq', 'NAP', 35);
    setRel('iran', 'saudi', 'Neutral', -35);
    setRel('india', 'pakistan', 'Neutral', -55);
    setRel('china', 'russia', 'NAP', 45);
    setRel('china', 'usa', 'Neutral', -35);
    return 48;
  }

  if (scenario === 'coldfront') {
    setRel('usa', 'russia', 'War', -88);
    setRel('usa', 'uk', 'Alliance', 80);
    setRel('usa', 'germany', 'Alliance', 75);
    setRel('usa', 'france', 'Alliance', 70);
    setRel('usa', 'poland', 'Alliance', 75);
    setRel('usa', 'japan', 'Alliance', 78);
    setRel('russia', 'china', 'Alliance', 65);
    setRel('russia', 'iran', 'Alliance', 60);
    setRel('iran', 'israel', 'War', -92);
    setRel('iran', 'iraq', 'War', -75);
    setRel('india', 'pakistan', 'War', -88);
    setRel('ukraine', 'russia', 'War', -95);
    setRel('usa', 'australia', 'Alliance', 75);
    return 74;
  }

  return 28;
}

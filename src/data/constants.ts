import {
  BuildingSpec,
  BuildingType,
  DiplomaticStatus,
  NodeType,
  RegionId,
  SupplyStatus,
  TerrainType,
  UnitBreakdown,
  UnitSpec,
  UnitType,
} from '../types/game';

export const UNIT_ORDER: UnitType[] = [
  'infantry',
  'armor',
  'artillery',
  'air',
  'naval',
  'paratroopers',
];

export const UNIT_SPECS: Record<UnitType, UnitSpec> = {
  infantry: {
    id: 'infantry',
    name: 'پیاده‌نظام',
    costMoney: 25,
    costManpower: 35,
    costOil: 4,
    attack: 1.0,
    defense: 1.45,
    speed: 1,
    recruitBatch: 12,
    strengths: 'دفاع عالی در شهر و کوهستان، ارزان و پایدار',
    weaknesses: 'ضعیف در برابر زرهی در دشت باز',
    terrainAttackMod: {
      Plains: 1.0,
      Mountains: 0.9,
      Urban: 1.15,
      Desert: 0.95,
      Forest: 1.1,
      Coastal: 1.0,
    },
    terrainDefenseMod: {
      Plains: 1.0,
      Mountains: 1.45,
      Urban: 1.5,
      Desert: 1.0,
      Forest: 1.3,
      Coastal: 1.1,
    },
  },
  armor: {
    id: 'armor',
    name: 'زرهی و تانک',
    costMoney: 65,
    costManpower: 16,
    costOil: 28,
    attack: 3.1,
    defense: 1.85,
    speed: 2,
    recruitBatch: 5,
    strengths: 'نفوذ سریع در دشت و بیابان',
    weaknesses: 'مصرف بالای سوخت؛ آسیب‌پذیر در شهر و کوهستان',
    terrainAttackMod: {
      Plains: 1.4,
      Mountains: 0.58,
      Urban: 0.65,
      Desert: 1.35,
      Forest: 0.82,
      Coastal: 1.05,
    },
    terrainDefenseMod: {
      Plains: 1.15,
      Mountains: 0.72,
      Urban: 0.72,
      Desert: 1.2,
      Forest: 0.9,
      Coastal: 1.0,
    },
  },
  artillery: {
    id: 'artillery',
    name: 'توپخانه',
    costMoney: 55,
    costManpower: 12,
    costOil: 12,
    attack: 2.35,
    defense: 1.1,
    speed: 1,
    recruitBatch: 4,
    strengths: 'تخریب استحکامات و فرسایش روحیه دشمن',
    weaknesses: 'شکننده بدون پوشش پیاده‌نظام',
    terrainAttackMod: {
      Plains: 1.15,
      Mountains: 0.9,
      Urban: 1.25,
      Desert: 1.1,
      Forest: 0.95,
      Coastal: 1.1,
    },
    terrainDefenseMod: {
      Plains: 0.95,
      Mountains: 1.1,
      Urban: 0.9,
      Desert: 0.95,
      Forest: 1.0,
      Coastal: 1.0,
    },
  },
  air: {
    id: 'air',
    name: 'نیروی هوایی',
    costMoney: 85,
    costManpower: 10,
    costOil: 34,
    attack: 3.6,
    defense: 1.2,
    speed: 3,
    recruitBatch: 3,
    strengths: 'بمباران استحکامات، مراکز تدارکات و زیرساخت',
    weaknesses: 'نیازمند سوخت و پایگاه هوایی',
    terrainAttackMod: {
      Plains: 1.25,
      Mountains: 1.0,
      Urban: 1.15,
      Desert: 1.25,
      Forest: 0.95,
      Coastal: 1.2,
    },
    terrainDefenseMod: {
      Plains: 1.0,
      Mountains: 1.0,
      Urban: 1.0,
      Desert: 1.0,
      Forest: 1.0,
      Coastal: 1.0,
    },
  },
  naval: {
    id: 'naval',
    name: 'ناوگان دریایی',
    costMoney: 90,
    costManpower: 14,
    costOil: 36,
    attack: 2.75,
    defense: 2.1,
    speed: 2,
    recruitBatch: 3,
    strengths: 'محاصره بنادر دشمن و عملیات آبی‌خاکی',
    weaknesses: 'نیازمند بندر در استان ساحلی',
    terrainAttackMod: {
      Plains: 0.9,
      Mountains: 0.6,
      Urban: 0.9,
      Desert: 0.8,
      Forest: 0.8,
      Coastal: 1.45,
    },
    terrainDefenseMod: {
      Plains: 0.8,
      Mountains: 0.8,
      Urban: 0.9,
      Desert: 0.8,
      Forest: 0.8,
      Coastal: 1.45,
    },
  },
  paratroopers: {
    id: 'paratroopers',
    name: 'چترباز و ویژه',
    costMoney: 70,
    costManpower: 22,
    costOil: 20,
    attack: 2.1,
    defense: 1.35,
    speed: 3,
    recruitBatch: 5,
    strengths: 'فرود پشت خطوط دشمن در شهرهای کم‌دفاع',
    weaknesses: 'آسیب‌پذیر در صورت قطع تدارکات',
    terrainAttackMod: {
      Plains: 1.1,
      Mountains: 1.1,
      Urban: 1.2,
      Desert: 1.05,
      Forest: 1.1,
      Coastal: 1.15,
    },
    terrainDefenseMod: {
      Plains: 1.0,
      Mountains: 1.2,
      Urban: 1.25,
      Desert: 0.95,
      Forest: 1.2,
      Coastal: 1.1,
    },
  },
};

export const BUILDING_ORDER: BuildingType[] = [
  'factory',
  'fort',
  'supplyHub',
  'airbase',
  'port',
  'barracks',
];

export const BUILDING_SPECS: Record<BuildingType, BuildingSpec> = {
  factory: {
    id: 'factory',
    name: 'کارخانه و پالایشگاه',
    shortDesc: '+۱۸ دلار درآمد و +۸ نفت در نوبت',
    baseCost: 75,
    costStep: 45,
    maxLevel: 5,
  },
  fort: {
    id: 'fort',
    name: 'سنگر و استحکامات',
    shortDesc: '+۱۴٪ پاداش دفاعی در هر سطح',
    baseCost: 60,
    costStep: 40,
    maxLevel: 5,
  },
  supplyHub: {
    id: 'supplyHub',
    name: 'پایگاه تدارکات و راه‌آهن',
    shortDesc: 'تقویت زنجیره تأمین و افزایش برد تدارکات',
    baseCost: 65,
    costStep: 40,
    maxLevel: 5,
  },
  airbase: {
    id: 'airbase',
    name: 'پایگاه هوایی',
    shortDesc: 'افزایش برد حمله هوایی و چتربازان',
    baseCost: 80,
    costStep: 45,
    maxLevel: 5,
  },
  port: {
    id: 'port',
    name: 'بندر نظامی',
    shortDesc: 'تأمین دریایی، ناوگان و تهاجم آبی‌خاکی',
    baseCost: 75,
    costStep: 45,
    maxLevel: 5,
  },
  barracks: {
    id: 'barracks',
    name: 'مرکز جذب و پادگان',
    shortDesc: '+۱۶ نیروی انسانی و بازسازی سریع‌تر',
    baseCost: 55,
    costStep: 35,
    maxLevel: 5,
  },
};

export const TERRAIN_META: Record<
  TerrainType,
  {
    color: string;
    defenseBonus: number;
    movementSpeed: number;
    label: string;
  }
> = {
  Plains: {
    color: '#4e6b4f',
    defenseBonus: 0,
    movementSpeed: 1.0,
    label: 'دشت',
  },
  Mountains: {
    color: '#78716c',
    defenseBonus: 0.35,
    movementSpeed: 0.55,
    label: 'کوهستان',
  },
  Urban: {
    color: '#64748b',
    defenseBonus: 0.3,
    movementSpeed: 0.75,
    label: 'شهری',
  },
  Desert: {
    color: '#a38754',
    defenseBonus: 0.05,
    movementSpeed: 0.9,
    label: 'بیابان',
  },
  Forest: {
    color: '#2d5d44',
    defenseBonus: 0.22,
    movementSpeed: 0.75,
    label: 'جنگل',
  },
  Coastal: {
    color: '#3a7288',
    defenseBonus: 0.1,
    movementSpeed: 0.95,
    label: 'ساحلی',
  },
};

export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  Capital: 'پایتخت',
  Industrial: 'قطب صنعتی',
  Port: 'بندر راهبردی',
  Fortress: 'دژ دفاعی',
  Airbase: 'پایگاه هوایی',
  Resource: 'منبع نفت/انرژی',
  Standard: 'شهر کلیدی',
};

export const SUPPLY_LABELS: Record<SupplyStatus, string> = {
  Supplied: 'تأمین‌شده',
  Low: 'کمبود تدارکات',
  Encircled: 'محاصره‌شده',
};

export const DIPLOMACY_LABELS: Record<DiplomaticStatus, string> = {
  Neutral: 'بی‌طرف',
  War: 'در حال جنگ',
  Alliance: 'متحد نظامی',
  NAP: 'پیمان عدم تجاوز',
  Vassal: 'تابع',
  Overlord: 'حاکم',
};

export const PERSONALITY_LABELS: Record<string, string> = {
  Expansionist: 'توسعه‌طلب',
  Defensive: 'دفاعی',
  Balanced: 'متعادل',
};

export const REGIONS: {
  id: RegionId;
  label: string;
  lon: number;
  lat: number;
  zoom: number;
}[] = [
  { id: 'world', label: 'جهان', lon: 22, lat: 24, zoom: 1.08 },
  { id: 'middle_east', label: 'خاورمیانه', lon: 48, lat: 31, zoom: 4.3 },
  { id: 'europe', label: 'اروپا', lon: 15, lat: 50, zoom: 3.4 },
  { id: 'asia', label: 'آسیا', lon: 98, lat: 33, zoom: 2.35 },
  { id: 'americas', label: 'آمریکا', lon: -82, lat: 22, zoom: 1.75 },
  { id: 'africa', label: 'آفریقا', lon: 22, lat: 3, zoom: 2.15 },
  { id: 'oceania', label: 'اقیانوسیه', lon: 134, lat: -25, zoom: 3.0 },
];

export const EMPTY_UNITS: UnitBreakdown = {
  infantry: 0,
  armor: 0,
  artillery: 0,
  air: 0,
  naval: 0,
  paratroopers: 0,
};

export function totalUnits(g: UnitBreakdown): number {
  return g.infantry + g.armor + g.artillery + g.air + g.naval + g.paratroopers;
}

export function cloneUnits(g: UnitBreakdown): UnitBreakdown {
  return {
    infantry: Math.max(0, Math.round(g.infantry)),
    armor: Math.max(0, Math.round(g.armor)),
    artillery: Math.max(0, Math.round(g.artillery)),
    air: Math.max(0, Math.round(g.air)),
    naval: Math.max(0, Math.round(g.naval)),
    paratroopers: Math.max(0, Math.round(g.paratroopers)),
  };
}

export function buildingUpgradeCost(type: BuildingType, currentLevel: number): number {
  const spec = BUILDING_SPECS[type];
  return spec.baseCost + currentLevel * spec.costStep;
}

export const PERSIAN_MONTHS = [
  'دی', 'بهمن', 'اسفند',
  'فروردین', 'اردیبهشت', 'خرداد',
  'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر',
];

export function formatGameDate(year: number, month: number, week: number): string {
  const m = PERSIAN_MONTHS[Math.max(0, Math.min(11, month - 1))];
  return `هفته ${week} · ${m} ${year}`;
}

export const AIRSTRIKE_BASE_RANGE_DEG = 26;
export const AIRBORNE_BASE_RANGE_DEG = 24;
export const SAVE_STORAGE_KEY = 'atlas_front_fa_save_v2';

export const FOOD_TERRAIN_MULT: Record<TerrainType, number> = {
  Plains: 1.65,
  Coastal: 1.25,
  Forest: 1.15,
  Urban: 0.72,
  Mountains: 0.58,
  Desert: 0.32,
};

export const UNIT_FOOD_UPKEEP: Record<UnitType, number> = {
  infantry: 0.45,
  armor: 0.75,
  artillery: 0.55,
  air: 0.65,
  naval: 0.9,
  paratroopers: 0.6,
};

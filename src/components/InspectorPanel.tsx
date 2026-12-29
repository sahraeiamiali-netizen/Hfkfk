import React, { useState } from 'react';
import {
  X,
  Shield,
  Swords,
  ArrowRightLeft,
  Plane,
  Anchor,
  Crosshair,
  Compass,
  Building2,
  Handshake,
  Lock,
  AlertOctagon,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  BUILDING_ORDER,
  BUILDING_SPECS,
  DIPLOMACY_LABELS,
  NODE_TYPE_LABELS,
  PERSONALITY_LABELS,
  SUPPLY_LABELS,
  TERRAIN_META,
  UNIT_ORDER,
  UNIT_SPECS,
  buildingUpgradeCost,
  totalUnits,
} from '../data/constants';
import {
  BuildingType,
  Country,
  OrderModeState,
  Province,
  SecretTreaty,
  UnitType,
} from '../types/game';

interface InspectorPanelProps {
  open: boolean;
  onToggleOpen: () => void;
  countries: Record<string, Country>;
  provinces: Record<string, Province>;
  activePlayerCountryId: string;
  humanCountryIds: string[];
  secretTreaties: SecretTreaty[];
  selectedProvinceId: string | null;
  selectedCountryId: string | null;
  orderMode: OrderModeState;
  onSetOrderMode: (mode: OrderModeState) => void;
  onRecruit: (provinceId: string, unit: UnitType) => void;
  onBuild: (provinceId: string, building: BuildingType) => void;
  onDiplomacy: (
    targetCountryId: string,
    action: 'war' | 'peace' | 'alliance' | 'nap' | 'vassalize' | 'aid'
  ) => void;
  onOpenSecretDraft: (targetCountryId: string) => void;
  onSelectProvince: (provinceId: string) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  open,
  onToggleOpen,
  countries,
  provinces,
  activePlayerCountryId,
  humanCountryIds,
  secretTreaties,
  selectedProvinceId,
  selectedCountryId,
  orderMode,
  onSetOrderMode,
  onRecruit,
  onBuild,
  onDiplomacy,
  onOpenSecretDraft,
  onSelectProvince,
}) => {
  const [tab, setTab] = useState<'province' | 'country'>('province');
  const activeCountry = countries[activePlayerCountryId];
  const province = selectedProvinceId ? provinces[selectedProvinceId] : null;
  const targetCountry = province
    ? countries[province.countryId]
    : selectedCountryId
      ? countries[selectedCountryId]
      : activeCountry;

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label="باز کردن پنل فرماندهی"
        className="pointer-events-auto absolute top-16 left-3 z-20 flex items-center gap-1.5 px-3 py-2 rounded bg-[#091120]/94 border border-slate-700/80 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
      >
        <span>فرماندهی</span>
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    );
  }

  if (!activeCountry || !targetCountry) return null;

  const isOwnProvince = Boolean(province && province.countryId === activePlayerCountryId);
  const isOtherHuman =
    humanCountryIds.includes(targetCountry.id) &&
    targetCountry.id !== activePlayerCountryId;
  const hasIntel =
    !isOtherHuman ||
    secretTreaties.some(
      (t) =>
        t.kind === 'intel_share' &&
        t.status === 'active' &&
        ((t.proposerId === activePlayerCountryId && t.recipientId === targetCountry.id) ||
          (t.recipientId === activePlayerCountryId && t.proposerId === targetCountry.id))
    );

  const rel = activeCountry.diplomacy[targetCountry.id];
  const countryProvs = Object.values(provinces).filter(
    (p) => p.countryId === targetCountry.id
  );
  const countryVP = countryProvs.reduce((s, p) => s + p.victoryPoints, 0);
  const capPct =
    targetCountry.initialVictoryPoints > 0
      ? Math.max(0, Math.min(100, Math.round((1 - countryVP / targetCountry.initialVictoryPoints) * 100)))
      : 100;

  const effectiveTab = province ? tab : 'country';

  return (
    <aside className="pointer-events-auto absolute top-12 bottom-0 left-0 w-[336px] max-w-[92vw] z-20 flex flex-col bg-[#09101e]/96 border-r border-slate-800/90 text-slate-200 text-right">
      {/* Header & Tabs */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800">
        <div className="flex items-center gap-1 p-0.5 bg-slate-900 rounded">
          {province && (
            <button
              type="button"
              onClick={() => setTab('province')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-sm transition-colors ${
                effectiveTab === 'province'
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              استان و شهر
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('country')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-sm transition-colors ${
              effectiveTab === 'country'
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            کشور و دیپلماسی
          </button>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="بستن پنل"
          className="p-1 text-slate-400 hover:text-white transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto tactical-scroll p-3.5 space-y-4">
        {effectiveTab === 'province' && province ? (
          <>
            <div className="pb-3 border-b border-slate-800/80">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-normal text-white leading-tight">
                    {province.name}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {province.cities.map((c) => c.name).join(' · ')}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-sm shrink-0 ${
                    province.supplyStatus === 'Encircled'
                      ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                      : province.supplyStatus === 'Low'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                  }`}
                >
                  {SUPPLY_LABELS[province.supplyStatus]}
                </span>
              </div>

              <div className="flex items-center gap-2 mt-2 text-xs text-slate-300 flex-wrap">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: targetCountry.color }}
                />
                <span className="font-semibold">{targetCountry.name}</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400">{TERRAIN_META[province.terrain].label}</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400">{NODE_TYPE_LABELS[province.primaryType]}</span>
              </div>

              {province.blockaded && (
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-red-300 bg-red-950/50 border border-red-800/60 px-2 py-1 rounded">
                  <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
                  <span>محاصره دریایی فعال (۱۵٪- دفاع، ۳۵٪- درآمد)</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="py-2 bg-slate-900/70 rounded border border-slate-800/70">
                <div className="text-[10px] text-slate-400">درآمد</div>
                <div className="text-xs font-bold font-mono-num text-emerald-300 mt-0.5">
                  +${province.economy + province.buildings.factory * 18}
                </div>
              </div>
              <div className="py-2 bg-slate-900/70 rounded border border-slate-800/70">
                <div className="text-[10px] text-slate-400">استحکامات</div>
                <div className="text-xs font-bold font-mono-num text-sky-300 mt-0.5">
                  {province.fortification}/5
                </div>
              </div>
              <div className="py-2 bg-slate-900/70 rounded border border-slate-800/70">
                <div className="text-[10px] text-slate-400">دفاع</div>
                <div className="text-xs font-bold font-mono-num text-slate-100 mt-0.5">
                  +{Math.round((TERRAIN_META[province.terrain].defenseBonus + province.fortification * 0.14) * 100)}%
                </div>
              </div>
              <div className="py-2 bg-slate-900/70 rounded border border-slate-800/70">
                <div className="text-[10px] text-slate-400">ثبات</div>
                <div className="text-xs font-bold font-mono-num text-slate-100 mt-0.5">
                  {province.stability}%
                </div>
              </div>
              <div className="py-2 bg-slate-900/70 rounded border border-slate-800/70">
                <div className="text-[10px] text-slate-400">نفت</div>
                <div className="text-xs font-bold font-mono-num text-amber-300 mt-0.5">
                  +{province.oilProduction + province.buildings.factory * 8}
                </div>
              </div>
              <div className="py-2 bg-slate-900/70 rounded border border-slate-800/70">
                <div className="text-[10px] text-slate-400">امتیاز پیروزی</div>
                <div className="text-xs font-bold font-mono-num text-yellow-300 mt-0.5">
                  {province.victoryPoints}
                </div>
              </div>
              <div className="col-span-3 py-1.5 px-2.5 bg-slate-900/70 rounded border border-lime-900/45 flex items-center justify-between text-xs">
                <span className="text-[11px] text-slate-300">تولید غذا و کشاورزی استان</span>
                <span className="font-bold font-mono-num text-lime-300">+{province.foodProduction} / هفته</span>
              </div>
            </div>

            {isOwnProvince && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-200">فرامین تاکتیکی</h3>
                  {orderMode.type !== 'none' && (
                    <button
                      type="button"
                      onClick={() => onSetOrderMode({ type: 'none', sourceProvinceId: null })}
                      className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-0.5"
                    >
                      <X className="w-3 h-3" /> لغو
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={totalUnits(province.garrison) < 3}
                    onClick={() =>
                      onSetOrderMode({ type: 'attack', sourceProvinceId: province.id })
                    }
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold border transition-colors disabled:opacity-40 ${
                      orderMode.type === 'attack' && orderMode.sourceProvinceId === province.id
                        ? 'bg-red-600/30 border-red-500 text-red-200'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Swords className="w-3.5 h-3.5 text-red-400" />
                    حمله زمینی
                  </button>
                  <button
                    type="button"
                    disabled={totalUnits(province.garrison) < 2}
                    onClick={() =>
                      onSetOrderMode({ type: 'move', sourceProvinceId: province.id })
                    }
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold border transition-colors disabled:opacity-40 ${
                      orderMode.type === 'move' && orderMode.sourceProvinceId === province.id
                        ? 'bg-emerald-600/30 border-emerald-500 text-emerald-200'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-400" />
                    انتقال نیرو
                  </button>
                  <button
                    type="button"
                    disabled={province.garrison.artillery < 1}
                    onClick={() =>
                      onSetOrderMode({ type: 'bombard', sourceProvinceId: province.id })
                    }
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold border transition-colors disabled:opacity-40 ${
                      orderMode.type === 'bombard' && orderMode.sourceProvinceId === province.id
                        ? 'bg-amber-600/30 border-amber-500 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                    توپخانه
                  </button>
                  <button
                    type="button"
                    disabled={province.garrison.air < 1}
                    onClick={() =>
                      onSetOrderMode({ type: 'airstrike', sourceProvinceId: province.id })
                    }
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold border transition-colors disabled:opacity-40 ${
                      orderMode.type === 'airstrike' && orderMode.sourceProvinceId === province.id
                        ? 'bg-purple-600/30 border-purple-500 text-purple-200'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Plane className="w-3.5 h-3.5 text-purple-400" />
                    حمله هوایی
                  </button>
                  <button
                    type="button"
                    disabled={province.seaRoutes.length === 0 || province.garrison.naval < 1}
                    onClick={() =>
                      onSetOrderMode({ type: 'amphibious', sourceProvinceId: province.id })
                    }
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold border transition-colors disabled:opacity-40 ${
                      orderMode.type === 'amphibious' && orderMode.sourceProvinceId === province.id
                        ? 'bg-sky-600/30 border-sky-500 text-sky-200'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Anchor className="w-3.5 h-3.5 text-sky-400" />
                    تهاجم دریایی
                  </button>
                  <button
                    type="button"
                    disabled={province.garrison.paratroopers < 2}
                    onClick={() =>
                      onSetOrderMode({ type: 'airborne', sourceProvinceId: province.id })
                    }
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded text-xs font-semibold border transition-colors disabled:opacity-40 ${
                      orderMode.type === 'airborne' && orderMode.sourceProvinceId === province.id
                        ? 'bg-indigo-600/30 border-indigo-500 text-indigo-200'
                        : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5 text-indigo-400" />
                    هوابرد
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-200">نیروهای مستقر</h3>
                <span className="text-[11px] font-mono-num text-slate-400">
                  {hasIntel ? `${totalUnits(province.garrison)}` : 'مخفی'}
                </span>
              </div>
              {hasIntel ? (
                <div className="divide-y divide-slate-800/70 border border-slate-800/80 rounded bg-slate-900/40">
                  {UNIT_ORDER.map((u) => {
                    const spec = UNIT_SPECS[u];
                    const canAfford =
                      isOwnProvince &&
                      province.supplyStatus !== 'Encircled' &&
                      activeCountry.treasury >= spec.costMoney &&
                      activeCountry.manpower >= spec.costManpower &&
                      activeCountry.oil >= spec.costOil &&
                      (u !== 'naval' || province.seaRoutes.length > 0);
                    return (
                      <div
                        key={u}
                        className="flex items-center justify-between px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="text-slate-200 font-medium">{spec.name}</span>
                          <span className="font-mono-num text-slate-400">
                            {province.garrison[u]}
                          </span>
                        </div>
                        {isOwnProvince && (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onRecruit(province.id, u)}
                            title={`جذب +${spec.recruitBatch} ($${spec.costMoney}، ${spec.costManpower} نفر، ${spec.costOil} نفت)`}
                            className="px-2 py-0.5 rounded-sm bg-slate-800 hover:bg-sky-600/80 text-[10px] font-mono-num text-slate-200 hover:text-white transition-colors disabled:opacity-30 shrink-0"
                          >
                            +{spec.recruitBatch} · ${spec.costMoney}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 rounded bg-slate-900/60 border border-slate-800 text-xs text-slate-400">
                  آرایش نیروهای بازیکن مقابل محرمانه است. با امضای پیمان مخفی اشتراک اطلاعات، آن را آشکار کنید.
                </div>
              )}
            </div>

            {isOwnProvince && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  ساخت‌وساز و زیرساخت
                </h3>
                <div className="divide-y divide-slate-800/70 border border-slate-800/80 rounded bg-slate-900/40">
                  {BUILDING_ORDER.map((b) => {
                    const spec = BUILDING_SPECS[b];
                    const lv = province.buildings[b];
                    const cost = buildingUpgradeCost(b, lv);
                    const maxed = lv >= spec.maxLevel;
                    const portLocked = b === 'port' && province.seaRoutes.length === 0;
                    const canBuy = !maxed && !portLocked && activeCountry.treasury >= cost;
                    return (
                      <div
                        key={b}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-slate-200 font-medium truncate">
                            {spec.name}{' '}
                            <span className="text-slate-400 font-mono-num text-[11px]">
                              {lv}/{spec.maxLevel}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {spec.shortDesc}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onBuild(province.id, b)}
                          className="px-2 py-1 rounded-sm bg-slate-800 hover:bg-emerald-600/80 text-[10px] font-mono-num text-slate-200 hover:text-white transition-colors disabled:opacity-30 shrink-0"
                        >
                          {maxed ? 'حداکثر' : portLocked ? 'خشکی' : `$${cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-8 h-5 rounded-sm border border-white/25 shrink-0"
                  style={{
                    background: `linear-gradient(180deg, ${targetCountry.flagColors[0]} 33%, ${targetCountry.flagColors[1]} 33%, ${targetCountry.flagColors[1]} 66%, ${targetCountry.flagColors[2]} 66%)`,
                  }}
                />
                <div>
                  <h2 className="font-display text-3xl font-normal text-white leading-none">
                    {targetCountry.name}
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {isOtherHuman
                      ? 'فرمانده انسانی'
                      : targetCountry.id === activePlayerCountryId
                        ? 'کشور شما'
                        : `هوش مصنوعی ${PERSONALITY_LABELS[targetCountry.personality] ?? ''}`}
                    {targetCountry.overlordId && ` · تابع ${countries[targetCountry.overlordId]?.shortName}`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                <div className="py-2 bg-slate-900/70 rounded border border-slate-800/70">
                  <div className="text-[10px] text-slate-400">استان‌ها</div>
                  <div className="text-sm font-bold font-mono-num text-white">{countryProvs.length}</div>
                </div>
                <div className="py-2 bg-slate-900/70 rounded border border-slate-800/70">
                  <div className="text-[10px] text-slate-400">امتیاز پیروزی</div>
                  <div className="text-sm font-bold font-mono-num text-yellow-300">{countryVP}</div>
                </div>
                <div className="py-2 bg-slate-900/70 rounded border border-slate-800/70">
                  <div className="text-[10px] text-slate-400">درصد تسلیم</div>
                  <div className="text-sm font-bold font-mono-num text-red-300">{capPct}%</div>
                </div>
              </div>
              <div className="mt-2 py-1.5 px-2.5 rounded bg-slate-900/70 border border-lime-900/40 flex items-center justify-between text-[11px]">
                <span className="text-slate-300">
                  ذخیره غذا: <strong className="font-mono-num text-white">{targetCountry.food}</strong>
                </span>
                <span className="font-mono-num">
                  <span className="text-lime-400">+{targetCountry.incomeFood}</span>
                  <span className="text-slate-600 mx-1">/</span>
                  <span className="text-amber-300">-{targetCountry.foodConsumption}</span>
                </span>
              </div>
            </div>

            {targetCountry.id !== activePlayerCountryId && rel && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-300 flex items-center gap-1.5">
                    <Handshake className="w-3.5 h-3.5 text-slate-400" />
                    روابط دیپلماتیک
                  </span>
                  <span
                    className={`font-semibold ${
                      rel.status === 'War'
                        ? 'text-red-400'
                        : rel.status === 'Alliance'
                          ? 'text-emerald-400'
                          : rel.status === 'NAP'
                            ? 'text-sky-400'
                            : 'text-slate-300'
                    }`}
                  >
                    {DIPLOMACY_LABELS[rel.status]} ·{' '}
                    <span className="font-mono-num">
                      {rel.opinion > 0 ? `+${rel.opinion}` : rel.opinion}
                    </span>
                  </span>
                </div>

                {rel.status === 'War' && (
                  <div className="text-xs flex items-center justify-between px-2.5 py-1.5 rounded bg-red-950/40 border border-red-900/60">
                    <span className="text-red-200">امتیاز جنگ</span>
                    <span
                      className={`font-mono-num font-bold ${
                        rel.warScore >= 0 ? 'text-emerald-300' : 'text-red-300'
                      }`}
                    >
                      {rel.warScore > 0 ? `+${Math.round(rel.warScore)}` : Math.round(rel.warScore)}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  {rel.status !== 'War' ? (
                    <button
                      type="button"
                      onClick={() => onDiplomacy(targetCountry.id, 'war')}
                      className="py-2 px-2 rounded bg-red-900/50 hover:bg-red-700 border border-red-700/70 text-xs font-semibold text-red-100 transition-colors"
                    >
                      اعلام جنگ
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onDiplomacy(targetCountry.id, 'peace')}
                      className="py-2 px-2 rounded bg-emerald-900/50 hover:bg-emerald-700 border border-emerald-700/70 text-xs font-semibold text-emerald-100 transition-colors"
                    >
                      پیشنهاد صلح
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={rel.status === 'War' || rel.status === 'Alliance'}
                    onClick={() => onDiplomacy(targetCountry.id, 'alliance')}
                    className="py-2 px-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 disabled:opacity-35 transition-colors"
                  >
                    اتحاد نظامی
                  </button>

                  <button
                    type="button"
                    disabled={rel.status === 'War' || rel.status === 'NAP' || rel.status === 'Alliance'}
                    onClick={() => onDiplomacy(targetCountry.id, 'nap')}
                    className="py-2 px-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 disabled:opacity-35 transition-colors"
                  >
                    عدم تجاوز
                  </button>

                  <button
                    type="button"
                    disabled={rel.status === 'War' || targetCountry.overlordId === activePlayerCountryId}
                    onClick={() => onDiplomacy(targetCountry.id, 'vassalize')}
                    className="py-2 px-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 disabled:opacity-35 transition-colors"
                  >
                    تابعیت
                  </button>

                  <button
                    type="button"
                    disabled={activeCountry.treasury < 60}
                    onClick={() => onDiplomacy(targetCountry.id, 'aid')}
                    className="col-span-2 py-2 px-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-sky-200 disabled:opacity-35 transition-colors"
                  >
                    ارسال کمک مالی ($60 · +25 رابطه)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenSecretDraft(targetCountry.id)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/50 text-xs font-bold text-amber-200 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>تنظیم پیمان مخفی</span>
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-slate-400" />
                استان‌های تحت کنترل
              </h3>
              <div className="divide-y divide-slate-800/70 border border-slate-800 rounded bg-slate-900/40 max-h-56 overflow-y-auto tactical-scroll">
                {countryProvs.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectProvince(p.id);
                      setTab('province');
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-2 text-right text-xs hover:bg-slate-800/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-slate-100 font-semibold truncate">{p.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {p.cities[0]?.name} · {TERRAIN_META[p.terrain].label}
                      </div>
                    </div>
                    <div className="text-left shrink-0">
                      <div className="text-slate-200 font-mono-num">
                        {hasIntel ? totalUnits(p.garrison) : '؟'}
                      </div>
                      <div
                        className={`text-[10px] ${
                          p.supplyStatus === 'Encircled'
                            ? 'text-red-400'
                            : p.supplyStatus === 'Low'
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                        }`}
                      >
                        {SUPPLY_LABELS[p.supplyStatus]}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

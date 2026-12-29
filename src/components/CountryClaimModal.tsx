import React from 'react';
import {
  Anchor,
  Building2,
  CheckCircle2,
  Compass,
  DollarSign,
  Fuel,
  MapPin,
  Plane,
  Shield,
  Swords,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import {
  EMPTY_UNITS,
  REGIONS,
  UNIT_ORDER,
  UNIT_SPECS,
  totalUnits,
} from '../data/constants';
import { Country, Province, UnitBreakdown } from '../types/game';

interface CountryClaimModalProps {
  country: Country;
  provinces: Province[];
  claimedByName?: string | null;
  isOwnClaim?: boolean;
  isOnline?: boolean;
  onConfirm: (countryId: string) => void;
  onClose: () => void;
}

export const CountryClaimModal: React.FC<CountryClaimModalProps> = ({
  country,
  provinces,
  claimedByName = null,
  isOwnClaim = false,
  isOnline = false,
  onConfirm,
  onClose,
}) => {
  const ownedProvs = provinces.filter((p) => p.countryId === country.id);
  const capitalProv =
    ownedProvs.find((p) => p.id === country.capitalProvinceId) ?? ownedProvs[0];

  const totalPopK = ownedProvs.reduce((s, p) => s + p.population, 0);
  const popLabel =
    totalPopK >= 1000
      ? `${(totalPopK / 1000).toFixed(1)} میلیون`
      : `${totalPopK.toLocaleString('en-US')} هزار`;

  const totalCities = ownedProvs.reduce((s, p) => s + p.cities.length, 0);
  const portsCount = ownedProvs.filter(
    (p) => p.primaryType === 'Port' || p.buildings.port > 0
  ).length;
  const fortsCount = ownedProvs.filter(
    (p) => p.primaryType === 'Fortress' || p.fortification >= 2
  ).length;
  const airbasesCount = ownedProvs.filter(
    (p) => p.primaryType === 'Airbase' || p.buildings.airbase > 0
  ).length;

  const units: UnitBreakdown = { ...EMPTY_UNITS };
  for (const p of ownedProvs) {
    for (const u of UNIT_ORDER) {
      units[u] += p.garrison[u];
    }
  }
  const armyTotal = totalUnits(units);
  const militaryPower = Math.round(
    UNIT_ORDER.reduce(
      (s, u) => s + units[u] * (UNIT_SPECS[u].attack * 0.55 + UNIT_SPECS[u].defense * 0.45),
      0
    )
  );

  const incomeMoney = ownedProvs.reduce(
    (s, p) => s + p.economy + p.buildings.factory * 18,
    0
  );
  const incomeOil = ownedProvs.reduce(
    (s, p) => s + p.oilProduction + p.buildings.factory * 8,
    0
  );
  const netFood = country.incomeFood - country.foodConsumption;
  const regionLabel =
    REGIONS.find((r) => r.id === country.region)?.label ?? 'جهان';

  const blockedByOther = Boolean(claimedByName && !isOwnClaim);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-3 sm:p-5"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-md bg-[#091120] border border-slate-700/90 text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-[#0b1528]">
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              className="w-12 h-8 rounded-sm border border-white/30 shrink-0 shadow-inner"
              style={{
                background: `linear-gradient(180deg, ${country.flagColors[0]} 33%, ${country.flagColors[1]} 33%, ${country.flagColors[1]} 66%, ${country.flagColors[2]} 66%)`,
              }}
            />
            <div className="min-w-0">
              <h2 className="font-display text-3xl leading-none text-white truncate">
                {country.name}
              </h2>
              <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-400 flex-wrap">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-sky-400" />
                  {regionLabel}
                </span>
                <span className="text-slate-600">·</span>
                <span>پایتخت: {capitalProv?.cities[0]?.name ?? capitalProv?.name ?? '—'}</span>
                <span className="text-slate-600">·</span>
                <span
                  className={
                    blockedByOther
                      ? 'text-red-300 font-semibold'
                      : isOwnClaim
                        ? 'text-emerald-300 font-semibold'
                        : 'text-amber-300 font-semibold'
                  }
                >
                  {blockedByOther
                    ? `تصاحب‌شده توسط ${claimedByName}`
                    : isOwnClaim
                      ? 'کشور تحت فرماندهی شما'
                      : 'خالی و آماده تصاحب'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto tactical-scroll p-5 space-y-5">
          {/* Core Strategic KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span>جمعیت کل</span>
              </div>
              <div className="text-sm font-bold text-white mt-1 font-mono-num">
                {popLabel}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5 font-mono-num">
                ذخیره نیرو: {country.manpower}
              </div>
            </div>

            <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                <span>خزانه و اقتصاد</span>
              </div>
              <div className="text-sm font-bold text-white mt-1 font-mono-num">
                ${country.treasury}
              </div>
              <div className="text-[10px] text-emerald-400 mt-0.5 font-mono-num">
                +${incomeMoney} در هفته
              </div>
            </div>

            <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Fuel className="w-3.5 h-3.5 text-amber-400" />
                <span>نفت و سوخت</span>
              </div>
              <div className="text-sm font-bold text-white mt-1 font-mono-num">
                {country.oil}
              </div>
              <div className="text-[10px] text-amber-400 mt-0.5 font-mono-num">
                +{incomeOil} در هفته
              </div>
            </div>

            <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Wheat className="w-3.5 h-3.5 text-lime-400" />
                <span>غذا و کشاورزی</span>
              </div>
              <div className="text-sm font-bold text-white mt-1 font-mono-num">
                {country.food}
              </div>
              <div
                className={`text-[10px] mt-0.5 font-mono-num font-semibold ${
                  netFood >= 0 ? 'text-lime-400' : 'text-red-400'
                }`}
              >
                تراز: {netFood >= 0 ? `+${netFood}` : netFood} / هفته
              </div>
            </div>
          </div>

          {/* Food & Agriculture Strip */}
          <div className="p-3.5 rounded bg-slate-900/60 border border-lime-900/50 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-lime-300 flex items-center gap-1.5">
                <Wheat className="w-4 h-4" />
                وضعیت امنیت غذایی و تدارکات کشاورزی
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  netFood >= 0 ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                {netFood >= 0 ? 'پایدار (مازاد تولید)' : 'کسری غذا (خطر قحطی)'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="py-1.5 rounded bg-slate-950/60 border border-slate-800/80">
                <div className="text-[10px] text-slate-400">تولید هفتگی</div>
                <div className="font-bold font-mono-num text-lime-300 mt-0.5">
                  +{country.incomeFood}
                </div>
              </div>
              <div className="py-1.5 rounded bg-slate-950/60 border border-slate-800/80">
                <div className="text-[10px] text-slate-400">مصرف ارتش</div>
                <div className="font-bold font-mono-num text-amber-300 mt-0.5">
                  -{country.foodConsumption}
                </div>
              </div>
              <div className="py-1.5 rounded bg-slate-950/60 border border-slate-800/80">
                <div className="text-[10px] text-slate-400">تراز خالص</div>
                <div
                  className={`font-bold font-mono-num mt-0.5 ${
                    netFood >= 0 ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  {netFood >= 0 ? `+${netFood}` : netFood}
                </div>
              </div>
            </div>
          </div>

          {/* Military Breakdown */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-red-300 flex items-center gap-1.5">
                <Swords className="w-4 h-4" />
                توان نظامی و آرایش نیروهای مسلح
              </span>
              <span className="font-mono-num text-slate-200">
                قدرت کل: <strong className="text-amber-300">{militaryPower}</strong> · تعداد نیرو: <strong>{armyTotal}</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {UNIT_ORDER.map((u) => (
                <div
                  key={u}
                  className="flex items-center justify-between px-3 py-2 rounded bg-slate-900/75 border border-slate-800 text-xs"
                >
                  <span className="text-slate-300">{UNIT_SPECS[u].name}</span>
                  <span className="font-bold font-mono-num text-white">
                    {units[u]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Territory & Infrastructure Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
            <div className="p-2.5 rounded bg-slate-900/65 border border-slate-800">
              <Building2 className="w-3.5 h-3.5 text-sky-400 mx-auto" />
              <div className="font-bold font-mono-num text-white mt-1">
                {ownedProvs.length}
              </div>
              <div className="text-[10px] text-slate-400">استان</div>
            </div>
            <div className="p-2.5 rounded bg-slate-900/65 border border-slate-800">
              <Compass className="w-3.5 h-3.5 text-emerald-400 mx-auto" />
              <div className="font-bold font-mono-num text-white mt-1">
                {totalCities}
              </div>
              <div className="text-[10px] text-slate-400">شهر ثبت‌شده</div>
            </div>
            <div className="p-2.5 rounded bg-slate-900/65 border border-slate-800">
              <Anchor className="w-3.5 h-3.5 text-cyan-400 mx-auto" />
              <div className="font-bold font-mono-num text-white mt-1">
                {portsCount}
              </div>
              <div className="text-[10px] text-slate-400">بندر</div>
            </div>
            <div className="p-2.5 rounded bg-slate-900/65 border border-slate-800">
              <Shield className="w-3.5 h-3.5 text-amber-400 mx-auto" />
              <div className="font-bold font-mono-num text-white mt-1">
                {fortsCount}
              </div>
              <div className="text-[10px] text-slate-400">دژ دفاعی</div>
            </div>
            <div className="p-2.5 rounded bg-slate-900/65 border border-slate-800 col-span-2 sm:col-span-1">
              <Plane className="w-3.5 h-3.5 text-purple-400 mx-auto" />
              <div className="font-bold font-mono-num text-white mt-1">
                {airbasesCount}
              </div>
              <div className="text-[10px] text-slate-400">پایگاه هوایی</div>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            {isOnline
              ? 'در بازی آنلاین، پس از پذیرش، این کشور به نام شما روی سرور ثبت می‌شود و سایر کشورها تا زمان ورود بازیکنان جدید خالی می‌مانند.'
              : 'در بازی آفلاین، پس از پذیرش فرماندهی این کشور، سایر کشورهای جهان بلافاصله توسط هوش مصنوعی فعال می‌شوند و نبرد آغاز می‌گردد.'}
          </p>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-slate-800 bg-[#0b1528]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            بازگشت به نقشه
          </button>
          <button
            type="button"
            disabled={blockedByOther}
            onClick={() => onConfirm(country.id)}
            className="flex items-center gap-2 px-5 py-2 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {blockedByOther
                ? 'قبلاً تصاحب شده است'
                : isOwnClaim
                  ? 'ورود به فرماندهی'
                  : 'پذیرش و فرماندهی این کشور'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

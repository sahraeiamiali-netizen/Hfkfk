import React, { useState } from 'react';
import {
  X,
  Swords,
  Lock,
  EyeOff,
  Check,
  ShieldAlert,
  Crown,
  Handshake,
  Trophy,
  Skull,
} from 'lucide-react';
import {
  BattleForecast,
  Country,
  HotseatPlayer,
  Province,
  SecretTreaty,
  SecretTreatyKind,
  SurrenderOffer,
} from '../types/game';
import { PERSONALITY_LABELS, totalUnits } from '../data/constants';

export const BattleForecastModal: React.FC<{
  forecast: BattleForecast;
  countries: Record<string, Country>;
  provinces: Record<string, Province>;
  onToggleSource: (sourceId: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ forecast, countries, provinces, onToggleSource, onConfirm, onCancel }) => {
  const target = provinces[forecast.targetProvinceId];
  const att = countries[forecast.attackerCountryId];
  const def = countries[forecast.defenderCountryId];
  if (!target || !att || !def) return null;

  const eligibleFlankSources =
    forecast.mode === 'ground'
      ? target.landNeighbors
          .map((id) => provinces[id])
          .filter((p): p is Province => Boolean(p && p.countryId === att.id && totalUnits(p.garrison) >= 3))
      : forecast.sourceProvinceIds.map((id) => provinces[id]).filter(Boolean);

  const attLosses = totalUnits(forecast.attackerLosses);
  const defLosses = totalUnits(forecast.defenderLosses);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 text-right">
      <div className="w-full max-w-md rounded bg-[#0a1222] border border-slate-700/90 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-red-400" />
            <h3 className="font-display text-xl font-normal text-white">
              برآورد نبرد · {target.name}
            </h3>
          </div>
          <button type="button" onClick={onCancel} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-bold text-white">{att.shortName}</span>
              <span
                className={`font-bold ${
                  forecast.winProbability >= 60
                    ? 'text-emerald-400'
                    : forecast.winProbability >= 42
                      ? 'text-amber-400'
                      : 'text-red-400'
                }`}
              >
                احتمال پیروزی: <span className="font-mono-num">{forecast.winProbability}%</span>
              </span>
              <span className="font-semibold text-slate-300">{def.shortName}</span>
            </div>
            <div className="h-2.5 w-full bg-red-950 rounded-sm overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all duration-200"
                style={{ width: `${forecast.winProbability}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-1.5 text-xs text-slate-400">
              <span>قدرت حمله: <strong className="font-mono-num text-white">{forecast.attackPower}</strong></span>
              <span>قدرت دفاع: <strong className="font-mono-num text-white">{forecast.defensePower}</strong></span>
            </div>
          </div>

          {forecast.mode === 'ground' && eligibleFlankSources.length > 1 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400">
                محورهای حمله (حمله چندمحوره +۱۸٪ پاداش جناحی)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {eligibleFlankSources.map((src) => {
                  const active = forecast.sourceProvinceIds.includes(src.id);
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => onToggleSource(src.id)}
                      className={`px-2.5 py-1 rounded-sm text-xs border transition-colors ${
                        active
                          ? 'bg-sky-600/30 border-sky-400 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {src.name} (<span className="font-mono-num">{totalUnits(src.garrison)}</span>)
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-800/70 border border-slate-800 rounded bg-slate-900/50 text-xs">
            {forecast.factors.map((f, i) => (
              <div key={i} className="flex items-center justify-between px-3 py-1.5">
                <span className="text-slate-300">{f.label}</span>
                <span
                  className={`font-semibold ${
                    f.tone === 'pos' ? 'text-emerald-400' : f.tone === 'neg' ? 'text-red-400' : 'text-slate-300'
                  }`}
                >
                  {f.value}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between px-3 py-1.5">
              <span className="text-slate-400">تلفات احتمالی</span>
              <span className="font-mono-num">
                <span className="text-amber-300">-{attLosses}</span>
                <span className="text-slate-600 mx-1.5">/</span>
                <span className="text-emerald-300">-{defLosses}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="flex-1 py-2.5 rounded bg-red-600 hover:bg-red-500 text-xs font-bold text-white transition-colors"
            >
              اجرای حمله
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SurrenderModal: React.FC<{
  offer: SurrenderOffer;
  countries: Record<string, Country>;
  onResolve: (choice: 'annex' | 'puppet' | 'peace') => void;
}> = ({ offer, countries, onResolve }) => {
  const loser = countries[offer.loserId];
  const winner = countries[offer.winnerId];
  if (!loser || !winner) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 text-right">
      <div className="w-full max-w-md rounded bg-[#0a1222] border border-amber-500/60 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center gap-3">
          <Crown className="w-7 h-7 text-amber-400 shrink-0" />
          <div>
            <h2 className="font-display text-3xl font-normal text-white leading-none">
              تسلیم {loser.name}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              امتیاز جنگ: <span className="font-mono-num">{offer.warScore}%</span> ·{' '}
              <span className="font-mono-num">{offer.occupiedProvinceIds.length}</span> استان فتح‌شده
            </p>
          </div>
        </div>

        <div className="p-5 space-y-2.5">
          <p className="text-xs text-slate-300 mb-3">
            شرایط پایان جنگ با {loser.name} را تعیین کنید:
          </p>

          <button
            type="button"
            onClick={() => onResolve('annex')}
            className="w-full text-right p-3 rounded bg-slate-900 hover:bg-red-950/60 border border-slate-700 hover:border-red-500/70 transition-colors"
          >
            <div className="text-sm font-bold text-white">الحاق کامل</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              تصرف فوری همه {offer.remainingProvinceIds.length} استان باقی‌مانده. افزایش تنش جهانی.
            </div>
          </button>

          <button
            type="button"
            onClick={() => onResolve('puppet')}
            className="w-full text-right p-3 rounded bg-slate-900 hover:bg-sky-950/60 border border-slate-700 hover:border-sky-500/70 transition-colors"
          >
            <div className="text-sm font-bold text-white">ایجاد دولت دست‌نشانده</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              حفظ {loser.shortName} به عنوان متحد تابع با ارسال مالیات و نیروی انسانی در هر نوبت.
            </div>
          </button>

          <button
            type="button"
            onClick={() => onResolve('peace')}
            className="w-full text-right p-3 rounded bg-slate-900 hover:bg-emerald-950/60 border border-slate-700 hover:border-emerald-500/70 transition-colors"
          >
            <div className="text-sm font-bold text-white">صلح و غرامت جنگی</div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              حفظ مناطق اشغالی فعلی و دریافت ۲۲۰ دلار غرامت جنگی. کاهش تنش جهانی.
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

export const SecretTreatiesModal: React.FC<{
  activePlayerCountryId: string;
  humanCountryIds: string[];
  countries: Record<string, Country>;
  treaties: SecretTreaty[];
  initialTargetId: string | null;
  onClose: () => void;
  onPropose: (draft: {
    kind: SecretTreatyKind;
    recipientId: string;
    targetCountryId?: string;
    moneyPerTurn?: number;
    oilPerTurn?: number;
    terms: string;
  }) => void;
  onRespond: (treatyId: string, accept: boolean) => void;
  onExpose: (treatyId: string) => void;
  onBreak: (treatyId: string) => void;
}> = ({
  activePlayerCountryId,
  humanCountryIds,
  countries,
  treaties,
  initialTargetId,
  onClose,
  onPropose,
  onRespond,
  onExpose,
  onBreak,
}) => {
  const candidates = Object.values(countries)
    .filter((c) => c.id !== activePlayerCountryId && !c.capitulated)
    .sort((a, b) => Number(b.isMajor) - Number(a.isMajor) || a.name.localeCompare(b.name, 'fa'));
  const humanTargets = candidates.filter((c) => humanCountryIds.includes(c.id));
  const defaultRecipient =
    initialTargetId && initialTargetId !== activePlayerCountryId
      ? initialTargetId
      : humanTargets[0]?.id ?? candidates[0]?.id ?? '';

  const [view, setView] = useState<'vault' | 'draft'>(initialTargetId ? 'draft' : 'vault');
  const [recipientId, setRecipientId] = useState(defaultRecipient);
  const [kind, setKind] = useState<SecretTreatyKind>('secret_nap');
  const [targetCountryId, setTargetCountryId] = useState(
    candidates.find((c) => c.id !== defaultRecipient)?.id ?? ''
  );
  const [moneyPerTurn, setMoneyPerTurn] = useState(25);
  const [oilPerTurn, setOilPerTurn] = useState(10);
  const [terms, setTerms] = useState('');

  const visibleTreaties = treaties.filter(
    (t) => t.status === 'exposed' || t.visibleTo.includes(activePlayerCountryId)
  );
  const pendingIncoming = visibleTreaties.filter(
    (t) => t.status === 'pending' && t.recipientId === activePlayerCountryId
  );
  const otherVisible = visibleTreaties.filter(
    (t) => !(t.status === 'pending' && t.recipientId === activePlayerCountryId)
  );

  const kindLabel: Record<SecretTreatyKind, string> = {
    secret_nap: 'پیمان مخفی عدم تجاوز',
    secret_alliance: 'اتحاد دفاعی مخفی',
    war_partition: 'توافق مخفی تقسیم کشور هدف',
    intel_share: 'اشتراک مخفی اطلاعات نظامی',
    secret_subsidy: 'کمک اقتصادی مخفی',
  };

  const statusLabel: Record<SecretTreaty['status'], string> = {
    pending: 'در انتظار امضا',
    active: 'فعال و محرمانه',
    rejected: 'ردشده',
    broken: 'نقض‌شده',
    exposed: 'افشاشده',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 text-right">
      <div className="w-full max-w-lg rounded bg-[#0a1222] border border-amber-500/45 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400" />
            <h3 className="font-display text-2xl font-normal text-white">
              صندوق پیمان‌های مخفی · {countries[activePlayerCountryId]?.shortName}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-2 border-b border-slate-800 bg-slate-900/50">
          <button
            type="button"
            onClick={() => setView('vault')}
            className={`px-3 py-1.5 rounded-sm text-xs font-bold transition-colors ${
              view === 'vault' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            اسناد محرمانه ({visibleTreaties.length})
          </button>
          <button
            type="button"
            onClick={() => setView('draft')}
            className={`px-3 py-1.5 rounded-sm text-xs font-bold transition-colors ${
              view === 'draft' ? 'bg-amber-600/85 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            تنظیم پیمان جدید
          </button>
        </div>

        <div className="flex-1 overflow-y-auto tactical-scroll p-4 space-y-4">
          {view === 'vault' ? (
            <>
              {pendingIncoming.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-amber-300">در انتظار امضای محرمانه شما</h4>
                  {pendingIncoming.map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded bg-amber-950/30 border border-amber-500/50 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-white">{kindLabel[t.kind]}</span>
                        <span className="text-amber-300">
                          از طرف {countries[t.proposerId]?.shortName}
                        </span>
                      </div>
                      {t.targetCountryId && (
                        <div className="text-[11px] text-slate-300">
                          کشور هدف: {countries[t.targetCountryId]?.name}
                        </div>
                      )}
                      {t.kind === 'secret_subsidy' && (
                        <div className="text-[11px] text-emerald-300 font-mono-num">
                          ${t.moneyPerTurn}/نوبت · {t.oilPerTurn} نفت/نوبت
                        </div>
                      )}
                      {t.terms && <p className="text-[11px] text-slate-300 italic">«{t.terms}»</p>}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onRespond(t.id, true)}
                          className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
                        >
                          <Check className="w-3.5 h-3.5" /> امضای محرمانه
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespond(t.id, false)}
                          className="flex-1 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
                        >
                          رد کردن
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {otherVisible.length === 0 && pendingIncoming.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  هنوز هیچ سند محرمانه‌ای ثبت نشده است. با یک کشور یا بازیکن دیگر پیمان سری امضا کنید.
                </div>
              ) : (
                <div className="space-y-2">
                  {otherVisible.map((t) => {
                    const isParty =
                      t.proposerId === activePlayerCountryId ||
                      t.recipientId === activePlayerCountryId;
                    return (
                      <div
                        key={t.id}
                        className={`p-3 rounded border space-y-1.5 ${
                          t.status === 'exposed'
                            ? 'bg-red-950/25 border-red-700/50'
                            : 'bg-slate-900/70 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white">{kindLabel[t.kind]}</span>
                          <span
                            className={`text-[11px] font-semibold ${
                              t.status === 'active'
                                ? 'text-emerald-400'
                                : t.status === 'pending'
                                  ? 'text-amber-400'
                                  : t.status === 'exposed'
                                    ? 'text-red-400'
                                    : 'text-slate-400'
                            }`}
                          >
                            {statusLabel[t.status]}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          <Handshake className="w-3 h-3" />
                          <span>
                            {countries[t.proposerId]?.shortName} ↔ {countries[t.recipientId]?.shortName}
                          </span>
                          {t.targetCountryId && (
                            <>
                              <span>·</span>
                              <span className="text-slate-300">
                                هدف: {countries[t.targetCountryId]?.shortName}
                              </span>
                            </>
                          )}
                        </div>
                        {t.terms && (
                          <p className="text-[11px] text-slate-300 italic">«{t.terms}»</p>
                        )}
                        {t.status === 'active' && isParty && (
                          <div className="flex items-center gap-2 pt-1.5">
                            <button
                              type="button"
                              onClick={() => onExpose(t.id)}
                              className="px-2.5 py-1 rounded bg-amber-900/40 hover:bg-amber-800/60 border border-amber-700/60 text-[11px] text-amber-200 transition-colors"
                            >
                              افشای عمومی
                            </button>
                            <button
                              type="button"
                              onClick={() => onBreak(t.id)}
                              className="px-2.5 py-1 rounded bg-red-900/40 hover:bg-red-800/60 border border-red-700/60 text-[11px] text-red-200 transition-colors"
                            >
                              نقض پیمان
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <form
              className="space-y-3 text-xs"
              onSubmit={(e) => {
                e.preventDefault();
                if (!recipientId) return;
                onPropose({
                  kind,
                  recipientId,
                  targetCountryId: kind === 'war_partition' ? targetCountryId : undefined,
                  moneyPerTurn: kind === 'secret_subsidy' ? moneyPerTurn : undefined,
                  oilPerTurn: kind === 'secret_subsidy' ? oilPerTurn : undefined,
                  terms: terms.trim(),
                });
                setTerms('');
                setView('vault');
              }}
            >
              <div className="p-2.5 rounded bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
                این سند مهروموم می‌شود. فقط شما و کشور گیرنده قادر به مشاهده آن هستید مگر اینکه افشا یا نقض شود.
              </div>

              <label className="block space-y-1">
                <span className="text-slate-300 font-semibold">کشور گیرنده</span>
                <select
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                >
                  {humanTargets.length > 0 && (
                    <optgroup label="بازیکنان انسانی (نوبتی)">
                      {humanTargets.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} (بازیکن)
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="کشورهای هوش مصنوعی">
                    {candidates
                      .filter((c) => !humanCountryIds.includes(c.id))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({PERSONALITY_LABELS[c.personality] ?? ''})
                        </option>
                      ))}
                  </optgroup>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-slate-300 font-semibold">نوع پیمان مخفی</span>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as SecretTreatyKind)}
                  className="w-full px-2.5 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                >
                  <option value="secret_nap">پیمان مخفی عدم تجاوز</option>
                  <option value="secret_alliance">اتحاد دفاعی مخفی (+۱۴٪ دفاع)</option>
                  <option value="war_partition">تقسیم مخفی کشور هدف (+۱۲٪ حمله)</option>
                  <option value="intel_share">اشتراک اطلاعات (نمایش نیروهای مقابل)</option>
                  <option value="secret_subsidy">کمک اقتصادی مخفی (پول و نفت دوره‌ای)</option>
                </select>
              </label>

              {kind === 'war_partition' && (
                <label className="block space-y-1">
                  <span className="text-slate-300 font-semibold">کشور هدف</span>
                  <select
                    value={targetCountryId}
                    onChange={(e) => setTargetCountryId(e.target.value)}
                    className="w-full px-2.5 py-2 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    {candidates
                      .filter((c) => c.id !== recipientId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}

              {kind === 'secret_subsidy' && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-slate-300 font-semibold">دلار در نوبت</span>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={moneyPerTurn}
                      onChange={(e) => setMoneyPerTurn(Math.max(0, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white font-mono-num"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-slate-300 font-semibold">نفت در نوبت</span>
                    <input
                      type="number"
                      min={0}
                      max={150}
                      value={oilPerTurn}
                      onChange={(e) => setOilPerTurn(Math.max(0, Number(e.target.value)))}
                      className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white font-mono-num"
                    />
                  </label>
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-slate-300 font-semibold">یادداشت محرمانه (اختیاری)</span>
                <textarea
                  rows={2}
                  maxLength={180}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  placeholder="مثلاً: پس از آغاز عملیات، استان‌های غربی سهم شما خواهد بود."
                  className="w-full px-2.5 py-2 rounded bg-slate-900 border border-slate-700 text-white resize-none"
                />
              </label>

              <button
                type="submit"
                className="w-full py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold transition-colors"
              >
                ارسال پیام محرمانه
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const HotseatHandoffModal: React.FC<{
  nextPlayer: HotseatPlayer;
  nextCountry: Country;
  pendingSecretsForNext: number;
  dateStr: string;
  onAssumeCommand: () => void;
}> = ({ nextPlayer, nextCountry, pendingSecretsForNext, dateStr, onAssumeCommand }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/98 p-6">
      <div className="w-full max-w-md text-center space-y-5">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-slate-900 border border-slate-700">
          <EyeOff className="w-7 h-7 text-amber-400" />
        </div>
        <div>
          <p className="text-xs text-slate-400">{dateStr}</p>
          <h2 className="font-display text-5xl font-normal text-white mt-1.5">
            نوبت {nextPlayer.name}
          </h2>
          <div className="flex items-center justify-center gap-2.5 mt-3 text-slate-200">
            <span
              className="w-7 h-4 rounded-sm border border-white/25"
              style={{
                background: `linear-gradient(180deg, ${nextCountry.flagColors[0]} 33%, ${nextCountry.flagColors[1]} 33%, ${nextCountry.flagColors[1]} 66%, ${nextCountry.flagColors[2]} 66%)`,
              }}
            />
            <span className="font-display text-2xl font-normal">
              {nextCountry.name}
            </span>
          </div>
        </div>

        {pendingSecretsForNext > 0 && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-amber-950/50 border border-amber-500/50 text-xs text-amber-200">
            <ShieldAlert className="w-4 h-4" />
            <span>
              <strong className="font-mono-num">{pendingSecretsForNext}</strong> پیام محرمانه در انتظار شماست
            </span>
          </div>
        )}

        <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
          سایر بازیکنان برای حفظ محرمانگی نیروها و پیمان‌های سری نگاه نکنند.
        </p>

        <button
          type="button"
          onClick={onAssumeCommand}
          className="px-9 py-3 rounded bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold transition-colors"
        >
          شروع فرماندهی
        </button>
      </div>
    </div>
  );
};

export const EndGameModal: React.FC<{
  victory: boolean;
  countryName: string;
  turn: number;
  conquestPct: number;
  onRestart: () => void;
}> = ({ victory, countryName, turn, conquestPct, onRestart }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
    <div className="w-full max-w-sm rounded bg-[#0a1222] border border-slate-700 p-6 text-center space-y-4">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-slate-900 border border-slate-700">
        {victory ? (
          <Trophy className="w-7 h-7 text-amber-400" />
        ) : (
          <Skull className="w-7 h-7 text-red-400" />
        )}
      </div>
      <div>
        <h2 className="font-display text-4xl font-normal text-white">
          {victory ? 'پیروزی جهانی' : 'سقوط کشور'}
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          {countryName} · نوبت <span className="font-mono-num">{turn}</span> ·{' '}
          <span className="font-mono-num">{conquestPct.toFixed(1)}%</span> کنترل جهان
        </p>
      </div>
      <button
        type="button"
        onClick={onRestart}
        className="w-full py-2.5 rounded bg-sky-600 hover:bg-sky-500 text-sm font-bold text-white transition-colors"
      >
        شروع مجدد
      </button>
    </div>
  </div>
);

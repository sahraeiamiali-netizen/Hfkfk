import React from 'react';
import { Play, Plus, Trash2, Users, User, FolderOpen, Wifi, ShoppingBag, BookOpen, Gem, Crown, ShieldCheck } from 'lucide-react';
import {
  Country,
  Difficulty,
  GameMode,
  HotseatPlayer,
  ScenarioId,
} from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';
import { type UserProfile } from '../lib/onlineService';

interface TitleScreenProps {
  countries: Country[];
  gameMode: GameMode;
  onSetGameMode: (m: GameMode) => void;
  scenario: ScenarioId;
  onSetScenario: (s: ScenarioId) => void;
  difficulty: Difficulty;
  onSetDifficulty: (d: Difficulty) => void;
  selectedCountryId: string;
  onSetSelectedCountryId: (id: string) => void;
  hotseatPlayers: HotseatPlayer[];
  onUpdateHotseatPlayer: (index: number, patch: Partial<HotseatPlayer>) => void;
  onAddHotseatPlayer: () => void;
  onRemoveHotseatPlayer: (index: number) => void;
  hasSavedGame: boolean;
  userProfile: UserProfile | null;
  onStart: () => void;
  onLoadSave: () => void;
  onOpenOnline: () => void;
  onOpenStore: () => void;
  onOpenTutorial: () => void;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
}

const SCENARIOS: { id: ScenarioId; name: string; desc: string }[] = [
  { id: 'modern', name: 'جهان معاصر', desc: 'ائتلاف‌های منطقه‌ای و جبهه فعال شرق اروپا' },
  { id: 'coldfront', name: 'جبهه سرد', desc: 'تنش و درگیری گسترده بین بلوک‌های قدرت' },
  { id: 'fragmented', name: 'جهان چندپاره', desc: 'هر کشور مستقل و آماده فتح آزادانه' },
];

const DIFF_LABELS: Record<Difficulty, string> = {
  Easy: 'آسان',
  Normal: 'عادی',
  Hard: 'سخت',
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  countries,
  gameMode,
  onSetGameMode,
  scenario,
  onSetScenario,
  difficulty,
  onSetDifficulty,
  selectedCountryId,
  onSetSelectedCountryId,
  hotseatPlayers,
  onUpdateHotseatPlayer,
  onAddHotseatPlayer,
  onRemoveHotseatPlayer,
  hasSavedGame,
  userProfile,
  onStart,
  onLoadSave,
  onOpenOnline,
  onOpenStore,
  onOpenTutorial,
  isAdmin = false,
  onOpenAdmin,
}) => {
  const majorCountries = countries.filter((c) => c.isMajor);
  const minorCountries = countries.filter((c) => !c.isMajor);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col lg:flex-row items-center lg:items-stretch justify-between p-6 lg:p-10 bg-gradient-to-l from-[#050a14]/94 via-[#050a14]/60 to-transparent text-right">
      <div className="pointer-events-auto w-full max-w-md flex flex-col justify-between gap-5 my-auto lg:my-0 lg:py-3">
        {/* Bespoke Persian Display Lockup */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-3.5">
            <svg
              width="48"
              height="48"
              viewBox="0 0 42 42"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="shrink-0"
              aria-hidden="true"
            >
              <polygon
                points="21,2 38,11.5 38,30.5 21,40 4,30.5 4,11.5"
                fill="#0b1526"
                stroke="#38bdf8"
                strokeWidth="1.8"
              />
              <circle cx="21" cy="21" r="9.5" stroke="#94a3b8" strokeWidth="1.2" />
              <path
                d="M21 7V35M7 21H35M14 14L28 28"
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx="21" cy="21" r="2.8" fill="#facc15" />
            </svg>
            <div>
              <h1 className="font-display text-6xl font-normal tracking-normal text-white leading-none">
                اطلس نبرد
              </h1>
            </div>
          </div>
          <p className="text-sm text-slate-300 max-w-sm leading-relaxed">
            استراتژی واقعی با مرزهای دقیق جهانی، فتح استان‌به‌استان، خطوط تدارکات و محاصره، نبردهای ترکیبی و پیمان‌های مخفی.
          </p>
        </div>

        {/* Setup Card */}
        <div className="rounded bg-[#08101e]/92 border border-slate-800/90 p-4 space-y-4 shadow-2xl">
          <div className="grid grid-cols-2 gap-1 p-1 rounded bg-slate-900/90 border border-slate-800">
            <button
              type="button"
              onClick={() => onSetGameMode('single')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-sm text-xs font-bold transition-colors ${
                gameMode === 'single'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              تک‌نفره
            </button>
            <button
              type="button"
              onClick={() => onSetGameMode('hotseat')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-sm text-xs font-bold transition-colors ${
                gameMode === 'hotseat'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              چندنفره نوبتی (۲ تا ۴)
            </button>
          </div>

          {gameMode === 'single' ? (
            <label className="block space-y-1 text-xs">
              <span className="text-slate-300 font-semibold">انتخاب کشور</span>
              <select
                value={selectedCountryId}
                onChange={(e) => onSetSelectedCountryId(e.target.value)}
                className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-white text-sm font-medium"
              >
                <optgroup label="قدرت‌های اصلی (چنداستانه)">
                  {majorCountries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="سایر کشورهای جهان">
                  {minorCountries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">فرماندهان نوبتی</span>
                {hotseatPlayers.length < 4 && (
                  <button
                    type="button"
                    onClick={onAddHotseatPlayer}
                    className="flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> افزودن بازیکن
                  </button>
                )}
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto tactical-scroll">
                {hotseatPlayers.map((p, idx) => (
                  <div key={p.id} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={p.name}
                      maxLength={18}
                      onChange={(e) => onUpdateHotseatPlayer(idx, { name: e.target.value })}
                      className="w-28 px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                      aria-label={`نام بازیکن ${idx + 1}`}
                    />
                    <select
                      value={p.countryId}
                      onChange={(e) => onUpdateHotseatPlayer(idx, { countryId: e.target.value })}
                      className="flex-1 min-w-0 px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                      aria-label={`کشور بازیکن ${idx + 1}`}
                    >
                      {majorCountries.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.shortName}
                        </option>
                      ))}
                      {minorCountries.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.shortName}
                        </option>
                      ))}
                    </select>
                    {hotseatPlayers.length > 2 && (
                      <button
                        type="button"
                        onClick={() => onRemoveHotseatPlayer(idx)}
                        aria-label="حذف بازیکن"
                        className="p-1.5 text-slate-400 hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <span className="text-xs text-slate-300 font-semibold">سناریو</span>
              <div className="grid grid-cols-3 gap-1">
                {SCENARIOS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    title={s.desc}
                    onClick={() => onSetScenario(s.id)}
                    className={`px-2 py-1.5 rounded-sm text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                      scenario === s.id
                        ? 'bg-slate-700 border-slate-500 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-slate-300 font-semibold">درجه سختی هوش مصنوعی</span>
              <div className="grid grid-cols-3 gap-1">
                {(['Easy', 'Normal', 'Hard'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onSetDifficulty(d)}
                    className={`px-2 py-1.5 rounded-sm text-[11px] font-semibold border transition-colors ${
                      difficulty === d
                        ? 'bg-slate-700 border-slate-500 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {DIFF_LABELS[d]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onStart}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold transition-colors"
            >
              <Play className="w-4 h-4 fill-current rotate-180" />
              شروع کارزار
            </button>
            {hasSavedGame && (
              <button
                type="button"
                onClick={onLoadSave}
                title="ادامه بازی ذخیره‌شده"
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-colors"
              >
                <FolderOpen className="w-4 h-4" />
                ادامه
              </button>
            )}
          </div>

          {/* Online Servers, Store, Tutorial & Android PWA Strip */}
          <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-800/90">
            <button
              type="button"
              onClick={onOpenOnline}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/45 text-emerald-200 text-xs font-bold transition-colors"
            >
              <Wifi className="w-3.5 h-3.5" />
              سرورهای آنلاین
            </button>
            <button
              type="button"
              onClick={onOpenStore}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded bg-amber-950/50 hover:bg-amber-900/60 border border-amber-500/45 text-amber-200 text-xs font-bold transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>فروشگاه</span>
              {userProfile && (
                <span className="flex items-center gap-0.5 text-[11px] font-mono-num text-sky-300">
                  <Gem className="w-3 h-3" /> {userProfile.gems}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenTutorial}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sky-200 text-xs font-bold transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              آموزش کامل بازی
            </button>
            <PWAInstallButton />
          </div>

          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/60 text-amber-200 text-xs font-bold transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              پنل مدیریت کل بازی و ثبت سکه/الماس
            </button>
          )}

          {userProfile && (
            <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1">
              <span className="flex items-center gap-1 font-semibold">
                {userProfile.isVip && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                فرمانده: {userProfile.displayName}
              </span>
              <span className="text-emerald-400">متصل به سرور</span>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-400">
          بکشید برای جابه‌جایی · اسکرول برای بزرگ‌نمایی · کلیک روی استان برای فرمان · Enter برای شروع
        </p>
      </div>
    </div>
  );
};

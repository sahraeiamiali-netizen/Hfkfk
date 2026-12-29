import React from 'react';
import {
  Pause,
  Play,
  FastForward,
  StepForward,
  Volume2,
  VolumeX,
  Save,
  FolderOpen,
  Lock,
  Home,
  DollarSign,
  Users,
  Fuel,
  Globe2,
  AlertTriangle,
  Wifi,
  ShoppingBag,
  BookOpen,
  Gem,
  Wheat,
  ShieldCheck,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import {
  Country,
  GameMode,
  GameSpeed,
  HotseatPlayer,
  MapMode,
} from '../types/game';
import { formatGameDate } from '../data/constants';

interface TopHudProps {
  year: number;
  month: number;
  week: number;
  turn: number;
  speed: GameSpeed;
  gameMode: GameMode;
  activePlayer: HotseatPlayer | null;
  activeCountry: Country;
  conquestPct: number;
  worldTension: number;
  mapMode: MapMode;
  soundEnabled: boolean;
  pendingSecretCount: number;
  userGems?: number | null;
  isOnlineMatch?: boolean;
  onSetSpeed: (s: GameSpeed) => void;
  onNextTurn: () => void;
  onSetMapMode: (m: MapMode) => void;
  onToggleSound: () => void;
  onSave: () => void;
  onLoad: () => void;
  onOpenSecrets: () => void;
  onOpenOnline: () => void;
  onOpenStore: () => void;
  onOpenTutorial: () => void;
  onSelectOwnCountry: () => void;
  onReturnTitle: () => void;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
}

const MAP_MODES: { id: MapMode; label: string }[] = [
  { id: 'political', label: 'سیاسی' },
  { id: 'supply', label: 'تدارکات' },
  { id: 'fortifications', label: 'استحکامات' },
  { id: 'economy', label: 'اقتصاد' },
  { id: 'terrain', label: 'اقلیم' },
];

export const TopHud: React.FC<TopHudProps> = ({
  year,
  month,
  week,
  speed,
  gameMode,
  activePlayer,
  activeCountry,
  conquestPct,
  worldTension,
  mapMode,
  soundEnabled,
  pendingSecretCount,
  userGems = null,
  isOnlineMatch = false,
  onSetSpeed,
  onNextTurn,
  onSetMapMode,
  onToggleSound,
  onSave,
  onLoad,
  onOpenSecrets,
  onOpenOnline,
  onOpenStore,
  onOpenTutorial,
  onSelectOwnCountry,
  onReturnTitle,
  isAdmin = false,
  onOpenAdmin,
}) => {
  return (
    <header className="pointer-events-auto relative z-20 flex items-center justify-between gap-3 px-3 h-12 bg-[#080f1d]/95 border-b border-slate-800/90 text-slate-200 overflow-x-auto no-scrollbar">
      {/* Zone 1: Active Nation & Turn Date */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onSelectOwnCountry}
          className="flex items-center gap-2 pl-3 border-l border-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
          title="مشاهده وضعیت کشور"
        >
          <span
            className="flex items-center justify-center w-6 h-4 rounded-sm overflow-hidden border border-white/25 shrink-0"
            style={{
              background: `linear-gradient(180deg, ${activeCountry.flagColors[0]} 33%, ${activeCountry.flagColors[1]} 33%, ${activeCountry.flagColors[1]} 66%, ${activeCountry.flagColors[2]} 66%)`,
            }}
          />
          <span className="font-display text-lg font-normal text-white leading-none pt-0.5">
            {activeCountry.shortName}
          </span>
          {gameMode === 'hotseat' && activePlayer && (
            <span className="text-[11px] text-amber-300 font-semibold">
              · {activePlayer.name}
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap shrink-0">
          <span>{formatGameDate(year, month, week)}</span>
        </div>
      </div>

      {/* Zone 2: Live Resource Metrics */}
      <div className="flex items-center gap-4 text-xs shrink-0">
        <div className="flex items-center gap-1.5 whitespace-nowrap" title="خزانه">
          <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-white font-bold font-mono-num">{activeCountry.treasury}</span>
          <span className="text-emerald-400/85 text-[11px] font-mono-num">+{activeCountry.incomeTreasury}</span>
        </div>

        <div className="flex items-center gap-1.5 whitespace-nowrap" title="نیروی انسانی">
          <Users className="w-3.5 h-3.5 text-sky-400" />
          <span className="text-white font-bold font-mono-num">{activeCountry.manpower}</span>
          <span className="text-sky-400/85 text-[11px] font-mono-num">+{activeCountry.incomeManpower}</span>
        </div>

        <div className="flex items-center gap-1.5 whitespace-nowrap" title="نفت و سوخت">
          <Fuel className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-white font-bold font-mono-num">{activeCountry.oil}</span>
          <span className="text-amber-400/85 text-[11px] font-mono-num">+{activeCountry.incomeOil}</span>
        </div>

        <div className="flex items-center gap-1.5 whitespace-nowrap" title="غذا و کشاورزی (تولید - مصرف ارتش)">
          <Wheat className="w-3.5 h-3.5 text-lime-400" />
          <span className="text-white font-bold font-mono-num">{activeCountry.food}</span>
          {(() => {
            const netFood = activeCountry.incomeFood - activeCountry.foodConsumption;
            return (
              <span
                className={`text-[11px] font-mono-num ${
                  netFood >= 0 ? 'text-lime-400/90' : 'text-red-400 font-bold'
                }`}
              >
                {netFood >= 0 ? `+${netFood}` : netFood}
              </span>
            );
          })()}
        </div>

        <div className="hidden xl:flex items-center gap-1.5 whitespace-nowrap pr-3 border-r border-slate-800" title="درصد فتح جهان">
          <Globe2 className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-100 font-mono-num">{conquestPct.toFixed(1)}%</span>
        </div>

        <div className="hidden lg:flex items-center gap-2 whitespace-nowrap pr-3 border-r border-slate-800" title="تنش جهانی">
          <AlertTriangle
            className={`w-3.5 h-3.5 ${
              worldTension >= 70 ? 'text-red-400' : worldTension >= 40 ? 'text-amber-400' : 'text-slate-400'
            }`}
          />
          <div className="w-16 h-1.5 bg-slate-800 rounded-sm overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                worldTension >= 70 ? 'bg-red-500' : worldTension >= 40 ? 'bg-amber-500' : 'bg-sky-500'
              }`}
              style={{ width: `${Math.min(100, worldTension)}%` }}
            />
          </div>
          <span className="text-[11px] text-slate-300 font-mono-num">{worldTension}%</span>
        </div>
      </div>

      {/* Zone 3: Map Modes, Secret Treaties, Utility & Turn Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded bg-slate-900/90 border border-slate-800">
          {MAP_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSetMapMode(m.id)}
              className={`px-2 py-1 text-[11px] font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                mapMode === m.id
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenSecrets}
          title="پیمان‌های مخفی دیپلماتیک"
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
            pendingSecretCount > 0
              ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
              : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>پیمان مخفی{pendingSecretCount > 0 ? ` (${pendingSecretCount})` : ''}</span>
        </button>

        <div className="flex items-center gap-0.5 pr-1 border-r border-slate-800">
          {gameMode === 'single' && (
            <>
              <button
                type="button"
                onClick={() => onSetSpeed(0)}
                aria-label="توقف"
                className={`p-1.5 rounded transition-colors ${speed === 0 ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSetSpeed(1)}
                aria-label="سرعت عادی"
                className={`p-1.5 rounded transition-colors ${speed === 1 ? 'bg-emerald-600/80 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <Play className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSetSpeed(2)}
                aria-label="سرعت بالا"
                className={`p-1.5 rounded transition-colors ${speed === 2 ? 'bg-amber-600/80 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <FastForward className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onNextTurn}
            className="mr-1 flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
          >
            <StepForward className="w-3.5 h-3.5 rotate-180" />
            <span>{gameMode === 'hotseat' ? 'پایان نوبت' : 'نوبت بعد'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1 pr-1 border-r border-slate-800">
          <button
            type="button"
            onClick={onOpenOnline}
            title="سرورهای آنلاین"
            className={`flex items-center gap-1 px-2 py-1 rounded-sm text-[11px] font-bold border transition-colors whitespace-nowrap ${
              isOnlineMatch
                ? 'bg-emerald-700/70 border-emerald-400/60 text-white'
                : 'bg-slate-900 border-slate-700/80 text-emerald-300 hover:bg-slate-800'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{isOnlineMatch ? 'آنلاین' : 'سرورها'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenStore}
            title="فروشگاه درون‌برنامه‌ای"
            className="flex items-center gap-1 px-2 py-1 rounded-sm bg-slate-900 hover:bg-slate-800 border border-amber-500/45 text-amber-300 text-[11px] font-bold transition-colors whitespace-nowrap"
          >
            {userGems !== null ? (
              <>
                <Gem className="w-3 h-3 text-sky-400" />
                <span className="font-mono-num">{userGems}</span>
              </>
            ) : (
              <ShoppingBag className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenTutorial}
            title="آموزش کامل بازی"
            aria-label="آموزش کامل بازی"
            className="p-1.5 rounded text-sky-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              title="پنل مدیریت کل بازی"
              aria-label="پنل مدیریت کل بازی"
              className="flex items-center gap-1 px-2 py-1 rounded-sm bg-amber-600/20 hover:bg-amber-600/35 border border-amber-500/60 text-amber-200 text-[11px] font-bold transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">مدیریت</span>
            </button>
          )}
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onSave}
            aria-label="ذخیره بازی"
            title="ذخیره در مرورگر"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onLoad}
            aria-label="بارگذاری بازی"
            title="بارگذاری ذخیره قبلی"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'قطع صدا' : 'وصل صدا'}
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            aria-label="منوی اصلی"
            title="بازگشت به منوی اصلی"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ScrollText } from 'lucide-react';
import { REGIONS } from '../data/constants';
import { EventLogEntry, RegionId } from '../types/game';

interface EventLogProps {
  events: EventLogEntry[];
  activePlayerCountryId: string;
  onJumpToProvince: (provinceId: string) => void;
  onJumpToRegion: (regionId: RegionId) => void;
}

export const EventLog: React.FC<EventLogProps> = ({
  events,
  activePlayerCountryId,
  onJumpToProvince,
  onJumpToRegion,
}) => {
  const [expanded, setExpanded] = useState(true);

  const visibleEvents = events.filter(
    (e) => !e.visibleTo || e.visibleTo.includes(activePlayerCountryId)
  );

  return (
    <>
      {/* Bottom-right Dispatch Log in RTL */}
      <div className="pointer-events-auto absolute bottom-4 right-4 z-10 w-[310px] max-w-[78vw] rounded bg-[#080f1d]/94 border border-slate-800/90 overflow-hidden text-right">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white hover:bg-slate-800/40 transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <ScrollText className="w-3.5 h-3.5 text-slate-400" />
            گزارش عملیات
            <span className="font-mono-num text-[11px] text-slate-500">
              {visibleEvents.length}
            </span>
          </span>
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>

        {expanded && (
          <div className="max-h-36 overflow-y-auto tactical-scroll divide-y divide-slate-800/60 border-t border-slate-800/80">
            {visibleEvents.length === 0 ? (
              <div className="px-3 py-3 text-[11px] text-slate-500">
                هنوز گزارشی ثبت نشده است. فرمان دهید یا نوبت را پیش ببرید.
              </div>
            ) : (
              visibleEvents.slice(0, 24).map((e) => (
                <button
                  key={e.id}
                  type="button"
                  disabled={!e.provinceId}
                  onClick={() => e.provinceId && onJumpToProvince(e.provinceId)}
                  className="w-full text-right px-3 py-1.5 hover:bg-slate-800/50 transition-colors disabled:hover:bg-transparent disabled:cursor-default"
                >
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>{e.dateStr}</span>
                    {e.category === 'secret' && (
                      <span className="text-amber-400 font-semibold">فوق‌محرمانه</span>
                    )}
                  </div>
                  <div
                    className={`text-[11px] leading-snug mt-0.5 ${
                      e.tone === 'danger'
                        ? 'text-red-300'
                        : e.tone === 'positive'
                          ? 'text-emerald-300'
                          : e.tone === 'warning'
                            ? 'text-amber-200'
                            : 'text-slate-300'
                    }`}
                  >
                    {e.message}
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Bottom-center Quick-Jump Region Bar */}
      <div className="pointer-events-auto hidden lg:flex items-center gap-0.5 p-1 rounded bg-[#080f1d]/92 border border-slate-800/90 absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
        {REGIONS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onJumpToRegion(r.id)}
            className="px-2.5 py-1 rounded-sm text-[11px] font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {r.label}
          </button>
        ))}
      </div>
    </>
  );
};

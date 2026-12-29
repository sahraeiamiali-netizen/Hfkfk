import React, { useState } from 'react';
import { Crown, LogOut, MessageSquare, Send, Users, X } from 'lucide-react';
import { type Country } from '../types/game';
import {
  type OnlineRoom,
  type RoomAction,
  type RoomSeat,
} from '../lib/onlineService';

interface OnlineRoomBarProps {
  room: OnlineRoom;
  seats: RoomSeat[];
  actions: RoomAction[];
  myUid: string;
  countries: Record<string, Country>;
  onSendChat: (text: string) => Promise<void>;
  onLeave: () => void;
}

export const OnlineRoomBar: React.FC<OnlineRoomBarProps> = ({
  room,
  seats,
  actions,
  myUid,
  countries,
  onSendChat,
  onLeave,
}) => {
  const [chatOpen, setChatOpen] = useState(false);
  const [text, setText] = useState('');

  const activeSeat = seats[room.activeSeatIndex % Math.max(1, seats.length)] ?? null;
  const isMyTurn = activeSeat?.uid === myUid;
  const claimedCount = seats.filter((s) => s.countryId && s.countryId !== 'unclaimed').length;
  const chatMessages = actions.filter((a) => a.type === 'chat').slice(-30);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setText('');
    await onSendChat(trimmed);
  };

  return (
    <>
      <div className="pointer-events-auto fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded bg-[#081222]/95 border border-emerald-500/45 shadow-xl text-xs">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
        <span className="font-bold text-white truncate max-w-36">{room.title}</span>
        <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded-sm bg-slate-800 text-sky-300">
          {room.code}
        </span>
        <span aria-hidden="true" className="text-slate-700">|</span>
        <span className={`font-bold whitespace-nowrap ${isMyTurn ? 'text-emerald-300' : 'text-amber-300'}`}>
          {isMyTurn
            ? 'نوبت شماست!'
            : `نوبت ${activeSeat?.displayName ?? 'بازیکن'} (${
                activeSeat?.countryId === 'unclaimed'
                  ? 'در حال انتخاب'
                  : countries[activeSeat?.countryId ?? '']?.shortName ?? ''
              })`}
        </span>
        <span aria-hidden="true" className="text-slate-700">|</span>
        <span className="flex items-center gap-1 text-slate-300 font-mono-num" title="تعداد بازیکنان / کشور تصاحب‌شده">
          <Users className="w-3.5 h-3.5" />
          {seats.length}/{room.maxPlayers} · {claimedCount} کشور
        </span>
        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          className="flex items-center gap-1 px-2 py-1 rounded-sm bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold"
        >
          <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
          چت ({chatMessages.length})
        </button>
        <button
          type="button"
          onClick={onLeave}
          title="خروج از سرور آنلاین"
          className="p-1 rounded-sm text-slate-400 hover:text-red-400 hover:bg-slate-800"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>

      {chatOpen && (
        <div className="pointer-events-auto fixed bottom-16 left-1/2 -translate-x-1/2 z-30 w-80 max-w-[92vw] rounded bg-[#081222]/98 border border-slate-700 shadow-2xl flex flex-col overflow-hidden text-right">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-[#0b172c]">
            <span className="text-xs font-bold text-white">چت زنده اتاق ({room.code})</span>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-2.5 h-48 overflow-y-auto space-y-1.5 tactical-scroll">
            {seats.length > 0 && (
              <div className="flex flex-wrap gap-1 pb-2 border-b border-slate-800/70">
                {seats.map((s) => (
                  <span
                    key={s.uid}
                    className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-sm bg-slate-900 border border-slate-800 text-slate-300"
                  >
                    {s.isVip && <Crown className="w-2.5 h-2.5 text-amber-400" />}
                    {s.displayName} ({s.countryId === 'unclaimed' ? 'خالی' : countries[s.countryId]?.shortName ?? s.countryId})
                  </span>
                ))}
              </div>
            )}
            {chatMessages.length === 0 ? (
              <p className="text-[11px] text-slate-500 text-center py-6">هنوز پیامی ارسال نشده است.</p>
            ) : (
              chatMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded px-2.5 py-1.5 text-[11px] ${
                    m.actorUid === myUid ? 'bg-sky-950/60 border border-sky-500/30' : 'bg-slate-900 border border-slate-800'
                  }`}
                >
                  <div className="text-[10px] font-bold text-sky-300">{m.actorName}</div>
                  <div className="text-slate-200 mt-0.5 break-words">{m.summary}</div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSend} className="p-2 border-t border-slate-800 flex items-center gap-1.5">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={160}
              placeholder="پیام به بازیکنان..."
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button
              type="submit"
              className="p-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white"
              aria-label="ارسال"
            >
              <Send className="w-3.5 h-3.5 rotate-180" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};

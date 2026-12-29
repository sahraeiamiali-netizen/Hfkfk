import React, { useEffect, useState } from 'react';
import { Crown, Globe, Loader2, LogIn, Plus, Users, Wifi, X, Play, Shield } from 'lucide-react';
import { type Country, type ScenarioId } from '../types/game';
import {
  createOnlineRoom,
  joinOnlineRoom,
  startOnlineMatch,
  subscribeOnlineRooms,
  subscribeRoomSeats,
  updateSeatCountry,
  type OnlineRoom,
  type RoomSeat,
  type ServerRegion,
  type UserProfile,
} from '../lib/onlineService';

interface OnlineLobbyModalProps {
  countries: Country[];
  authReady: boolean;
  userProfile: UserProfile | null;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onEnterMatch: (room: OnlineRoom, seats: RoomSeat[]) => void;
}

const SERVER_REGIONS: { id: ServerRegion; label: string }[] = [
  { id: 'middle_east', label: 'سرور خاورمیانه' },
  { id: 'europe', label: 'سرور اروپا' },
  { id: 'global', label: 'سرور جهانی' },
];

const SCENARIO_LABELS: Record<ScenarioId, string> = {
  modern: 'جهان معاصر',
  coldfront: 'جبهه سرد',
  fragmented: 'جهان چندپاره',
};

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  countries,
  authReady,
  userProfile,
  onSignIn,
  onClose,
  onEnterMatch,
}) => {
  const [rooms, setRooms] = useState<OnlineRoom[]>([]);
  const [regionFilter, setRegionFilter] = useState<'all' | ServerRegion>('all');
  const [roomTitle, setRoomTitle] = useState('نبرد خلیج فارس');
  const [roomRegion, setRoomRegion] = useState<ServerRegion>('middle_east');
  const [roomScenario, setRoomScenario] = useState<ScenarioId>('modern');
  const [maxPlayers, setMaxPlayers] = useState(2);
  const [selectedCountryId, setSelectedCountryId] = useState('unclaimed');
  const [joinCode, setJoinCode] = useState('');
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [seats, setSeats] = useState<RoomSeat[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const majorCountries = countries.filter((c) => c.isMajor);
  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? null;

  useEffect(() => {
    if (!authReady || !userProfile) return;
    const unsub = subscribeOnlineRooms(
      (list) => setRooms(list),
      () => setErrorMsg('خطا در دریافت لیست سرورهای آنلاین.')
    );
    return unsub;
  }, [authReady, userProfile]);

  useEffect(() => {
    if (!activeRoomId || !userProfile) return;
    const unsub = subscribeRoomSeats(activeRoomId, (list) => setSeats(list));
    return unsub;
  }, [activeRoomId, userProfile]);

  // If the host starts the room while we're sitting inside the waiting room, auto-launch!
  useEffect(() => {
    if (activeRoom && activeRoom.status === 'active' && seats.length > 0) {
      onEnterMatch(activeRoom, seats);
    }
  }, [activeRoom, seats, onEnterMatch]);

  const filteredRooms = rooms.filter((r) =>
    regionFilter === 'all' ? true : r.serverRegion === regionFilter
  );

  const handleCreate = async () => {
    if (!userProfile) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const room = await createOnlineRoom(userProfile, {
        title: roomTitle,
        serverRegion: roomRegion,
        scenario: roomScenario,
        maxPlayers,
        countryId: selectedCountryId,
      });
      setActiveRoomId(room.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ساخت سرور ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (room: OnlineRoom) => {
    if (!userProfile) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      if (room.playerUids.includes(userProfile.uid)) {
        setActiveRoomId(room.id);
        if (room.status === 'active' && seats.length > 0) {
          onEnterMatch(room, seats);
        }
        return;
      }
      await joinOnlineRoom(userProfile, room, selectedCountryId);
      setActiveRoomId(room.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ورود به سرور ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinByCode = async () => {
    const clean = joinCode.trim().toUpperCase();
    const target = rooms.find((r) => r.code === clean);
    if (!target) {
      setErrorMsg('اتاقی با این کد یافت نشد.');
      return;
    }
    await handleJoin(target);
  };

  const handleStart = async () => {
    if (!activeRoom) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await startOnlineMatch(activeRoom.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'شروع مسابقه ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 text-right">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded bg-[#081120] border border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#0b172c]">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-2xl font-normal text-white leading-none">
                سرورهای آنلاین چندنفره
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                بازی مجازی هم‌زمان با سایر فرماندهان از طریق اینترنت
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 tactical-scroll">
          {!userProfile ? (
            <div className="py-12 flex flex-col items-center justify-center text-center gap-4">
              <div className="w-14 h-14 rounded-full bg-sky-500/15 border border-sky-500/40 flex items-center justify-center text-sky-400">
                <Globe className="w-7 h-7" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h3 className="text-base font-bold text-white">ورود به شبکه سرورها</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  برای ورود به اتاق‌های آنلاین، ساخت سرور اختصاصی و همگام‌سازی خریدهای درون‌برنامه‌ای با حساب گوگل وارد شوید.
                </p>
              </div>
              <button
                type="button"
                disabled={!authReady || busy}
                onClick={async () => {
                  setBusy(true);
                  setErrorMsg(null);
                  try {
                    await onSignIn();
                  } catch {
                    setErrorMsg('ورود با گوگل لغو شد یا ناموفق بود.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="flex items-center gap-2 px-5 py-2.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                ورود با حساب Google
              </button>
            </div>
          ) : activeRoom ? (
            /* Waiting Room View */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded bg-slate-900/90 border border-slate-700 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-white">{activeRoom.title}</span>
                    <span className="px-2 py-0.5 rounded-sm bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono-num text-xs font-bold">
                      کد: {activeRoom.code}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {SERVER_REGIONS.find((s) => s.id === activeRoom.serverRegion)?.label} ·{' '}
                    {SCENARIO_LABELS[activeRoom.scenario]} · ظرفیت{' '}
                    <span className="font-mono-num">{seats.length}/{activeRoom.maxPlayers}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRoomId(null)}
                  className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
                >
                  بازگشت به لیست سرورها
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {seats.map((seat) => {
                  const c = countries.find((x) => x.id === seat.countryId);
                  const isMe = seat.uid === userProfile.uid;
                  return (
                    <div
                      key={seat.uid}
                      className={`rounded border p-3 flex items-center justify-between gap-2 ${
                        isMe ? 'bg-sky-950/40 border-sky-500/60' : 'bg-slate-900/80 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-sm shrink-0"
                          style={{ backgroundColor: c?.color ?? '#64748b' }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
                            {seat.isHost && <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                            {seat.isVip && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                            <span className="truncate">{seat.displayName}</span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {isMe ? 'شما' : seat.isHost ? 'میزبان' : 'بازیکن'}
                          </div>
                        </div>
                      </div>
                      {isMe ? (
                        <select
                          value={seat.countryId}
                          onChange={(e) =>
                            updateSeatCountry(activeRoom.id, seat.uid, e.target.value, userProfile.displayName)
                          }
                          className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white"
                        >
                          <option value="unclaimed">انتخاب روی نقشه (خالی)</option>
                          {majorCountries.map((mc) => (
                            <option key={mc.id} value={mc.id}>
                              {mc.shortName}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs font-bold text-slate-200">
                          {seat.countryId === 'unclaimed'
                            ? 'در حال انتخاب روی نقشه'
                            : c?.shortName ?? seat.countryId}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <p className="text-xs text-slate-400">
                  کد اتاق را برای دوستان خود بفرستید تا مستقیم وارد شوند. (می‌توانید با ۱ بازیکن هم بازی آنلاین را برای تست شروع کنید.)
                </p>
                {activeRoom.hostUid === userProfile.uid ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleStart}
                    className="flex items-center gap-2 px-5 py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current rotate-180" />
                    شروع نبرد آنلاین
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold whitespace-nowrap">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    منتظر شروع میزبان...
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Server Browser + Create Room */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Server List */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 flex-wrap">
                    {(['all', 'middle_east', 'europe', 'global'] as const).map((reg) => (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => setRegionFilter(reg)}
                        className={`px-2.5 py-1 rounded-sm text-[11px] font-bold border transition-colors ${
                          regionFilter === reg
                            ? 'bg-sky-600/30 border-sky-500 text-sky-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {reg === 'all' ? 'همه سرورها' : SERVER_REGIONS.find((s) => s.id === reg)?.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="کد اتاق..."
                      maxLength={8}
                      className="w-24 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-white font-mono-num"
                    />
                    <button
                      type="button"
                      onClick={handleJoinByCode}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-white font-bold"
                    >
                      ورود
                    </button>
                  </div>
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto tactical-scroll">
                  {filteredRooms.length === 0 ? (
                    <div className="py-10 text-center rounded bg-slate-900/60 border border-dashed border-slate-800 text-xs text-slate-400">
                      هنوز اتاق فعالی در این سرور باز نیست. اولین سرور را شما بسازید!
                    </div>
                  ) : (
                    filteredRooms.map((rm) => {
                      const alreadyIn = rm.playerUids.includes(userProfile.uid);
                      const isFull = rm.playerUids.length >= rm.maxPlayers;
                      return (
                        <div
                          key={rm.id}
                          className="flex items-center justify-between gap-3 rounded bg-slate-900/85 border border-slate-800 hover:border-slate-600 p-3 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-white truncate">{rm.title}</span>
                              <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded-sm bg-slate-800 text-slate-300">
                                {rm.code}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm ${
                                  rm.status === 'active'
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : 'bg-emerald-500/20 text-emerald-300'
                                }`}
                              >
                                {rm.status === 'active' ? 'در حال نبرد' : 'منتظر بازیکن'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2">
                              <span>{SERVER_REGIONS.find((s) => s.id === rm.serverRegion)?.label}</span>
                              <span>·</span>
                              <span>{SCENARIO_LABELS[rm.scenario]}</span>
                              <span>·</span>
                              <span className="font-mono-num flex items-center gap-1">
                                <Users className="w-3 h-3" /> {rm.playerUids.length}/{rm.maxPlayers}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy || (!alreadyIn && (isFull || rm.status !== 'waiting'))}
                            onClick={() => handleJoin(rm)}
                            className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold whitespace-nowrap"
                          >
                            {alreadyIn ? 'ادامه بازی' : isFull ? 'تکمیل' : 'ورود'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Create New Server */}
              <div className="lg:col-span-5 rounded bg-slate-900/90 border border-slate-800 p-4 space-y-3 h-fit">
                <div className="flex items-center gap-2 text-emerald-400 border-b border-slate-800 pb-2">
                  <Plus className="w-4 h-4" />
                  <h3 className="text-sm font-bold text-white">ساخت سرور / اتاق جدید</h3>
                </div>

                <label className="block space-y-1 text-xs">
                  <span className="text-slate-300">نام اتاق</span>
                  <input
                    type="text"
                    value={roomTitle}
                    maxLength={40}
                    onChange={(e) => setRoomTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-white text-xs"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-300">منطقه سرور</span>
                    <select
                      value={roomRegion}
                      onChange={(e) => setRoomRegion(e.target.value as ServerRegion)}
                      className="w-full px-2 py-2 rounded bg-slate-950 border border-slate-700 text-white text-xs"
                    >
                      {SERVER_REGIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-300">ظرفیت</span>
                    <select
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                      className="w-full px-2 py-2 rounded bg-slate-950 border border-slate-700 text-white text-xs"
                    >
                      <option value={2}>۲ نفره</option>
                      <option value={3}>۳ نفره</option>
                      <option value={4}>۴ نفره</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-300">سناریو</span>
                    <select
                      value={roomScenario}
                      onChange={(e) => setRoomScenario(e.target.value as ScenarioId)}
                      className="w-full px-2 py-2 rounded bg-slate-950 border border-slate-700 text-white text-xs"
                    >
                      <option value="modern">جهان معاصر</option>
                      <option value="coldfront">جبهه سرد</option>
                      <option value="fragmented">جهان چندپاره</option>
                    </select>
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-300">کشور شما</span>
                    <select
                      value={selectedCountryId}
                      onChange={(e) => setSelectedCountryId(e.target.value)}
                      className="w-full px-2 py-2 rounded bg-slate-950 border border-slate-700 text-white text-xs"
                    >
                      <option value="unclaimed">انتخاب روی نقشه (پیشنهادی)</option>
                      {majorCountries.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.shortName}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreate}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-60"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  ایجاد سرور آنلاین
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded bg-red-950/60 border border-red-500/50 px-3 py-2 text-xs text-red-200">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

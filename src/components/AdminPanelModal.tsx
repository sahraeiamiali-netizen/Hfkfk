import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Crown,
  Gem,
  Loader2,
  Receipt,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  adminAdjustUserBalance,
  adminCloseRoom,
  adminDeleteRoom,
  adminListAllRooms,
  adminListUserReceipts,
  adminListUsers,
} from '../lib/adminService';
import {
  type OnlineRoom,
  type PurchaseReceipt,
  type UserProfile,
} from '../lib/onlineService';
import { PWAInstallButton } from './PWAInstallButton';

interface AdminPanelModalProps {
  currentUid: string;
  onSelfUpdated?: (updated: UserProfile) => void;
  onClose: () => void;
}

const APP_SHARE_URL = 'https://ais-pre-d4ysyksvd6kbdbk5mkl4pl-130980123813.us-west2.run.app';

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  currentUid,
  onSelfUpdated,
  onClose,
}) => {
  const [tab, setTab] = useState<'users' | 'rooms' | 'apk'>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [rooms, setRooms] = useState<OnlineRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Selected user editor for manual gem/coin top-up & receipt history
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [gemDelta, setGemDelta] = useState<string>('500');
  const [noteTitle, setNoteTitle] = useState('شارژ سکه/الماس (ثبت دستی مدیر)');
  const [priceLabel, setPriceLabel] = useState('پرداخت تأییدشده');
  const [receipts, setReceipts] = useState<PurchaseReceipt[]>([]);
  const [loadingReceipts, setLoadingReceipts] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [uList, rList] = await Promise.all([
        adminListUsers(),
        adminListAllRooms(),
      ]);
      setUsers(uList);
      setRooms(rList);
    } catch {
      setErrorMsg('خطا در دریافت اطلاعات مدیریت از سرور. مطمئن شوید با ایمیل مدیر تأییدشده وارد شده‌اید.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openUserInspector = async (u: UserProfile) => {
    setSelectedUser(u);
    setLoadingReceipts(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const list = await adminListUserReceipts(u.uid);
      setReceipts(list);
    } catch {
      setReceipts([]);
    } finally {
      setLoadingReceipts(false);
    }
  };

  const handleAdjust = async (deltaOverride?: number, vipOverride?: boolean) => {
    if (!selectedUser) return;
    const rawDelta = deltaOverride !== undefined ? deltaOverride : Number(gemDelta);
    if (!Number.isFinite(rawDelta)) {
      setErrorMsg('مقدار عددی معتبر وارد کنید.');
      return;
    }
    setBusyId(selectedUser.uid);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await adminAdjustUserBalance(selectedUser, {
        gemDelta: rawDelta,
        setVip: vipOverride,
        noteTitle:
          vipOverride !== undefined && deltaOverride === 0
            ? vipOverride
              ? 'فعال‌سازی VIP توسط مدیر'
              : 'لغو VIP توسط مدیر'
            : noteTitle,
        priceLabel,
      });
      setUsers((prev) => prev.map((u) => (u.uid === updated.uid ? updated : u)));
      setSelectedUser(updated);
      if (updated.uid === currentUid && onSelfUpdated) {
        onSelfUpdated(updated);
      }
      const list = await adminListUserReceipts(updated.uid);
      setReceipts(list);
      setSuccessMsg(
        `موجودی ${updated.displayName} با موفقیت به ${updated.gems} سکه/الماس به‌روزرسانی و در رسیدها ثبت شد.`
      );
    } catch {
      setErrorMsg('ثبت تغییر موجودی ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCloseRoom = async (roomId: string) => {
    setBusyId(roomId);
    setErrorMsg(null);
    try {
      await adminCloseRoom(roomId);
      setRooms((prev) =>
        prev.map((r) => (r.id === roomId ? { ...r, status: 'finished' } : r))
      );
      setSuccessMsg('اتاق با موفقیت بسته شد.');
    } catch {
      setErrorMsg('بستن اتاق ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    setBusyId(roomId);
    setErrorMsg(null);
    try {
      await adminDeleteRoom(roomId);
      setRooms((prev) => prev.filter((r) => r.id !== roomId));
      setSuccessMsg('اتاق از سرور حذف شد.');
    } catch {
      setErrorMsg('حذف اتاق ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(APP_SHARE_URL);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  const totalGems = users.reduce((s, u) => s + u.gems, 0);
  const vipCount = users.filter((u) => u.isVip).length;
  const activeRoomsCount = rooms.filter((r) => r.status !== 'finished').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 text-right"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-md bg-[#081120] border border-amber-500/45 shadow-2xl overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-[#0b172c]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl leading-none text-white">
                پنل مدیریت کل بازی
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                مدیریت بازیکنان آنلاین، ثبت دستی سکه/الماس، وضعیت VIP و کنترل سرورها
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors"
              title="به‌روزرسانی داده‌ها"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              تازه‌سازی
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن پنل مدیریت"
              className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-5 pt-4">
          <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-sky-400" /> بازیکنان ثبت‌شده
            </div>
            <div className="text-lg font-bold font-mono-num text-white mt-0.5">
              {users.length}
            </div>
          </div>
          <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-amber-400" /> اعضای VIP
            </div>
            <div className="text-lg font-bold font-mono-num text-amber-300 mt-0.5">
              {vipCount}
            </div>
          </div>
          <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <Gem className="w-3.5 h-3.5 text-sky-400" /> کل الماس/سکه
            </div>
            <div className="text-lg font-bold font-mono-num text-sky-300 mt-0.5">
              {totalGems.toLocaleString('en-US')}
            </div>
          </div>
          <div className="p-3 rounded bg-slate-900/80 border border-slate-800">
            <div className="text-[11px] text-slate-400 flex items-center gap-1">
              <Server className="w-3.5 h-3.5 text-emerald-400" /> اتاق‌های فعال
            </div>
            <div className="text-lg font-bold font-mono-num text-emerald-300 mt-0.5">
              {activeRoomsCount}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-5 pt-3 border-b border-slate-800">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              tab === 'users'
                ? 'border-amber-400 text-amber-200'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> بازیکنان و ثبت سکه/طلا
          </button>
          <button
            type="button"
            onClick={() => setTab('rooms')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              tab === 'rooms'
                ? 'border-emerald-400 text-emerald-200'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Server className="w-3.5 h-3.5" /> مدیریت سرورها و اتاق‌ها ({rooms.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('apk')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              tab === 'apk'
                ? 'border-sky-400 text-sky-200'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" /> نصب بازی و خروجی APK
          </button>
        </div>

        {/* Alerts */}
        {(errorMsg || successMsg) && (
          <div className="px-5 pt-3">
            {errorMsg && (
              <div className="rounded bg-red-950/60 border border-red-500/50 px-3 py-2 text-xs text-red-200">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="rounded bg-emerald-950/60 border border-emerald-500/50 px-3 py-2 text-xs text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {successMsg}
              </div>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto tactical-scroll p-5">
          {loading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-slate-400 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
              در حال دریافت اطلاعات از سرور...
            </div>
          ) : tab === 'users' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Users List */}
              <div className="lg:col-span-7 space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="جستجو بر اساس نام بازیکن یا شناسه کاربری..."
                    className="w-full pr-9 pl-3 py-2 rounded bg-slate-900 border border-slate-700 text-xs text-white"
                  />
                </div>

                <div className="space-y-2 max-h-[380px] overflow-y-auto tactical-scroll">
                  {filteredUsers.length === 0 ? (
                    <div className="py-10 text-center rounded bg-slate-900/50 border border-dashed border-slate-800 text-xs text-slate-400">
                      بازیکنی یافت نشد.
                    </div>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSel = selectedUser?.uid === u.uid;
                      return (
                        <button
                          key={u.uid}
                          type="button"
                          onClick={() => openUserInspector(u)}
                          className={`w-full text-right flex items-center justify-between gap-3 p-3 rounded border transition-colors ${
                            isSel
                              ? 'bg-amber-950/35 border-amber-500/70'
                              : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-bold text-white truncate">
                              {u.isVip && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                              <span className="truncate">{u.displayName}</span>
                              {u.uid === currentUid && (
                                <span className="text-[10px] text-sky-300 font-semibold">(شما)</span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono-num text-slate-500 mt-0.5 truncate">
                              UID: {u.uid}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="flex items-center gap-1 text-xs font-bold font-mono-num text-sky-300">
                              <Gem className="w-3.5 h-3.5" />
                              {u.gems}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {u.matchesPlayed} بازی
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Selected Player Top-Up & Receipts */}
              <div className="lg:col-span-5 rounded bg-slate-900/90 border border-slate-800 p-4 space-y-4 h-fit">
                {!selectedUser ? (
                  <div className="py-12 text-center text-xs text-slate-400 leading-relaxed">
                    یک بازیکن را از لیست سمت راست انتخاب کنید تا موجودی سکه/الماس، وضعیت VIP و تاریخچه خریدهای او را مدیریت کنید.
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white flex items-center gap-1.5 truncate">
                          {selectedUser.isVip && <Crown className="w-4 h-4 text-amber-400" />}
                          {selectedUser.displayName}
                        </div>
                        <div className="text-[10px] font-mono-num text-slate-400 mt-0.5">
                          موجودی فعلی: <strong className="text-sky-300">{selectedUser.gems}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === selectedUser.uid}
                        onClick={() => handleAdjust(0, !selectedUser.isVip)}
                        className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
                          selectedUser.isVip
                            ? 'bg-amber-600/25 border-amber-500/60 text-amber-200 hover:bg-amber-600/40'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {selectedUser.isVip ? 'لغو VIP' : 'اعطای VIP'}
                      </button>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="font-bold text-amber-300">ثبت خرید یا تغییر دستی سکه/الماس:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {[100, 500, 1000, 5000, -100].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setGemDelta(String(preset))}
                            className={`px-2 py-1 rounded-sm font-mono-num text-[11px] font-bold border ${
                              preset > 0
                                ? 'bg-slate-800 hover:bg-emerald-900/50 border-slate-700 text-emerald-300'
                                : 'bg-slate-800 hover:bg-red-900/50 border-slate-700 text-red-300'
                            }`}
                          >
                            {preset > 0 ? `+${preset}` : preset}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">مقدار (+/-)</span>
                          <input
                            type="number"
                            value={gemDelta}
                            onChange={(e) => setGemDelta(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white font-mono-num"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-slate-400">مبلغ / برچسب رسید</span>
                          <input
                            type="text"
                            maxLength={40}
                            value={priceLabel}
                            onChange={(e) => setPriceLabel(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white"
                          />
                        </label>
                      </div>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-slate-400">شرح ثبت خرید</span>
                        <input
                          type="text"
                          maxLength={80}
                          value={noteTitle}
                          onChange={(e) => setNoteTitle(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busyId === selectedUser.uid}
                        onClick={() => handleAdjust()}
                        className="w-full py-2 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-1.5"
                      >
                        {busyId === selectedUser.uid && (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        )}
                        اعمال و ثبت رسید دائمی برای بازیکن
                      </button>
                    </div>

                    {/* Receipt History */}
                    <div className="pt-3 border-t border-slate-800 space-y-2">
                      <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                        <Receipt className="w-3.5 h-3.5 text-sky-400" /> تاریخچه رسیدها
                      </div>
                      {loadingReceipts ? (
                        <div className="text-[11px] text-slate-500">در حال بارگذاری...</div>
                      ) : receipts.length === 0 ? (
                        <div className="text-[11px] text-slate-500">هنوز رسیدی ثبت نشده است.</div>
                      ) : (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto tactical-scroll">
                          {receipts.map((rc) => (
                            <div
                              key={rc.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-950/70 border border-slate-800/80 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="text-slate-200 truncate">{rc.productTitle}</div>
                                <div className="text-[10px] text-slate-500">
                                  {rc.mode === 'admin_manual' ? 'ثبت دستی مدیر' : 'خرید درون‌برنامه‌ای'} · {rc.priceLabel}
                                </div>
                              </div>
                              <span className="font-mono-num text-sky-300 font-bold shrink-0">
                                +{rc.gemsGranted}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : tab === 'rooms' ? (
            <div className="space-y-2.5">
              {rooms.length === 0 ? (
                <div className="py-12 text-center rounded bg-slate-900/50 border border-dashed border-slate-800 text-xs text-slate-400">
                  در حال حاضر هیچ اتاق آنلاینی روی سرور ثبت نشده است.
                </div>
              ) : (
                rooms.map((rm) => (
                  <div
                    key={rm.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded bg-slate-900/85 border border-slate-800"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-white">{rm.title}</span>
                        <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded-sm bg-slate-800 text-sky-300">
                          {rm.code}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-sm ${
                            rm.status === 'active'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : rm.status === 'waiting'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-slate-700/60 text-slate-400'
                          }`}
                        >
                          {rm.status === 'active'
                            ? 'در حال نبرد'
                            : rm.status === 'waiting'
                              ? 'منتظر بازیکن'
                              : 'پایان‌یافته'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        نوبت <strong className="font-mono-num text-slate-200">{rm.turn}</strong> · بازیکنان{' '}
                        <strong className="font-mono-num text-slate-200">
                          {rm.playerUids.length}/{rm.maxPlayers}
                        </strong>{' '}
                        · آخرین رویداد: {rm.lastActionSummary || '—'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {rm.status !== 'finished' && (
                        <button
                          type="button"
                          disabled={busyId === rm.id}
                          onClick={() => handleCloseRoom(rm.id)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-amber-900/50 hover:bg-amber-700 border border-amber-600/50 text-amber-100 text-xs font-bold"
                        >
                          <XCircle className="w-3.5 h-3.5" /> بستن اتاق
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === rm.id}
                        onClick={() => handleDeleteRoom(rm.id)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-red-950/60 hover:bg-red-700 border border-red-600/50 text-red-100 text-xs font-bold"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> حذف
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="rounded bg-slate-900/90 border border-emerald-500/40 p-4 space-y-3">
                <div className="text-sm font-bold text-emerald-300">
                  ۱. نصب مستقیم بازی روی گوشی اندروید و کامپیوتر (الان آماده است!)
                </div>
                <p>
                  این بازی یک اپلیکیشن استاندارد قابل نصب (PWA) است و تمام آیکون‌ها، کش آفلاین و صفحه تمام‌صفحه روی آن فعال است. دکمه زیر را روی موبایل یا کامپیوتر بزنید تا مستقیماً نصب شود:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <PWAInstallButton />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="flex items-center gap-1.5 px-3 py-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedUrl ? 'لینک کپی شد!' : 'کپی لینک عمومی بازی'}
                  </button>
                </div>
                <div className="p-2.5 rounded bg-slate-950 border border-slate-800 font-mono-num text-[11px] text-sky-300 break-all" dir="ltr">
                  {APP_SHARE_URL}
                </div>
              </div>

              <div className="rounded bg-slate-900/90 border border-sky-500/35 p-4 space-y-2">
                <div className="text-sm font-bold text-sky-300">
                  ۲. تبدیل همین نسخه به فایل نصبی امضاشده Android APK
                </div>
                <p>
                  چون در این محیط ابری نمی‌توان فایل باینری <span className="font-mono-num">.apk</span> مستقیم کامپایل و ارسال کرد، ساده‌ترین راه رسمی این است که لینک بالا را در سایت رایگان <strong>pwabuilder.com</strong> وارد کنید و با زدن گزینه <strong>Package for Stores → Android</strong> فایل <span className="font-mono-num">.apk</span> و <span className="font-mono-num">.aab</span> امضاشده را در ۲ دقیقه دانلود و نصب کنید.
                </p>
                <p className="text-slate-400">
                  نکته: قبل از ساخت APK، از دکمه انتشار بالای محیط اطمینان حاصل کنید که آخرین نسخه روی لینک عمومی منتشر شده باشد.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

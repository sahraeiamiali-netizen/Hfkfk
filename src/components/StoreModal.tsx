import React, { useEffect, useState } from 'react';
import { Check, Crown, Gem, Loader2, LogIn, Package, ShieldAlert, ShoppingBag, Sparkles, X } from 'lucide-react';
import {
  BORDER_THEME_COLORS,
  STORE_PRODUCTS,
  type BorderThemeId,
  type StoreProduct,
} from '../lib/storeCatalog';
import {
  listUserPurchases,
  purchaseStoreProduct,
  setActiveBorderTheme,
  type PurchaseReceipt,
  type UserProfile,
} from '../lib/onlineService';

interface StoreModalProps {
  authReady: boolean;
  userProfile: UserProfile | null;
  onSignIn: () => Promise<void>;
  onProfileUpdated: (next: UserProfile) => void;
  onApplySupplyDrop: () => void;
  onClose: () => void;
}

export const StoreModal: React.FC<StoreModalProps> = ({
  authReady,
  userProfile,
  onSignIn,
  onProfileUpdated,
  onApplySupplyDrop,
  onClose,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [receipts, setReceipts] = useState<PurchaseReceipt[]>([]);

  useEffect(() => {
    if (!userProfile) return;
    listUserPurchases(userProfile.uid)
      .then(setReceipts)
      .catch(() => setReceipts([]));
  }, [userProfile?.uid, userProfile?.gems]);

  const handleBuy = async (product: StoreProduct) => {
    if (!userProfile) return;
    setBusyId(product.id);
    setNotice(null);
    try {
      const updated = await purchaseStoreProduct(userProfile, product);
      onProfileUpdated(updated);
      if (product.id === 'supply_drop') {
        onApplySupplyDrop();
      }
      setNotice({ text: `«${product.title}» با موفقیت به حساب شما اضافه شد.`, tone: 'ok' });
    } catch (err) {
      setNotice({
        text: err instanceof Error ? err.message : 'خرید ناموفق بود.',
        tone: 'err',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSelectTheme = async (theme: BorderThemeId) => {
    if (!userProfile) return;
    setBusyId(`theme_${theme}`);
    try {
      await setActiveBorderTheme(userProfile.uid, theme);
      onProfileUpdated({ ...userProfile, activeBorderTheme: theme });
      setNotice({ text: `پوسته مرزها به «${BORDER_THEME_COLORS[theme].label}» تغییر کرد.`, tone: 'ok' });
    } catch {
      setNotice({ text: 'تغییر پوسته ناموفق بود.', tone: 'err' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 text-right">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded bg-[#081120] border border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#0b172c]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl font-normal text-white leading-none">
                فروشگاه درون‌برنامه‌ای
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                الماس فرماندهی، عضویت VIP، پوسته‌های مرزی و تدارکات فوری
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {userProfile && (
              <div className="flex items-center gap-2 px-3 py-1 rounded bg-slate-900 border border-amber-500/40">
                <Gem className="w-4 h-4 text-sky-400" />
                <span className="font-mono-num text-sm font-bold text-white">{userProfile.gems}</span>
                {userProfile.isVip && (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-amber-300 pr-2 border-r border-slate-700">
                    <Crown className="w-3 h-3" /> VIP
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 tactical-scroll">
          {/* Sandbox Transparency Notice */}
          <div className="flex items-start gap-2.5 rounded bg-amber-950/35 border border-amber-500/35 px-3.5 py-2.5 text-[11px] text-amber-200 leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>
              حالت <strong>فروشگاه آزمایشی (Sandbox)</strong>: هیچ مبلغ واقعی کسر نمی‌شود، اما خریدها و موجودی الماس به‌صورت واقعی روی سرور Firebase در حساب کاربری شما ذخیره و بین دستگاه‌ها همگام می‌شوند. برای دریافت پول واقعی می‌توان درگاه پرداخت یا Google Play Billing (در نسخه APK) متصل کرد.
            </span>
          </div>

          {!userProfile ? (
            <div className="py-10 flex flex-col items-center justify-center text-center gap-3">
              <Gem className="w-10 h-10 text-sky-400" />
              <p className="text-sm text-slate-300 max-w-sm">
                برای دریافت <strong>۱۰۰ الماس هدیه شروع</strong> و ذخیره خریدهای درون‌برنامه‌ای وارد حساب کاربری شوید.
              </p>
              <button
                type="button"
                disabled={!authReady || busyId === 'login'}
                onClick={async () => {
                  setBusyId('login');
                  try {
                    await onSignIn();
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="flex items-center gap-2 px-5 py-2.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold"
              >
                <LogIn className="w-4 h-4" />
                ورود با حساب Google
              </button>
            </div>
          ) : (
            <>
              {notice && (
                <div
                  className={`rounded px-3 py-2 text-xs font-semibold border ${
                    notice.tone === 'ok'
                      ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                      : 'bg-red-950/50 border-red-500/50 text-red-200'
                  }`}
                >
                  {notice.text}
                </div>
              )}

              {/* Active Border Theme Selector */}
              <div className="rounded bg-slate-900/80 border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>پوسته فعال مرزها:</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['default', 'gold', 'crimson', 'emerald'] as BorderThemeId[]).map((th) => {
                    const unlocked =
                      th === 'default' ||
                      userProfile.ownedPackIds.includes(`border_${th}`) ||
                      (th === 'gold' && userProfile.isVip);
                    const active = userProfile.activeBorderTheme === th;
                    return (
                      <button
                        key={th}
                        type="button"
                        disabled={!unlocked || busyId === `theme_${th}`}
                        onClick={() => handleSelectTheme(th)}
                        className={`px-2.5 py-1 rounded-sm text-[11px] font-bold border transition-colors ${
                          active
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : unlocked
                              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:border-slate-500'
                              : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        {BORDER_THEME_COLORS[th].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Product Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {STORE_PRODUCTS.map((p) => {
                  const isOwned =
                    (p.kind === 'cosmetic' || p.kind === 'bundle') &&
                    userProfile.ownedPackIds.includes(p.id);
                  const canAffordGems = p.gemPrice ? userProfile.gems >= p.gemPrice : true;
                  return (
                    <div
                      key={p.id}
                      className="rounded bg-slate-900/85 border border-slate-800 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-white leading-snug">{p.title}</h3>
                          {p.badge && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded-sm bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-bold">
                              {p.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{p.subtitle}</p>
                      </div>

                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-300">{p.priceLabel}</span>
                        <button
                          type="button"
                          disabled={isOwned || !canAffordGems || busyId === p.id}
                          onClick={() => handleBuy(p)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold transition-colors whitespace-nowrap ${
                            isOwned
                              ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                              : canAffordGems
                                ? 'bg-amber-600 hover:bg-amber-500 text-white'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {busyId === p.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isOwned ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Package className="w-3.5 h-3.5" />
                          )}
                          {isOwned ? 'خریداری‌شده' : 'دریافت'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Recent Receipts */}
              {receipts.length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <h4 className="text-xs font-bold text-slate-300">تاریخچه خریدهای شما</h4>
                  <div className="space-y-1 max-h-32 overflow-y-auto tactical-scroll">
                    {receipts.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded bg-slate-900/70 border border-slate-800/80 text-slate-300"
                      >
                        <span>{r.productTitle}</span>
                        <span className="text-slate-400 font-mono-num">{r.priceLabel}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

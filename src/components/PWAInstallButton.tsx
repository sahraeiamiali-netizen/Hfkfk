import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="نصب برنامه روی اندروید و موبایل (PWA / APK)"
        className={
          compact
            ? 'flex items-center gap-1 px-2 py-1 rounded-sm bg-emerald-700/80 hover:bg-emerald-600 border border-emerald-500/60 text-white text-[11px] font-bold transition-colors whitespace-nowrap'
            : 'flex items-center justify-center gap-1.5 py-2 px-3 rounded bg-emerald-700/90 hover:bg-emerald-600 border border-emerald-500/60 text-white text-xs font-bold transition-colors whitespace-nowrap'
        }
      >
        {isInstallable ? <Download className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
        {compact ? 'نصب' : 'نصب روی گوشی (اندروید)'}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 text-right">
          <div className="w-full max-w-md rounded bg-[#091222] border border-slate-700 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <Smartphone className="w-5 h-5" />
                <h3 className="text-base font-bold text-white">نصب اپلیکیشن اندروید و ساخت APK</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="بستن"
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="text-xs text-slate-300 leading-relaxed space-y-2">
                <p>در آیفون / آیپد (Safari):</p>
                <ol className="list-decimal pr-5 space-y-1 text-slate-200">
                  <li>دکمه <strong>Share</strong> در نوار پایین Safari را بزنید.</li>
                  <li>گزینه <strong>Add to Home Screen</strong> را انتخاب کنید.</li>
                  <li>بازی به‌صورت تمام‌صفحه و آفلاین روی گوشی نصب می‌شود.</li>
                </ol>
              </div>
            ) : (
              <div className="text-xs text-slate-300 leading-relaxed space-y-3">
                <div className="rounded bg-slate-900/90 border border-slate-800 p-3 space-y-1.5">
                  <div className="font-bold text-emerald-300">روش سریع (نصب مستقیم مثل اپ اندروید):</div>
                  <ol className="list-decimal pr-5 space-y-1 text-slate-200">
                    <li>لینک بازی را در مرورگر <strong>Chrome</strong> گوشی باز کنید.</li>
                    <li>منوی سه‌نقطه بالا را بزنید و گزینه <strong>Install app / افزودن به صفحه اصلی</strong> را انتخاب کنید.</li>
                    <li>اپ با آیکون اختصاصی، تمام‌صفحه و قابلیت اجرای آفلاین نصب می‌شود.</li>
                  </ol>
                </div>

                <div className="rounded bg-slate-900/90 border border-slate-800 p-3 space-y-1.5">
                  <div className="font-bold text-sky-300">ساخت فایل باینری APK از این نسخه:</div>
                  <p className="text-slate-300">
                    به‌دلیل محدودیت مرورگر، فایل <span className="font-mono-num">.apk</span> مستقیم در چت تولید نمی‌شود؛ اما این نسخه کاملاً استاندارد <strong>PWA</strong> است و می‌توانید با ابزارهایی مثل <strong>PWABuilder</strong> یا <strong>Bubblewrap</strong> آدرس عمومی همین بازی را وارد کرده و در چند دقیقه فایل امضاشده <span className="font-mono-num">.apk</span> / <span className="font-mono-num">.aab</span> برای اندروید و گوگل‌پلی دریافت کنید.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
};

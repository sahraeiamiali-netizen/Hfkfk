import React, { useState } from 'react';
import {
  BookOpen,
  Building2,
  Compass,
  Handshake,
  Keyboard,
  MapPin,
  Shield,
  ShoppingBag,
  Swords,
  Truck,
  Wifi,
  X,
} from 'lucide-react';
import {
  BUILDING_SPECS,
  TERRAIN_META,
  UNIT_ORDER,
  UNIT_SPECS,
} from '../data/constants';
import { type BuildingType, type TerrainType } from '../types/game';

interface TutorialModalProps {
  onClose: () => void;
}

type TutorialTab =
  | 'basics'
  | 'conquest'
  | 'supply'
  | 'combat'
  | 'terrain'
  | 'diplomacy'
  | 'online'
  | 'store'
  | 'shortcuts';

const TABS: { id: TutorialTab; label: string; icon: React.ReactNode }[] = [
  { id: 'basics', label: 'شروع سریع و نقشه', icon: <Compass className="w-4 h-4" /> },
  { id: 'conquest', label: 'فتح استان‌ها و تسلیم', icon: <MapPin className="w-4 h-4" /> },
  { id: 'supply', label: 'تدارکات و محاصره', icon: <Truck className="w-4 h-4" /> },
  { id: 'combat', label: 'یگان‌ها و نبرد ترکیبی', icon: <Swords className="w-4 h-4" /> },
  { id: 'terrain', label: 'اقلیم و ساختمان‌ها', icon: <Building2 className="w-4 h-4" /> },
  { id: 'diplomacy', label: 'دیپلماسی و پیمان مخفی', icon: <Handshake className="w-4 h-4" /> },
  { id: 'online', label: 'سرورهای آنلاین', icon: <Wifi className="w-4 h-4" /> },
  { id: 'store', label: 'فروشگاه و نصب اپ', icon: <ShoppingBag className="w-4 h-4" /> },
  { id: 'shortcuts', label: 'کلیدهای میانبر', icon: <Keyboard className="w-4 h-4" /> },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<TutorialTab>('basics');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 text-right">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded bg-[#081120] border border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#0b172c]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="font-display text-2xl font-normal text-white leading-none">
                دایرةالمعارف و آموزش کامل اطلس نبرد
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                راهنمای جامع تمامی قوانین، تاکتیک‌ها، نیروها، سرور آنلاین و امکانات بازی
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

        {/* Body */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Sidebar Tabs */}
          <nav className="md:w-56 shrink-0 border-b md:border-b-0 md:border-l border-slate-800 bg-[#060d19] p-2 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto no-scrollbar">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-sm text-xs font-bold whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? 'bg-sky-600/25 border border-sky-500/60 text-sky-200'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </nav>

          {/* Content Pane */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 tactical-scroll text-sm leading-relaxed text-slate-200">
            {tab === 'basics' && (
              <>
                <h3 className="text-lg font-bold text-white">۱. آشنایی با نقشه واقعی و کنترل‌ها</h3>
                <p className="text-slate-300 text-xs leading-6">
                  اطلس نبرد بر اساس داده‌های دقیق جغرافیایی <strong>Natural Earth 50m</strong> ساخته شده است. تمام کشورها، نام اقیانوس‌ها، دریاها، خلیج‌ها، تنگه‌ها (مثل تنگه هرمز، خلیج فارس و دریای خزر)، صدها شهر واقعی جهان و مرزهای مشترک جنگی کاملاً واقعی هستند.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded bg-slate-900/90 border border-slate-800 p-3 space-y-1">
                    <div className="font-bold text-sky-300">نمای دور (جهانی)</div>
                    <p className="text-slate-400">نمایش مرزهای ملی کشورها، نام کشورها با فونت درشت و خطوط قرمز/نارنجی درخشان روی جبهه‌های فعال جنگ.</p>
                  </div>
                  <div className="rounded bg-slate-900/90 border border-slate-800 p-3 space-y-1">
                    <div className="font-bold text-amber-300">نمای میانی (منطقه‌ای)</div>
                    <p className="text-slate-400">تفکیک استان‌ها و ایالت‌ها (مثلاً ۹ استان واقعی ایران)، نقطه وضعیت تدارکات و نوار پیشرفت اشغال.</p>
                  </div>
                  <div className="rounded bg-slate-900/90 border border-slate-800 p-3 space-y-1">
                    <div className="font-bold text-emerald-300">نمای نزدیک (تاکتیکی)</div>
                    <p className="text-slate-400">آیکون پایتخت (ستاره)، دژ (لوزی)، بندر (دایره آبی)، صنعت (مربع نارنجی) و شمارشگر زنده تعداد نیروهای پادگان.</p>
                  </div>
                </div>
                <div className="rounded bg-slate-900/80 border border-slate-800 p-3.5 text-xs space-y-1.5">
                  <div className="font-bold text-white">حالت‌های نمایش نقشه (نوار بالا):</div>
                  <ul className="list-disc pr-5 space-y-1 text-slate-300">
                    <li><strong>سیاسی:</strong> رنگ اختصاصی هر کشور و مناطق اشغالی (استان اشغالی حاشیه سفید می‌گیرد).</li>
                    <li><strong>تدارکات:</strong> سبز (متصل)، زرد (تدارکات ضعیف)، قرمز هاشورخورده (محاصره‌شده).</li>
                    <li><strong>استحکامات:</strong> میزان سطح دژ دفاعی هر استان از ۰ تا ۵.</li>
                    <li><strong>اقتصاد:</strong> مناطق ثروتمند، صنعتی و نفت‌خیز با رنگ طلایی و سبز.</li>
                    <li><strong>اقلیم:</strong> کوهستان، بیابان، شهری، دشت، جنگل و ساحلی.</li>
                  </ul>
                </div>
              </>
            )}

            {tab === 'conquest' && (
              <>
                <h3 className="text-lg font-bold text-white">۲. فتح استان‌به‌استان و شرط تسلیم</h3>
                <p className="text-xs text-slate-300 leading-6">
                  برخلاف بازی‌های ساده که با یک حمله کل کشور فتح می‌شود، در اینجا هر استان، شهر و پایگاه مستقل دفاع، محاصره، بمباران و اشغال می‌شود.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded bg-slate-900/90 border border-slate-800 p-3.5 space-y-1.5">
                    <div className="font-bold text-amber-300">اشغال جزئی (Partial Occupation)</div>
                    <p className="text-slate-300">وقتی به یک استان مرزی حمله می‌کنید و پیروز می‌شوید، فقط همان استان به رنگ شما درمی‌آید و بقیه کشور دشمن به جنگ ادامه می‌دهد.</p>
                  </div>
                  <div className="rounded bg-slate-900/90 border border-slate-800 p-3.5 space-y-1.5">
                    <div className="font-bold text-sky-300">امتیاز پیروزی (VP)</div>
                    <p className="text-slate-300">پایتخت‌ها و شهرهای بزرگ بیشترین امتیاز پیروزی را دارند. با سقوط پایتخت و بخش عمده شهرهای کلیدی دشمن، پنجره تسلیم باز می‌شود.</p>
                  </div>
                </div>
                <div className="rounded bg-slate-900/90 border border-emerald-500/30 p-3.5 text-xs space-y-1.5">
                  <div className="font-bold text-emerald-300">۳ انتخاب در زمان تسلیم دشمن:</div>
                  <ol className="list-decimal pr-5 space-y-1 text-slate-300">
                    <li><strong>ضمیمه‌سازی کامل:</strong> تمام استان‌های باقی‌مانده دشمن فوراً به خاک شما اضافه می‌شوند (تنش جهانی افزایش می‌یابد).</li>
                    <li><strong>دولت دست‌نشانده:</strong> کشور شکست‌خورده به‌عنوان تابع وفادار شما باقی می‌ماند.</li>
                    <li><strong>قرارداد صلح و غرامت:</strong> فقط استان‌های فتح‌شده را نگه می‌دارید + ۲۲۰ دلار غرامت جنگی دریافت می‌کنید.</li>
                  </ol>
                </div>
              </>
            )}

            {tab === 'supply' && (
              <>
                <h3 className="text-lg font-bold text-white">۳. خطوط تدارکات و تاکتیک محاصره</h3>
                <p className="text-xs text-slate-300 leading-6">
                  در پایان هر هفته (نوبت)، موتور تدارکات با الگوریتم جستجوی گراف (BFS) اتصال تمام استان‌های شما را به <strong>پایتخت</strong> یا <strong>بنادر متصل به دریا</strong> بررسی می‌کند.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded bg-emerald-950/35 border border-emerald-500/40 p-3">
                    <div className="font-bold text-emerald-300">متصل (Supplied)</div>
                    <p className="text-slate-300 mt-1">۱۰۰٪ قدرت رزمی، امکان جذب نیروی جدید و بازسازی روحیه.</p>
                  </div>
                  <div className="rounded bg-amber-950/35 border border-amber-500/40 p-3">
                    <div className="font-bold text-amber-300">ضعیف (Low Supply)</div>
                    <p className="text-slate-300 mt-1">فاصله زیاد از پایتخت یا انبار تدارکات. با ساخت <strong>مرکز تدارکات</strong> آن را برطرف کنید.</p>
                  </div>
                  <div className="rounded bg-red-950/40 border border-red-500/50 p-3">
                    <div className="font-bold text-red-300">محاصره‌شده (Encircled)</div>
                    <p className="text-slate-300 mt-1">هاشور قرمز مورب! کاهش شدید قدرت دفاعی، عدم امکان استخدام نیرو و تلفات هفتگی بر اثر فرسایش.</p>
                  </div>
                </div>
                <p className="text-xs text-slate-400">
                  <strong>نکته حرفه‌ای:</strong> قبل از حمله به یک شهر پرجمعیت یا کوهستانی، مسیرهای پشت سر آن را قطع کنید تا محاصره شود و با نصف تلفات آن را فتح کنید!
                </p>
                <div className="rounded bg-lime-950/25 border border-lime-700/45 p-3.5 text-xs space-y-1.5">
                  <div className="font-bold text-lime-300">غذا و کشاورزی (منبع حیاتی ارتش)</div>
                  <p className="text-slate-300 leading-6">
                    هر استان بر اساس اقلیم (دشت بیشترین تولید، بیابان و کوهستان کمترین تولید)، جمعیت و زیرساخت، هفتگی غذا تولید می‌کند. تمام یگان‌های نظامی شما نیز هر هفته غذا مصرف می‌کنند. اگر ذخیره غذا به صفر برسد، ارتش دچار قحطی، کاهش ثبات و فرسایش نیرو می‌شود.
                  </p>
                </div>
              </>
            )}

            {tab === 'combat' && (
              <>
                <h3 className="text-lg font-bold text-white">۴. انواع یگان‌ها و نبرد ترکیبی</h3>
                <p className="text-xs text-slate-300">
                  پیش از هر حمله، پنجره <strong>پیش‌بینی نبرد</strong> باز می‌شود. می‌توانید با انتخاب هم‌زمان چند استان هم‌مرز، از <strong>مزیت جناح‌گیری (Flanking Bonus)</strong> استفاده کنید!
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-900 text-slate-300 border-b border-slate-700">
                        <th className="p-2 text-right">یگان</th>
                        <th className="p-2 text-center">حمله / دفاع</th>
                        <th className="p-2 text-center">هزینه (دلار/نفر/نفت)</th>
                        <th className="p-2 text-right">نقطه قوت</th>
                        <th className="p-2 text-right">نقطه ضعف</th>
                      </tr>
                    </thead>
                    <tbody>
                      {UNIT_ORDER.map((uid) => {
                        const u = UNIT_SPECS[uid];
                        return (
                          <tr key={uid} className="border-b border-slate-800/80 hover:bg-slate-900/50">
                            <td className="p-2 font-bold text-white whitespace-nowrap">{u.name}</td>
                            <td className="p-2 text-center font-mono-num text-amber-300">{u.attack} / {u.defense}</td>
                            <td className="p-2 text-center font-mono-num text-slate-300">{u.costMoney} / {u.costManpower} / {u.costOil}</td>
                            <td className="p-2 text-emerald-300">{u.strengths}</td>
                            <td className="p-2 text-red-300">{u.weaknesses}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="rounded bg-slate-900/80 border border-slate-800 p-3 text-xs space-y-1">
                  <div className="font-bold text-sky-300">عملیات‌های ویژه:</div>
                  <ul className="list-disc pr-5 text-slate-300 space-y-1">
                    <li><strong>گلوله‌باران توپخانه:</strong> بدون تلفات نیرو، سطح دژ و پادگان دشمن را می‌کوبد.</li>
                    <li><strong>حمله هوایی:</strong> بمباران دوربرد از پایگاه هوایی برای تخریب دژ و تدارکات.</li>
                    <li><strong>تهاجم آبی‌خاکی:</strong> حمله دریایی از بنادر خودی به بنادر دشمن متصل به مسیر دریایی.</li>
                    <li><strong>فرود چتربازان:</strong> پرش پشت خطوط دشمن روی شهرهای ضعیف در برد هوایی.</li>
                  </ul>
                </div>
              </>
            )}

            {tab === 'terrain' && (
              <>
                <h3 className="text-lg font-bold text-white">۵. اقلیم و ساختمان‌های استراتژیک</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  {(Object.keys(TERRAIN_META) as TerrainType[]).map((tk) => {
                    const t = TERRAIN_META[tk];
                    return (
                      <div key={tk} className="rounded bg-slate-900/90 border border-slate-800 p-3 space-y-1">
                        <div className="flex items-center gap-2 font-bold text-white">
                          <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: t.color }} />
                          {t.label}
                        </div>
                        <div className="text-slate-400">
                          پاداش دفاعی: <strong className="text-emerald-300 font-mono-num">+{Math.round(t.defenseBonus * 100)}%</strong>
                        </div>
                        <div className="text-slate-400">ضریب سرعت حرکت: <strong className="text-slate-200 font-mono-num">×{t.movementSpeed}</strong></div>
                      </div>
                    );
                  })}
                </div>

                <h4 className="text-sm font-bold text-white pt-2">ساختمان‌های قابل ارتقا در هر استان (تا سطح ۵):</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {(Object.keys(BUILDING_SPECS) as BuildingType[]).map((bk) => {
                    const b = BUILDING_SPECS[bk];
                    return (
                      <div key={bk} className="rounded bg-slate-900/80 border border-slate-800 p-3 flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-amber-300">{b.name}</div>
                          <div className="text-slate-400 mt-0.5">{b.shortDesc}</div>
                        </div>
                        <span className="shrink-0 font-mono-num text-[11px] text-slate-300">پایه {b.baseCost}$</span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {tab === 'diplomacy' && (
              <>
                <h3 className="text-lg font-bold text-white">۶. دیپلماسی آشکار و پیمان‌های مخفی</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded bg-slate-900/90 border border-slate-800 p-3.5 space-y-1.5">
                    <div className="font-bold text-sky-300">دیپلماسی آشکار</div>
                    <ul className="list-disc pr-5 text-slate-300 space-y-1">
                      <li><strong>اعلام جنگ / آتش‌بس:</strong> شروع یا پایان رسمی درگیری با کشور دیگر.</li>
                      <li><strong>اتحاد نظامی:</strong> اشتراک خطوط تدارکات و کمک امنیتی متقابل.</li>
                      <li><strong>عدم تجاوز:</strong> تضمین آتش‌بس موقت برای تمرکز روی جبهه دیگر.</li>
                      <li><strong>کمک مالی ($60):</strong> افزایش ۲۵ امتیاز رابطه دیپلماتیک.</li>
                      <li><strong>تابعیت:</strong> اگر ارتش شما بسیار قوی‌تر باشد می‌توانید کشور ضعیف‌تر را تابع کنید.</li>
                    </ul>
                  </div>
                  <div className="rounded bg-amber-950/25 border border-amber-500/35 p-3.5 space-y-1.5">
                    <div className="font-bold text-amber-300">پیمان‌های مخفی (محرمانه)</div>
                    <p className="text-slate-300">فقط دو طرف قرارداد آن را می‌بینند! در حالت چندنفره نوبتی (Hotseat) و سرور آنلاین، این اسناد کاملاً مخفی می‌مانند.</p>
                    <ul className="list-disc pr-5 text-slate-300 space-y-1">
                      <li><strong>تقسیم غنایم جنگ:</strong> +۱۲٪ قدرت حمله مشترک علیه کشور هدف!</li>
                      <li><strong>اشتراک اطلاعات:</strong> دیدن تعداد واقعی پادگان متحد مخفی حتی با مه جنگ.</li>
                      <li><strong>کمک مالی مخفی:</strong> انتقال مخفیانه دلار یا نفت در هر هفته.</li>
                      <li><strong>افشاگری / نقض:</strong> می‌توانید پیمان را لو بدهید و تنش جهانی را بالا ببرید.</li>
                    </ul>
                  </div>
                </div>
              </>
            )}

            {tab === 'online' && (
              <>
                <h3 className="text-lg font-bold text-white">۷. سرورهای آنلاین و بازی مجازی</h3>
                <p className="text-xs text-slate-300 leading-6">
                  با اتصال به اینترنت می‌توانید از بخش <strong>«سرورهای آنلاین»</strong> با حساب گوگل وارد شوید و هم‌زمان با دوستان یا بازیکنان دیگر در اتاق‌های اختصاصی بازی کنید.
                </p>
                <ol className="list-decimal pr-5 space-y-2 text-xs text-slate-300">
                  <li>در <strong>بازی آفلاین (تک‌نفره)</strong>: هنگام شروع، تمام کشورها روی نقشه خالی هستند. روی هر کشوری کلیک کنید تا آمار نظامی، غذایی، جمعیت و اقتصاد آن نمایش داده شود؛ پس از پذیرش، بقیه کشورها توسط هوش مصنوعی فعال می‌شوند.</li>
                  <li>در <strong>سرورهای آنلاین</strong>: همه کشورها خالی می‌مانند و فقط کشورهایی که بازیکنان واقعی آن‌ها را انتخاب و تأیید کنند رنگی می‌شوند. هیچ دو بازیکنی نمی‌توانند یک کشور را هم‌زمان تصاحب کنند.</li>
                  <li>یک سرور آماده (خاورمیانه / اروپا / جهانی) را انتخاب کنید یا یک اتاق جدید با نام، سناریو و ظرفیت ۲ تا ۴ نفره بسازید.</li>
                  <li>کد ۶ کاراکتری اتاق را برای دوستان خود بفرستید تا دقیقاً به همان اتاق ملحق شوند.</li>
                  <li>با شروع میزبان، تمام حرکات (فتح استان‌ها، اعلام جنگ، پایان نوبت و چت درون‌اتاق) به‌صورت زنده روی سرور Firebase همگام‌سازی می‌شوند.</li>
                  <li>اگر اینترنت قطع شود، بازی به حالت آفلاین می‌رود و همچنان می‌توانید تک‌نفره یا نوبتی (Hotseat) بازی کنید.</li>
                </ol>
              </>
            )}

            {tab === 'store' && (
              <>
                <h3 className="text-lg font-bold text-white">۸. فروشگاه درون‌برنامه‌ای و نصب اندروید</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded bg-slate-900/90 border border-slate-800 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-amber-300">
                      <Shield className="w-4 h-4" /> فروشگاه الماس و VIP
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      با اولین ورود با گوگل، <strong>۱۰۰ الماس هدیه</strong> می‌گیرید. می‌توانید پوسته‌های مرزی طلایی، یاقوتی و زمردی، بسته تدارکات فوری و عضویت VIP را تهیه کنید. تمام خریدها روی سرور ذخیره می‌شوند (فعلاً در حالت آزمایشی بدون کسر مبلغ واقعی).
                    </p>
                  </div>
                  <div className="rounded bg-slate-900/90 border border-emerald-500/35 p-3.5 space-y-1.5">
                    <div className="font-bold text-emerald-300">نصب مثل اپ اندروید (PWA) و ساخت APK</div>
                    <p className="text-slate-300 leading-relaxed">
                      در مرورگر کروم گوشی، دکمه <strong>«نصب روی گوشی»</strong> یا گزینه <strong>Add to Home Screen</strong> را بزنید تا اپ با آیکون اختصاصی، تمام‌صفحه و آفلاین نصب شود. برای ساخت فایل باینری <span className="font-mono-num">.apk</span> می‌توانید لینک بازی را در ابزارهای رسمی <strong>PWABuilder</strong> یا <strong>Bubblewrap</strong> قرار دهید.
                    </p>
                  </div>
                </div>
              </>
            )}

            {tab === 'shortcuts' && (
              <>
                <h3 className="text-lg font-bold text-white">۹. کلیدهای میانبر و کنترل سریع</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {[
                    ['درگ ماوس / لمس', 'جابه‌جایی آزاد روی نقشه جهان'],
                    ['اسکرول ماوس / نیشگون لمسی', 'زوم سه‌سطحی (جهانی / استانی / تاکتیکی)'],
                    ['Space', 'توقف یا ادامه خودکار در حالت تک‌نفره'],
                    ['Enter', 'شروع کارزار یا عبور از پرده نوبت'],
                    ['Escape', 'لغو دستور حمله و بستن پنجره‌ها'],
                    ['دکمه + / - / هدف', 'بزرگ‌نمایی و بازگشت سریع به پایتخت'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-2 rounded bg-slate-900/85 border border-slate-800 px-3 py-2">
                      <span className="text-slate-300">{v}</span>
                      <kbd className="px-2 py-0.5 rounded-sm bg-slate-800 border border-slate-700 font-mono-num text-[11px] text-sky-300">
                        {k}
                      </kbd>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

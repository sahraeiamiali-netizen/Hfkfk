export type StoreProductKind = 'gem_pack' | 'bundle' | 'cosmetic' | 'boost';
export type BorderThemeId = 'default' | 'gold' | 'crimson' | 'emerald';

export interface StoreProduct {
  id: string;
  title: string;
  subtitle: string;
  kind: StoreProductKind;
  priceLabel: string;
  gemPrice?: number; // If purchasable using in-game gems
  gemsGranted: number;
  grantsVip?: boolean;
  borderTheme?: BorderThemeId;
  badge?: string;
}

export const STORE_PRODUCTS: StoreProduct[] = [
  {
    id: 'gems_250',
    title: 'کیسه الماس (۲۵۰ عدد)',
    subtitle: 'اعتبار سریع برای خرید پک‌های فرماندهی و تقویت تدارکات آنلاین',
    kind: 'gem_pack',
    priceLabel: '۴۹٬۰۰۰ تومان (آزمایشی)',
    gemsGranted: 250,
    badge: 'محبوب',
  },
  {
    id: 'gems_800',
    title: 'صندوق جنگ (۸۰۰ الماس)',
    subtitle: 'به‌صرفه‌ترین بسته الماس با ۲۵٪ اعتبار هدیه برای رقابت در سرورها',
    kind: 'gem_pack',
    priceLabel: '۱۲۹٬۰۰۰ تومان (آزمایشی)',
    gemsGranted: 800,
    badge: 'پرفروش',
  },
  {
    id: 'gems_2000',
    title: 'خزانه امپراتوری (۲٬۰۰۰ الماس)',
    subtitle: 'ذخیره کامل برای بازکردن تمام پوسته‌ها و بسته‌های استراتژیک',
    kind: 'gem_pack',
    priceLabel: '۲۶۹٬۰۰۰ تومان (آزمایشی)',
    gemsGranted: 2000,
    badge: 'ارزش عالی',
  },
  {
    id: 'general_vip',
    title: 'عضویت ژنرال VIP',
    subtitle: 'نشان طلایی فرمانده در سرورهای آنلاین + ۵۰۰ الماس هدیه + پوسته طلایی',
    kind: 'bundle',
    priceLabel: '۱۷۹٬۰۰۰ تومان (آزمایشی)',
    gemsGranted: 500,
    grantsVip: true,
    borderTheme: 'gold',
    badge: 'ویژه',
  },
  {
    id: 'border_gold',
    title: 'پوسته مرزهای طلایی',
    subtitle: 'درخشش طلایی روی مرز کشور و استان‌های فتح‌شده شما در نقشه واقعی',
    kind: 'cosmetic',
    priceLabel: '۱۸۰ الماس',
    gemPrice: 180,
    gemsGranted: 0,
    borderTheme: 'gold',
  },
  {
    id: 'border_crimson',
    title: 'پوسته مرزهای یاقوتی',
    subtitle: 'خطوط تهاجمی سرخ‌یاقوتی برای نمایش قدرت نظامی در نبردهای چندنفره',
    kind: 'cosmetic',
    priceLabel: '۱۵۰ الماس',
    gemPrice: 150,
    gemsGranted: 0,
    borderTheme: 'crimson',
  },
  {
    id: 'border_emerald',
    title: 'پوسته مرزهای زمردی',
    subtitle: 'حاشیه زمردین فرماندهی خاورمیانه روی نقشه جهانی',
    kind: 'cosmetic',
    priceLabel: '۱۵۰ الماس',
    gemPrice: 150,
    gemsGranted: 0,
    borderTheme: 'emerald',
  },
  {
    id: 'supply_drop',
    title: 'بسته تدارکات فوری',
    subtitle: 'ارسال فوری بودجه (+۲۰۰ خزانه) و سوخت (+۱۲۰ نفت) در اتاق یا کارزار فعال',
    kind: 'boost',
    priceLabel: '۶۰ الماس',
    gemPrice: 60,
    gemsGranted: 0,
  },
];

export const BORDER_THEME_COLORS: Record<BorderThemeId, { label: string; stroke: string; glow: string }> = {
  default: { label: 'پیش‌فرض نقره‌ای', stroke: 'rgba(241, 245, 249, 0.56)', glow: 'rgba(56, 189, 248, 0.14)' },
  gold: { label: 'طلایی سلطنتی', stroke: 'rgba(250, 204, 21, 0.92)', glow: 'rgba(234, 179, 8, 0.34)' },
  crimson: { label: 'یاقوتی جنگی', stroke: 'rgba(248, 113, 113, 0.92)', glow: 'rgba(239, 68, 68, 0.32)' },
  emerald: { label: 'زمردین ویژه', stroke: 'rgba(52, 211, 153, 0.92)', glow: 'rgba(16, 185, 129, 0.32)' },
};

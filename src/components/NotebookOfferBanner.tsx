import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { BookOpen, Sparkles, Flame, CheckCircle2, ArrowLeft, Paintbrush, Layers } from "lucide-react";
import { useNotebookOffer } from "../hooks/useNotebookOffer";
import { NotebookCountdownTimer } from "./NotebookCountdownTimer";
import { cn } from "../lib/utils";

interface NotebookOfferBannerProps {
  className?: string;
  compact?: boolean;
}

export function NotebookOfferBanner({ className = "", compact = false }: NotebookOfferBannerProps) {
  const { isActive, prices, minQuantity } = useNotebookOffer();

  if (!isActive) return null;

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1c1917] via-[#292524] to-[#0c0a09] text-white shadow-2xl border border-orange-500/30 p-5 sm:p-7 md:p-9",
        className
      )}
      dir="rtl"
    >
      {/* Background ambient lighting effects */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-orange-600/20 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-amber-500/15 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

      {/* Floating subtle badges row */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/20 border border-orange-500/40 text-orange-400 text-xs sm:text-sm font-black tracking-wide shadow-sm">
          <Flame className="w-4 h-4 text-orange-500 animate-bounce shrink-0" />
          <span>عرض خاص ومحدود على النوت بوك فقط! 🔥</span>
        </div>

        <div className="inline-flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs text-amber-300 font-bold bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/30">
            <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>الحد الأدنى لتفعيل العرض: {minQuantity} نوت بوك ✌️</span>
          </div>

          <div className="hidden sm:inline-flex items-center gap-1.5 text-xs text-emerald-300 font-semibold bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>توفير حتى 25 ج للقطعة</span>
          </div>
        </div>
      </div>

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left/Main content */}
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-brand font-black text-white leading-tight">
              🔥 استنى كده… الأسعار نزلت جامد! 🔥
            </h2>
            <p className="text-orange-300 text-xs sm:text-sm font-bold flex items-center gap-1.5 pt-1">
              <span className="bg-orange-500/30 text-orange-300 px-2 py-0.5 rounded-md border border-orange-500/40">شرط العرض:</span>
              <span>سعر الخصم يطبق تلقائياً عند طلب {minQuantity} نوت بوك أو أكثر! 👀❤️</span>
            </p>
          </div>

          <p className="text-gray-300 text-sm sm:text-base leading-relaxed font-medium">
            لو كنت مستني تعمل نوت بوك بتصميمك المفضل، فـ دي فرصتك.. اطلب أي نوت بوك (أو اتنين بأشكال مختلفة) وخدهم بأسعار العرض المخفضة:
          </p>

          {/* Pricing cards grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            {/* 25 Sheets Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-white/10 to-white/5 border border-white/15 p-4 hover:border-orange-400/50 transition-all shadow-lg">
              <div className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                وفر {prices.sheets25.savings} ج.م 💸
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xl">📓</span>
                <div>
                  <h4 className="text-sm font-bold text-white">نوت بوك 25 ورقة</h4>
                  <span className="text-[10px] text-gray-400 font-medium">(عند طلب 2+)</span>
                </div>
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-xs sm:text-sm text-gray-400 line-through font-mono">
                  {prices.sheets25.original} جنيه ❌
                </span>
                <span className="text-2xl font-black text-orange-400 font-sans">
                  {prices.sheets25.promo} جنيه
                </span>
                <span className="text-xs text-orange-300 font-bold">بس! 🔥</span>
              </div>
            </div>

            {/* 50 Sheets Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-orange-500/15 to-orange-500/5 border border-orange-500/30 p-4 hover:border-orange-400 transition-all shadow-lg">
              <div className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-emerald-500/30 border border-emerald-500/50 text-emerald-200 text-[10px] font-bold">
                وفر {prices.sheets50.savings} ج.م 😮💨🔥
              </div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xl">📔</span>
                <div>
                  <h4 className="text-sm font-bold text-white">نوت بوك 50 ورقة</h4>
                  <span className="text-[10px] text-gray-400 font-medium">(عند طلب 2+)</span>
                </div>
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-xs sm:text-sm text-gray-400 line-through font-mono">
                  {prices.sheets50.original} جنيه ❌
                </span>
                <span className="text-2xl font-black text-amber-400 font-sans">
                  {prices.sheets50.promo} جنيه
                </span>
                <span className="text-xs text-amber-300 font-bold">بس! 🔥</span>
              </div>
            </div>
          </div>

          {/* Value propositions & rules */}
          <div className="pt-2 space-y-1.5 text-xs sm:text-sm text-gray-300">
            <div className="font-bold text-white text-xs sm:text-sm mb-1">والأحلى؟ 😏</div>
            <div className="flex items-center gap-2">
              <span className="text-amber-400">✨</span>
              <span>تقدر تنوّع: اختار تصميمين مختلفين من المتجر ويتحسبلك العرض عادي!</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-pink-400">🎨</span>
              <span>أو ابعتلنا التصميم اللي نفسك فيه وإحنا نعملهولك مخصوص</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-blue-400">📚</span>
              <span>نوت بوك عملية ومثالية للشغل، الدراسة، أو حتى للـ daily notes</span>
            </div>
          </div>
        </div>

        {/* Right side: Countdown Timer & CTA Box */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-black/50 border border-orange-500/30 rounded-2xl p-4 sm:p-5 backdrop-blur-md space-y-4">
            <NotebookCountdownTimer variant="card" showTitle={true} />

            <div className="p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-center space-y-1">
              <p className="text-xs font-bold text-orange-300">
                ✌️ اطلب 2 نوت بوك أو أكثر للاستفادة بالسعر المخفض
              </p>
              <p className="text-[10px] text-gray-400 leading-relaxed">
                ⚠️ بعد انتهاء العداد العرض هيتقفل والأسعار هترجع لسعرها الأصلي (50 و 70 ج).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Link
                to="/shop?category=notebooks"
                className="flex-1 px-5 py-3 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-black text-xs sm:text-sm hover:from-orange-600 hover:to-amber-600 transition-all flex items-center justify-center gap-2 shadow-lg shadow-orange-500/25 active:scale-98"
              >
                <BookOpen className="w-4 h-4" />
                <span>تصفح النوت بوك (اطلب 2+)</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>

              <a
                href="https://wa.me/201018866315?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%B7%D9%84%D8%A8%202%20%D9%86%D9%88%D8%AA%20%D8%A8%D9%88%D9%83%20%D8%A8%D8%AA%D8%B5%D9%85%D9%8A%D9%85%20%D8%AE%D8%A7%D8%B5%20%D8%B6%D9%85%D9%86%20%D8%B9%D8%B1%D8%B6%20%D8%A7%D9%84%D8%A3%D8%B3%D8%A8%D9%88%D8%B9%20%D8%A7%D9%84%D9%85%D8%AE%D9%81%D8%B6!"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 active:scale-98 text-center"
              >
                <Paintbrush className="w-4 h-4 text-amber-300" />
                <span>طلب تصميم خاص</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

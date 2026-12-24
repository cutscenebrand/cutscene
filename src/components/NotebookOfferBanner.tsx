import { Link } from "react-router-dom";
import { ArrowLeft, Paintbrush } from "lucide-react";
import { useNotebookOffer } from "../hooks/useNotebookOffer";
import { NotebookCountdownTimer } from "./NotebookCountdownTimer";
import { cn } from "../lib/utils";

const CUSTOM_ORDER = "https://wa.me/201018866315?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%B7%D9%84%D8%A8%202%20%D9%86%D9%88%D8%AA%20%D8%A8%D9%88%D9%83%20%D8%A8%D8%AA%D8%B5%D9%85%D9%8A%D9%85%20%D8%AE%D8%A7%D8%B5%20%D8%B6%D9%85%D9%86%20%D8%B9%D8%B1%D8%B6%20%D8%A7%D9%84%D8%A3%D8%B3%D8%A8%D9%88%D8%B9%20%D8%A7%D9%84%D9%85%D8%AE%D9%81%D8%B6!";

export function NotebookOfferBanner({ className = "" }: { className?: string }) {
  const { isActive, prices, minQuantity } = useNotebookOffer();
  if (!isActive) return null;

  const price = (name: string, p: { promo: number; original: number; savings: number }) => (
    <div className="rounded-2xl bg-white/10 p-5">
      <h3 className="text-base font-bold">{name}</h3>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
        <span className="text-4xl font-black tabular-nums">{p.promo} <span className="text-base">جنيه</span></span>
        <s className="text-base text-white/70">{p.original}</s>
      </p>
      <p className="mt-2 text-sm font-bold text-brand-light">وفر {p.savings} ج.م في القطعة</p>
    </div>
  );

  return (
    <section dir="rtl" className={cn("grid gap-8 rounded-[1.75rem] bg-brand-dark p-6 text-white md:rounded-[2.5rem] md:p-12 lg:grid-cols-[1.25fr_1fr] lg:gap-14", className)}>
      <div className="space-y-5">
        <h2 className="font-brand text-3xl font-black leading-snug md:text-4xl md:leading-snug">استنى كده، الأسعار نزلت جامد</h2>
        <p className="max-w-[38rem] text-base font-medium leading-relaxed text-white/85">لو كنت مستني تعمل نوت بوك بتصميمك المفضل، فدي فرصتك. اطلب {minQuantity} نوت بوك أو أكتر، حتى لو بأشكال مختلفة، والسعر المخفض يتطبق تلقائياً.</p>
        <div className="grid gap-3 sm:grid-cols-2">{price("نوت بوك 25 ورقة", prices.sheets25)}{price("نوت بوك 50 ورقة", prices.sheets50)}</div>
        <p className="text-sm font-medium leading-relaxed text-white/75">نفسك في تصميم معين؟ ابعتهولنا وإحنا نعملهولك مخصوص.</p>
      </div>
      <div className="flex flex-col justify-center gap-5">
        <NotebookCountdownTimer variant="card" showTitle={true} />
        <p className="text-sm font-medium leading-relaxed text-white/75">بعد انتهاء العداد العرض هيتقفل والأسعار هترجع لسعرها الأصلي ({prices.sheets25.original} و {prices.sheets50.original} ج).</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/shop?category=notebooks" className="film-button bg-brand-primary text-white hover:bg-white hover:text-brand-dark max-sm:w-full max-sm:justify-center">تصفح النوت بوك <ArrowLeft className="h-5 w-5" /></Link>
          <a href={CUSTOM_ORDER} target="_blank" rel="noreferrer" className="film-button bg-white/10 text-white hover:bg-white hover:text-brand-dark max-sm:w-full max-sm:justify-center">طلب تصميم خاص <Paintbrush className="h-5 w-5" /></a>
        </div>
      </div>
    </section>
  );
}

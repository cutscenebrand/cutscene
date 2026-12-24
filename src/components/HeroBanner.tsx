import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useSettings } from "../context/SettingsContext";
import { picture } from "../film/cast";
import { cn } from "../lib/utils";
import { Live, type LiveProps } from "../live/Live";
import { EidCountdown } from "./EidCountdown";

export const BOX_PICTURES = [picture("poster-godfather"), picture("poster-inception"), picture("poster-fightclub")];
const MAIN = "film-button justify-center bg-brand-primary text-white hover:bg-white hover:text-brand-dark";
const OTHER = "film-button justify-center bg-white/10 text-white hover:bg-white hover:text-brand-dark";

/** Words on the right, the thing itself on the left. */
function Banner({ title, highlight, text, live, background, children }: { title: string; highlight: string; text: ReactNode; live: Pick<LiveProps, "kind" | "pictures">; background?: string; children: ReactNode }) {
  return (
    <section dir="rtl" data-live-area className="relative mx-2 mt-4 overflow-hidden rounded-[1.75rem] bg-brand-dark text-white md:mx-0 md:mt-0 md:rounded-[2.5rem]">
      {background && <><img referrerPolicy="no-referrer" src={background} alt="" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-brand-dark/85" /></>}
      <div className="grid items-center md:min-h-[33rem] md:grid-cols-2">
        <Live {...live} className="order-first h-64 md:order-last md:h-[33rem]" />
        <div className="relative z-30 space-y-5 px-6 pb-9 md:space-y-7 md:py-14 md:pl-0 md:pr-14">
          <h1 className="font-brand text-3xl font-black leading-[1.3] md:text-5xl md:leading-[1.25]">{title} <span className="block text-brand-light">{highlight}</span></h1>
          <p className="max-w-[34rem] text-base font-medium leading-relaxed text-white/85 md:text-lg">{text}</p>
          {children}
        </div>
      </div>
    </section>
  );
}

export function HeroBanner() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const toProducts = () => document.getElementById("products-section")?.scrollIntoView({ behavior: "smooth" });

  if (settings.eid_offer_enabled) {
    return (
      <Banner title="كل المنتجات Pre-Order" highlight="واحصل على بوستر هدية مجاناً" live={{ kind: "poster", pictures: [picture("poster-godfather")] }}
        text={<>بمناسبة العيد السعيد، المتجر متاح بالكامل كـ حجز مسبق (Pre-Order) لضمان دقة التصنيع وعناية التفاصيل، ومع أي طلب ستحصل على <strong className="text-brand-light">بوستر هدية مجانية بالكامل</strong> تختاره بنفسك من السلة</>}>
        <div className="max-w-[22rem]"><EidCountdown size="md" /></div>
        <button onClick={toProducts} className={MAIN}>احجز هديتك وتصفح المعروض الآن</button>
      </Banner>
    );
  }

  if (settings.free_poster_offer_enabled) {
    return (
      <Banner title="اشتري أي أوردر" highlight="واختار بوسترك هدية" live={{ kind: "poster", pictures: [picture("poster-inception")] }}
        text={<>جمع كل المنتجات اللي بتتمناها في الكارت، وقبل ما تأكد الطلب <strong className="text-brand-light">هنخليك تختار بوستر ديكور هدية مجاناً</strong> من تشكيلتنا التحفة</>}>
        <button onClick={toProducts} className={MAIN}>تصفح المنتجات واكسب هديتك</button>
      </Banner>
    );
  }

  if (settings.vcr_game_enabled !== false) {
    return (
      <Banner title="العب، جاوب" highlight="واكسب خصومات حقيقية" live={{ kind: "cassette", pictures: [] }}
        text={<>جرب حظك مع لعبة CUTSCENE واكسب أكواد خصم فورية توصل لـ <strong className="text-brand-light">20%</strong> وشحن مجاني</>}>
        <div className="flex flex-wrap gap-3">
          <a href="https://cutscene.ai.studio/" target="_blank" rel="noopener noreferrer" className={cn(MAIN, "max-sm:w-full")}>جرب حظك دلوقتي <ArrowLeft className="h-5 w-5" /></a>
          <button onClick={toProducts} className={cn(OTHER, "max-sm:w-full")}>تصفح المنتجات</button>
        </div>
      </Banner>
    );
  }

  return (
    <Banner title="اختر البندل" highlight="المناسب لك" live={{ kind: "box", pictures: BOX_PICTURES }} background={settings.hero?.imageUrl}
      text={<>صمم حزمتك السينمائية بنفسك خطوة بخطوة (بوسترات + نوتبوك + استيكرات) واحصل على <strong className="text-brand-light">أعلى خصم وتوفير حصري</strong></>}>
      <div className="flex flex-wrap gap-3">
        <button onClick={() => navigate("/bundles")} className={cn(MAIN, "max-sm:w-full")}>تصفح واصنع البندل الخاص بك الآن</button>
        <button onClick={() => navigate("/create-your-sheet")} className={cn(OTHER, "max-sm:w-full")}>صمم شيت استيكراتك</button>
      </div>
      <p className="text-sm font-bold text-white/75">خصومات تجميع حصري، طباعة عالية الدقة، كروت وهدايا مجانية</p>
    </Banner>
  );
}

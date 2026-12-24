import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, Pencil, Scissors, Search, ShoppingCart, X } from "lucide-react";
import toast from "react-hot-toast";
import { CinematicLoader } from "../components/CinematicLoader";
import { BOX_PICTURES } from "../components/HeroBanner";
import { egp } from "../components/OrderItems";
import { StickerSheetThumbnail } from "../components/StickerSheetThumbnail";
import { BUNDLES_DATA, type BundleDefinition, NOTEBOOK_50_SHEETS_EXTRA } from "../constants/bundles";
import { useCart } from "../context/CartContext";
import { apiFetch } from "../lib/api";
import type { Kind } from "../lib/choices";
import { cn, getImageUrl } from "../lib/utils";
import { Cut } from "../live/Cut";
import { Live } from "../live/Live";
import { CreateYourSheet } from "./CreateYourSheet";

type StepType = BundleDefinition["steps"][number]["type"];
const PIECE: Record<StepType, string> = { poster_20_30: "بوستر 20 في 30 سم", poster_40_60: "بوستر كبير 40 في 60 سم", notebook: "نوت بوك A5", sticker_sheet_a5: "شيت استيكرات A5", sticker_sheet_a4: "شيت استيكرات A4" };
const FOR: Record<string, string> = { "starter-pack": "أول مرة تجرّب Cutscene، أو هدية بسيطة لحد بتحبه", "hero-pack": "حيطتك ومكتبك وحاجتك، كلهم من نفس العالم", "premium-pack": "الأوضة كلها تبقى فيلم، أو هدية ما تتنسيش" };
const MAIN = "film-button justify-center bg-brand-primary text-lg text-white hover:bg-brand-dark disabled:opacity-50";
const cutOf = (type: string): Kind => (type.startsWith("poster") ? "poster" : type === "notebook" ? "notebook" : "sticker");
const isSheet = (type: string) => type.startsWith("sticker_sheet"), pictureOf = (item: any) => item?.images?.main || item?.image || "";
const says = (product: any, ...words: string[]) => [product.title, ...(Array.isArray(product.genres) ? product.genres : [product.genres])].some((v) => words.some((w) => String(v || "").toLowerCase().includes(w)));
const forStep = (products: any[], type: string) => products.filter((p) => (type.startsWith("poster") ? p.isGallery || says({ genres: p.genres }, "poster") : !p.isGallery && says(p, "notebook", "نوت بوك", "نوتبوك")));

export function BundlesPage() {
  const [searchParams] = useSearchParams(), { addToCart } = useCart();
  const [products, setProducts] = useState<any[]>([]), [loading, setLoading] = useState(true), [activeBundle, setActiveBundle] = useState<BundleDefinition | null>(null), [at, setAt] = useState(0), [selectedItems, setSelectedItems] = useState<Record<string, any>>({}), [words, setWords] = useState(""), [sheets, setSheets] = useState("25 ورقة"), [making, setMaking] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const extra = sheets === "50 ورقة" ? NOTEBOOK_50_SHEETS_EXTRA : 0, dynamicBundlePrice = (activeBundle?.bundlePrice ?? 0) + extra;
  const step = activeBundle?.steps[at], chosen = step && selectedItems[step.id];

  const start = (bundle: BundleDefinition) => { setActiveBundle(bundle); setAt(0); setSelectedItems({}); setWords(""); setSheets("25 ورقة"); };
  const close = () => { setActiveBundle(null); setMaking(false); };
  const go = (to: number) => { setAt(to); setWords(""); body.current?.scrollTo({ top: 0 }); };

  useEffect(() => { apiFetch("/api/products").then((all: any) => setProducts(Array.isArray(all) ? all : all?.products || [])).catch(() => toast.error("المنتجات ما ظهرتش. حدّث الصفحة")).finally(() => setLoading(false)); }, []);
  useEffect(() => { const pack = BUNDLES_DATA.find((b) => b.id === searchParams.get("pack")); if (pack) start(pack); }, [searchParams]);
  const open = Boolean(activeBundle);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && (making ? setMaking(false) : close());
    document.body.style.overflow = "hidden"; window.addEventListener("keydown", key);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", key); };
  }, [open, making]);

  const handleAddBundleToCart = () => {
    if (!activeBundle) return;

    // Check if all steps are selected
    const unselectedStep = activeBundle.steps.find(s => !selectedItems[s.id]);
    if (unselectedStep) {
      toast.error(`لسه ${unselectedStep.titleAr}`);
      return;
    }

    // Build detailed structured bundle payload with images for cart, checkout, admin, and telegram
    const bundleItemsData = activeBundle.steps.map(step => {
      const item = selectedItems[step.id];
      const img = item ? (item.images?.main || item.image || item.imageUrl || "") : "";
      return {
        stepId: step.id,
        stepTitle: step.titleAr,
        sizeLabel: step.type === "notebook" ? `${step.sizeLabel} (${sheets})` : step.sizeLabel,
        title: item?.title || 'افتراضي',
        image: img,
        customTextData: item?.customTextData || null
      };
    });

    // Build readable summary lines for customText fallback
    const itemsSummary: string[] = activeBundle.steps.map(step => {
      const item = selectedItems[step.id];
      if (!item) return `• ${step.sizeLabel}: لم يتم الاختيار`;

      if (step.type === "notebook") {
        return `• ${step.sizeLabel}: ${item.title || 'نوتبوك'} (${sheets})`;
      }

      if (item.customTextData) {
        try {
          const parsed = JSON.parse(item.customTextData);
          const placements = parsed.placements || [];
          const stickerNames = placements.map((p: any) => p.title).filter(Boolean);
          const counts: Record<string, number> = {};
          stickerNames.forEach((name: string) => {
            counts[name] = (counts[name] || 0) + 1;
          });
          const formattedStickers = Object.entries(counts)
            .map(([name, count]) => (count > 1 ? `${name} (x${count})` : name))
            .join(' + ');

          return `• ${step.sizeLabel}: ${item.title || 'شيت استيكرات مخصص'} [الاستيكرات: ${formattedStickers || 'بدون استيكرات'}]`;
        } catch (e) {
          return `• ${step.sizeLabel}: ${item.title || 'شيت استيكرات مخصص'}`;
        }
      }

      return `• ${step.sizeLabel}: ${item.title || 'افتراضي'}`;
    });

    itemsSummary.push("• بطاقة شكراً بتصميم حصري (تأتي مجاناً)");
    itemsSummary.push("• QR Code محتوى حصري والـ Wallpapers داخل التغليف");

    const bundleCustomPayload = {
      isBundle: true,
      bundleId: activeBundle.id,
      bundleTitle: activeBundle.name,
      items: bundleItemsData,
      summaryText: `محتويات البندل المختارة بالتفصيل:\n${itemsSummary.join('\n')}`
    };

    const bundleItem = {
      productId: `bundle-${activeBundle.id}-${Date.now()}`,
      title: activeBundle.name,
      price: dynamicBundlePrice,
      size: `${activeBundle.steps.length} قطع`,
      quantity: 1,
      image: getImageUrl(selectedItems[activeBundle.steps[0].id]?.images?.main || selectedItems[activeBundle.steps[0].id]?.image || ""),
      customText: JSON.stringify(bundleCustomPayload)
    };

    addToCart(bundleItem);

    toast.success("البندل في السلة");

    close();
  };


  const shown = step && !isSheet(step.type) ? forStep(products, step.type).filter((p) => !words.trim() || says({ title: p.title, genres: [p.universe, p.movie, p.franchise] }, words.trim().toLowerCase())) : [];
  const first = (type: string, i: number) => { const all = forStep(products, type); return all.length ? pictureOf(all[(i * 5) % all.length]) : ""; };
  const sticker = (i: number) => { const all = products.filter((p) => says({ genres: p.genres }, "sticker", "استيكر")); return all.length ? pictureOf(all[(i * 3) % all.length]) : ""; };

  return (
    <div dir="rtl" className="space-y-10 py-4 text-right md:space-y-14 md:py-8">
      <section data-live-area className="relative overflow-hidden rounded-[2rem] bg-brand-light md:rounded-[2.5rem]">
        <div className="grid items-center md:grid-cols-2">
          <Live kind="box" pictures={BOX_PICTURES} className="h-60 md:order-last md:h-[26rem]" />
          <div className="relative z-30 px-6 pb-9 md:py-12 md:pr-14"><h1 className="font-brand text-4xl font-black leading-snug md:text-6xl md:leading-snug">بندل على <span className="block text-ink-700">ذوقك إنت</span></h1><p className="mt-4 max-w-lg text-lg font-medium leading-relaxed md:text-xl">اختار البندل، وبعدها اختار كل قطعة فيه بنفسك. ومع أي بندل كارت شكر، وكود جوه العلبة فيه خلفيات لموبايلك.</p></div>
        </div>
      </section>

      <ul className="grid gap-5 lg:grid-cols-3 lg:gap-6">
        {BUNDLES_DATA.map((bundle, n) => (
          <li key={bundle.id} className={cn("flex flex-col overflow-hidden rounded-[2rem]", bundle.isPopular ? "bg-brand-dark text-white" : "bg-brand-card")}>
            <div aria-hidden className="flex h-52 items-end justify-center gap-3 px-6 pt-8">{bundle.steps.map((s, i) => { const src = isSheet(s.type) ? sticker(n + 1) : first(s.type, n + i + 1); return <span key={s.id} className={cn("shrink", s.type === "poster_40_60" ? "h-full w-28" : s.type === "poster_20_30" ? "h-36 w-24" : s.type === "notebook" ? "h-32 w-22" : "h-28 w-20")}>{src && <Cut kind={cutOf(s.type)} picture={src} className="bg-transparent p-0" />}</span>; })}</div>
            <div className="flex flex-1 flex-col p-6 md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-brand text-3xl font-black">{bundle.name}</h2>{bundle.isPopular && <span className="rounded-full bg-brand-primary px-4 py-1.5 text-base font-bold text-white">الأكثر مبيعًا</span>}</div>
              <p className={cn("mt-2 text-lg font-medium leading-relaxed", bundle.isPopular ? "text-white/90" : "text-brand-dark/90")}>{FOR[bundle.id]}</p>
              <ul className="mt-5 space-y-2.5 text-lg font-bold">{[...bundle.steps.map((s) => PIECE[s.type]), "كارت شكر هدية"].map((piece) => <li key={piece} className="flex items-center gap-3"><Check className={cn("h-5 w-5 shrink-0", bundle.isPopular ? "text-brand-light" : "text-ink-700")} />{piece}</li>)}</ul>
              <div className="mt-auto pt-7"><p className="flex flex-wrap items-baseline gap-x-3"><span className="text-4xl font-black tabular-nums">{egp(bundle.bundlePrice)}</span><s className={cn("text-lg font-medium", bundle.isPopular ? "text-white/75" : "text-brand-dark/75")}>{egp(bundle.originalPrice)}</s></p><p className="mt-1 text-lg font-bold">هتوفر {egp(bundle.savings)}</p>
              <button onClick={() => start(bundle)} className={cn(MAIN, "mt-5 w-full", bundle.isPopular && "hover:bg-white hover:text-brand-dark")}>اختار القطع</button></div>
            </div>
          </li>
        ))}
      </ul>

      {activeBundle && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center md:items-center md:p-6">
          <div className="absolute inset-0 bg-brand-dark/75" onClick={close} />
          <div role="dialog" aria-modal="true" aria-label={activeBundle.name} className="relative flex h-dvh w-full max-w-5xl flex-col overflow-hidden bg-white md:h-[92dvh] md:rounded-[2rem]">
            <header className="border-b-2 border-brand-card px-4 pb-4 pt-4 md:px-8 md:pt-6">
              <div className="flex items-center justify-between gap-4"><h2 className="text-2xl font-black md:text-3xl">{step ? step.titleAr.replace(/^اختر/, "اختار").replace(/\s*\(.*\)/, "") : "بندلك جاهز"}</h2><button onClick={close} aria-label="اقفل" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-card transition-colors hover:bg-brand-light"><X className="h-5 w-5" /></button></div>
              <ol className="mt-4 flex gap-2">{activeBundle.steps.map((s, i) => <li key={s.id} className="flex-1"><button onClick={() => go(i)} aria-current={i === at ? "step" : undefined} disabled={i > 0 && !activeBundle.steps.slice(0, i).every((x) => selectedItems[x.id])} className="block w-full text-right"><span className={cn("block h-2 rounded-full", selectedItems[s.id] || i === at ? "bg-brand-primary" : "bg-brand-card")} /><span className={cn("mt-2 block truncate text-sm font-bold md:text-base", i !== at && "text-brand-dark/75")}>{PIECE[s.type]}</span></button></li>)}</ol>
            </header>

            <div ref={body} className="flex-1 overflow-y-auto px-4 py-5 md:px-8">
              {!step ? (
                <ul className="mx-auto max-w-2xl space-y-3">
                  {activeBundle.steps.map((s, i) => { const item = selectedItems[s.id]; return <li key={s.id} className="flex items-center gap-4 rounded-3xl bg-brand-card p-3 md:p-4"><span className="grid h-24 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-white">{item?.customTextData ? <StickerSheetThumbnail customText={item.customTextData} fallbackImage={item.image} size={s.type === "sticker_sheet_a4" ? "210x297mm" : "148x210mm"} className="h-full w-full" /> : <Cut kind={cutOf(s.type)} picture={pictureOf(item)} />}</span><div className="min-w-0 flex-1"><p className="text-base font-medium">{PIECE[s.type]}{s.type === "notebook" && `، ${sheets}`}</p><p className="truncate text-xl font-black">{item?.placementCount ? `${item.placementCount} استيكر` : <bdi>{item?.title}</bdi>}</p></div><button onClick={() => go(i)} aria-label={`غيّر ${PIECE[s.type]}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white transition-colors hover:bg-brand-light"><Pencil className="h-5 w-5" /></button></li>; })}
                  <li className="px-2 pt-2 text-lg font-medium">ومعاهم كارت شكر وكود الخلفيات، هدية مننا</li>
                </ul>
              ) : isSheet(step.type) ? (
                <div className="mx-auto grid min-h-full max-w-xl content-center justify-items-center gap-6 py-6 text-center">
                  <div className="grid h-72 w-52 place-items-center overflow-hidden rounded-xl bg-white shadow-xl ring-2 ring-brand-card">{chosen ? <StickerSheetThumbnail customText={chosen.customTextData} fallbackImage={chosen.image} size={step.type === "sticker_sheet_a4" ? "210x297mm" : "148x210mm"} className="h-full w-full" /> : <Scissors className="h-14 w-14 text-brand-primary" />}</div>
                  <p className="text-xl font-bold leading-relaxed">{chosen ? `شيتك فيه ${chosen.placementCount} استيكر` : "الشيت ده بتملاه إنت. اختار الاستيكرات وهتنزل على الورقة"}</p>
                  <button onClick={() => setMaking(true)} className={chosen ? "film-button bg-brand-card hover:bg-brand-light" : MAIN}>{chosen ? "غيّر الاستيكرات" : "املا الشيت"}</button>
                </div>
              ) : (
                <>
                  {step.type === "notebook" && <fieldset className="mb-6"><legend className="mb-3 text-xl font-black">عدد الورق</legend><div className="flex gap-2">{["25 ورقة", "50 ورقة"].map((many) => <button key={many} type="button" aria-pressed={sheets === many} onClick={() => setSheets(many)} className={cn("flex-1 rounded-2xl px-5 py-3 text-lg font-black transition-colors sm:flex-none", sheets === many ? "bg-brand-dark text-white" : "bg-brand-card hover:bg-brand-light")}>{many}{many !== "25 ورقة" && <span className="block text-base font-bold">+{NOTEBOOK_50_SHEETS_EXTRA} ج.م</span>}{many === "25 ورقة" && <span className="block text-base font-bold">في السعر</span>}</button>)}</div></fieldset>}
                  <label className="relative mb-5 block"><Search className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-dark/70" /><input type="search" value={words} onChange={(e) => setWords(e.target.value)} aria-label="دور على تصميم" placeholder="دور باسم الفيلم أو التصميم" className="order-field pr-12" /></label>
                  {loading ? <div className="grid place-items-center py-16"><CinematicLoader size="md" /></div> : !shown.length ? <p className="rounded-3xl bg-brand-card px-6 py-12 text-center text-lg font-bold">مفيش تصميم بالاسم ده</p>
                    : <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">{shown.map((product) => { const on = chosen?.id === product.id; return <li key={product.id}><button type="button" aria-pressed={on} onClick={() => setSelectedItems({ ...selectedItems, [step.id]: product })} className="group block w-full text-right"><span className={cn("relative block aspect-[2/3] overflow-hidden rounded-2xl bg-brand-card", on && "outline-4 outline-offset-2 outline-brand-primary")}><Cut kind={cutOf(step.type)} picture={pictureOf(product)} />{on && <span className="absolute left-2 top-2 grid h-10 w-10 place-items-center rounded-full bg-brand-primary text-white"><Check className="h-6 w-6" strokeWidth={3} /></span>}</span><bdi className="mt-2 block truncate text-base font-bold">{product.title}</bdi></button></li>; })}</ul>}
                </>
              )}
            </div>

            <footer className="flex items-center justify-between gap-3 border-t-2 border-brand-card px-4 py-4 md:px-8">
              <p className="shrink-0 whitespace-nowrap text-xl font-black tabular-nums md:text-2xl">{egp(dynamicBundlePrice)}</p>
              <div className="flex gap-2">{at > 0 && <button onClick={() => go(at - 1)} className="film-button bg-brand-card hover:bg-brand-light max-sm:px-4">رجوع</button>}{step ? <button disabled={!chosen} onClick={() => go(at + 1)} className={MAIN}>اللي بعده</button> : <button onClick={handleAddBundleToCart} className={cn(MAIN, "max-sm:px-4 max-sm:text-base")}><ShoppingCart className="h-5 w-5" /> حطه في السلة</button>}</div>
            </footer>
          </div>
        </div>
      )}

      {making && step && (
        <div role="dialog" aria-modal="true" aria-label="املا الشيت" className="fixed inset-0 z-[120] overflow-y-auto bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 pt-4 md:px-6"><h2 className="text-2xl font-black md:text-3xl">املا {PIECE[step.type]}</h2><button onClick={() => setMaking(false)} aria-label="ارجع للبندل" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-card transition-colors hover:bg-brand-light"><X className="h-5 w-5" /></button></div>
          <CreateYourSheet isBundleMode initialTargetSize={step.type === "sticker_sheet_a4" ? "A4" : "A5"} onConfirmForBundle={(sheet) => { setSelectedItems({ ...selectedItems, [step.id]: { id: `custom-sheet-${Date.now()}`, title: sheet.title, image: sheet.imageUrl, customTextData: sheet.customTextData, placementCount: sheet.placementCount, templateName: sheet.templateName } }); setMaking(false); }} />
        </div>
      )}
    </div>
  );
}

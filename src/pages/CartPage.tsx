import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, BookOpen, Check, Gift, Minus, Plus, Search, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { ItemContents, ItemPicture, Steps, egp } from "../components/OrderItems";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { apiFetch } from "../lib/api";
import { cn } from "../lib/utils";
import { Cut } from "../live/Cut";

const posterPicture = (p: any): string => p?.images?.main || p?.image_main || p?.image || "";
const isPoster = (p: any) => Boolean(p.isGallery) || /poster|بوستر/i.test([p.title, p.description, p.collection?.category, p.collection_category].join(" "));

/** Choosing the free poster, while the shop gives one away. */
function PosterPicker({ posters, chosen, onChoose, onClose }: { posters: any[]; chosen: any; onChoose: (poster: any) => void; onClose: () => void }) {
  const [words, setWords] = useState(""), [pick, setPick] = useState<any>(chosen);
  const shown = posters.filter((p) => p.title?.toLowerCase().includes(words.trim().toLowerCase()));
  useEffect(() => { const key = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, [onClose]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-end justify-center bg-brand-dark/75 sm:items-center sm:p-6">
      <div className="absolute inset-0" onClick={onClose} />
      <motion.div role="dialog" aria-modal="true" aria-label="اختار هديتك" initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }} className="relative flex h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-[1.75rem] bg-white sm:h-[85vh] sm:rounded-[2rem]">
        <div className="flex items-center justify-between gap-4 p-5 md:p-7">
          <h2 className="font-brand text-2xl font-black md:text-3xl">اختار البوستر الهدية</h2>
          <button onClick={onClose} aria-label="إغلاق" className="grid h-11 w-11 place-items-center rounded-full bg-brand-card hover:bg-brand-light"><X className="h-5 w-5" /></button>
        </div>
        <div className="relative px-5 md:px-7"><Search className="absolute right-10 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-dark/60 md:right-12" /><input value={words} onChange={(e) => setWords(e.target.value)} placeholder="ابحث باسم البوستر" className="order-field pr-13" /></div>
        <div className="grid flex-1 grid-cols-2 content-start gap-3 overflow-y-auto p-5 sm:grid-cols-3 md:grid-cols-4 md:gap-4 md:p-7">
          {shown.map((poster) => {
            const on = pick?.id === poster.id;
            return (
              <button key={poster.id} onClick={() => setPick(poster)} aria-pressed={on} className={cn("relative overflow-hidden rounded-2xl bg-brand-card text-right outline-3 outline-offset-2", on ? "outline-brand-primary" : "outline-transparent")}>
                <Cut kind="poster" picture={posterPicture(poster)} className="aspect-[2/3]" />
                <bdi className="block truncate p-3 text-sm font-bold">{poster.title}</bdi>
                {on && <span className="absolute left-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-brand-primary text-white"><Check className="h-5 w-5" strokeWidth={3} /></span>}
              </button>
            );
          })}
          {!shown.length && <p className="col-span-full py-16 text-center font-bold text-brand-dark/70">مفيش بوستر بالاسم ده</p>}
        </div>
        <div className="border-t border-brand-dark/10 p-5 md:p-7"><button disabled={!pick} onClick={() => onChoose(pick)} className="h-14 w-full rounded-full bg-brand-primary text-base font-black text-white transition-colors hover:bg-brand-dark disabled:bg-brand-card disabled:text-brand-dark/60">{pick ? "خلّي دي هديتي" : "اختار بوستر الأول"}</button></div>
      </motion.div>
    </motion.div>
  );
}

export function CartPage() {
  const { settings } = useSettings();
  const { items, removeFromCart, updateQuantity, totalPrice, totalItems, appliedCoupon, selectedFreePoster, setSelectedFreePoster, discountAmount, finalPrice, isFreeShipping, notebookOfferInfo: offer } = useCart();
  const [posters, setPosters] = useState<any[]>([]);
  const [picking, setPicking] = useState(false);
  const gift = Boolean(settings.free_poster_offer_enabled || settings.eid_offer_enabled);

  useEffect(() => {
    if (!gift) { setPosters([]); return; }
    apiFetch("/api/products").then((all: any) => setPosters((Array.isArray(all) ? all : all.products || []).filter(isPoster))).catch((err) => console.error("Failed to fetch posters", err));
  }, [gift]);

  if (!items.length) return (
    <div dir="rtl" className="grid min-h-[62vh] place-items-center text-center">
      <div>
        <h1 className="font-brand text-4xl font-black leading-snug md:text-6xl md:leading-snug">السلة لسه <span className="text-brand-primary">فاضية</span></h1>
        <p className="mx-auto mt-4 max-w-md text-base font-medium text-brand-dark/75 md:text-lg">ادخل عالم فيلمك المفضل، وارجع هنا باللي عجبك.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/shop" className="inline-flex h-14 items-center rounded-full bg-brand-primary px-8 text-base font-black text-white transition-colors hover:bg-brand-dark">ادخل المتجر</Link>
          <Link to="/box-office" className="inline-flex h-14 items-center rounded-full bg-brand-card px-8 text-base font-black transition-colors hover:bg-brand-light">عوالم الأفلام</Link>
        </div>
      </div>
    </div>
  );

  const round = "grid h-11 w-11 place-items-center rounded-full bg-white transition-colors hover:bg-brand-dark hover:text-white disabled:opacity-40";
  return (
    <div dir="rtl" className="space-y-8 pb-24 pt-4 md:space-y-12 md:pt-8 lg:pb-0">
      <div className="space-y-6 text-center">
        <Steps at={0} />
        <h1 className="font-brand text-4xl font-black md:text-6xl">سلتك</h1>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr] lg:gap-10">
        <div className="space-y-4">
          {offer.isActive && offer.notebookCount > 0 && (
            <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-brand-light p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-brand-primary">{offer.isApplied ? <Check className="h-5 w-5" strokeWidth={3} /> : <BookOpen className="h-5 w-5" />}</span>
              <p className="min-w-0 flex-1 basis-48 text-base font-bold leading-relaxed">{offer.isApplied ? `عرض النوت بوك شغال، ووفّرت ${egp(offer.totalSavings)}` : "زوّد نوت بوك كمان، وسعر الواحدة ينزل لـ 35 أو 45 ج.م"}</p>
              {!offer.isApplied && <Link to="/shop?category=notebooks" className="inline-flex h-11 items-center rounded-full bg-brand-dark px-6 text-sm font-black text-white transition-colors hover:bg-brand-primary">اختار نوت بوك</Link>}
            </div>
          )}

          <ul className="space-y-3 md:space-y-4">
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <motion.li key={[item.productId, item.size, item.color, item.customText].join("|")} layout exit={{ opacity: 0, x: 60 }} transition={{ duration: 0.25 }} className="flex gap-4 rounded-3xl border-2 border-brand-card bg-white p-3 md:gap-6 md:p-4">
                  <ItemPicture item={item} className="h-36 w-28 md:h-44 md:w-36" />
                  <div className="flex min-w-0 flex-1 flex-col py-1">
                    <div className="flex items-start justify-between gap-3">
                      <h2 dir="auto" className="line-clamp-2 font-brand text-base font-black leading-snug md:text-xl">{item.title}</h2>
                      <button onClick={() => removeFromCart(item.productId, item.size, item.color, item.customText)} aria-label={`شيل ${item.title}`} className="-mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-brand-dark/60 transition-colors hover:bg-red-50 hover:text-red-700"><Trash2 className="h-5 w-5" /></button>
                    </div>
                    <p className="text-sm font-bold text-brand-dark/70"><bdi>{item.size}</bdi>{item.color && <> · <bdi>{item.color}</bdi></>} · {egp(item.price)}</p>
                    <ItemContents item={item} />
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                      <div className="flex items-center gap-1 rounded-full bg-brand-card p-1">
                        <button onClick={() => updateQuantity(item.productId, item.size, item.color, item.quantity + 1, item.customText)} aria-label="زوّد واحدة" className={round}><Plus className="h-4 w-4" /></button>
                        <span className="w-8 text-center text-base font-black tabular-nums">{item.quantity}</span>
                        <button disabled={item.quantity < 2} onClick={() => updateQuantity(item.productId, item.size, item.color, item.quantity - 1, item.customText)} aria-label="قلّل واحدة" className={round}><Minus className="h-4 w-4" /></button>
                      </div>
                      <p className="text-lg font-black tabular-nums text-brand-primary md:text-2xl">{egp(item.price * item.quantity)}</p>
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>

          {gift && posters.length > 0 && (
            <button onClick={() => setPicking(true)} className="flex w-full items-center gap-4 rounded-3xl bg-brand-primary p-4 text-right text-white transition-colors hover:bg-brand-dark md:p-5">
              {selectedFreePoster ? <Cut kind="poster" picture={posterPicture(selectedFreePoster)} className="h-20 w-14 rounded-xl" /> : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/15"><Gift className="h-6 w-6" /></span>}
              <span className="min-w-0 flex-1"><span className="block text-lg font-black">{settings.eid_offer_enabled ? "هدية العيد عليك" : "ليك بوستر هدية"}</span><bdi className="block truncate text-sm font-bold text-white/90">{selectedFreePoster ? selectedFreePoster.title : "دوس واختار اللي يعجبك"}</bdi></span>
              <ArrowLeft className="h-5 w-5 shrink-0" />
            </button>
          )}
        </div>

        <aside className="rounded-3xl bg-brand-card p-6 md:p-8 lg:sticky lg:top-28">
          <dl className="space-y-4 text-base font-bold">
            <div className="flex justify-between gap-4"><dt className="text-brand-dark/75">{totalItems} قطعة</dt><dd className="tabular-nums">{egp(totalPrice)}</dd></div>
            {appliedCoupon && discountAmount > 0 && <div className="flex justify-between gap-4 text-ink-700"><dt>خصم <bdi>{appliedCoupon.code}</bdi></dt><dd className="tabular-nums">- {egp(discountAmount)}</dd></div>}
            {gift && selectedFreePoster && <div className="flex justify-between gap-4 text-ink-700"><dt>بوستر هدية</dt><dd>مجاني</dd></div>}
            <div className="flex justify-between gap-4"><dt className="text-brand-dark/75">الشحن</dt><dd>{isFreeShipping ? "مجاني" : "حسب محافظتك"}</dd></div>
            <div className="flex items-baseline justify-between gap-4 border-t-2 border-dashed border-brand-dark/20 pt-5"><dt className="text-lg">الإجمالي</dt><dd className="font-brand text-3xl font-black tabular-nums md:text-4xl">{egp(finalPrice)}</dd></div>
          </dl>
          <Link to="/checkout" className="mt-7 hidden h-16 items-center justify-center gap-3 rounded-full bg-brand-primary text-lg font-black text-white transition-colors hover:bg-brand-dark lg:flex">كمّل الأوردر <ArrowLeft className="h-5 w-5" /></Link>
          <Link to="/shop" className="mt-4 block py-2 text-center text-base font-bold text-ink-700 hover:underline">ضيف حاجة تانية</Link>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(27,39,45,0.14)] lg:hidden">
        <p className="shrink-0 text-xl font-black tabular-nums">{egp(finalPrice)}</p>
        <Link to="/checkout" className="flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-brand-primary text-base font-black text-white">كمّل الأوردر <ArrowLeft className="h-5 w-5" /></Link>
      </div>

      <AnimatePresence>{picking && <PosterPicker posters={posters} chosen={selectedFreePoster} onClose={() => setPicking(false)} onChoose={(poster) => { setSelectedFreePoster(poster); setPicking(false); toast.success("الهدية بقت في سلتك"); }} />}</AnimatePresence>
    </div>
  );
}

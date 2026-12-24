import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Scissors, ShoppingCart, X } from "lucide-react";
import toast from "react-hot-toast";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { apiFetch } from "../lib/api";
import { cn } from "../lib/utils";
import { Cut } from "../live/Cut";
import { choicesOf, keepSize, mySize } from "../lib/choices";
import { announce } from "../lib/toCart";
import { getOriginalNotebookPrice } from "../utils/notebookOffer";
import { CinematicLoader } from "./CinematicLoader";
import { MusicLink } from "./MusicLink";
import { egp } from "./OrderItems";

const says = (product: any, ...words: string[]) => [product.category, product.title, ...[].concat(product.genres ?? [])].some((v) => words.some((w) => String(v || "").toLowerCase().includes(w)));

/** A closer look without leaving the page: the thing itself, its sizes, and the cart. */
export function QuickViewModal({ productId, isOpen, onClose }: { productId: string; isOpen: boolean; onClose: () => void }) {
  const [product, setProduct] = useState<any>(null), [size, setSize] = useState("");
  const { addToCart } = useCart(), { settings } = useSettings(), navigate = useNavigate(), close = useRef(onClose), box = useRef<HTMLDivElement>(null);
  close.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    let live = true; setProduct(null); setSize("");
    apiFetch(`/api/products/${productId}`).then((p) => live && setProduct(p)).catch(() => { toast.error("المنتج ما فتحش. جرّب تاني"); close.current(); });
    const key = (e: KeyboardEvent) => e.key === "Escape" && close.current(), before = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden"; window.addEventListener("keydown", key); box.current?.focus();
    return () => { live = false; document.body.style.overflow = ""; window.removeEventListener("keydown", key); before?.focus?.(); };
  }, [isOpen, productId]);
  if (!isOpen) return null;

  const offer = settings?.notebook_offer_enabled !== false, notebook = product && says(product, "notebook", "نوت بوك"), poster = product?.isGallery, sticker = product && !notebook && says(product, "sticker", "استيكر");
  const kind = poster ? "poster" : notebook ? "notebook" : sticker ? "sticker" : "garment", choices = product ? choicesOf(product, kind, offer) : [], sizes = choices.length > 1 ? choices.map((c) => c.size) : [];
  const mine = mySize(), chosen = size || (mine && sizes.includes(mine) ? mine : sizes.includes("M") ? "M" : choices[0]?.size) || "M";
  const priceOf = (s: string) => choices.find((c) => c.size === s)?.price ?? 0, was = notebook && getOriginalNotebookPrice(chosen) > priceOf(chosen) ? getOriginalNotebookPrice(chosen) : 0;
  const picture = product && ((product.hasColorVariants && product.colors?.[0]?.image) || product.images?.main || product.image || "");
  const add = () => {
    const item = { productId: product.id, title: product.title, price: priceOf(chosen), image: product.images?.main || product.image, size: chosen, quantity: 1 };
    if (kind === "garment" && sizes.length) keepSize(chosen);
    addToCart(item); announce({ item, kind, picture, from: box.current?.querySelector("img")?.getBoundingClientRect() }); onClose();
  };
  const leave = (to: string) => { onClose(); navigate(to); };

  return createPortal(
    <div dir="rtl" onClick={(e) => e.stopPropagation()} className="fixed inset-0 z-[90] flex items-end justify-center text-right text-brand-dark md:items-center md:p-6">
      <div className="absolute inset-0 bg-brand-dark/75" onClick={onClose} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={product?.title ?? "نظرة سريعة"} className="relative grid max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-t-[2rem] bg-white outline-none md:grid-cols-2 md:rounded-[2rem]">
        <button onClick={onClose} aria-label="اقفل" className="absolute left-4 top-4 z-40 grid h-11 w-11 place-items-center rounded-full bg-white transition-colors hover:bg-brand-dark hover:text-white"><X className="h-5 w-5" /></button>
        {!product ? <div className="grid h-96 place-items-center md:col-span-2"><CinematicLoader size="lg" /></div> : <>
          <QuickPicture kind={kind} picture={picture} title={product.title} />
          <div className="flex flex-col p-5 md:p-8">
            <h2 className="font-brand text-2xl font-black leading-snug md:pl-12 md:text-3xl"><bdi>{product.title}</bdi></h2>
            <p className="mt-2 flex items-baseline gap-3"><span className="text-3xl font-black tabular-nums text-ink-700">{egp(priceOf(chosen))}</span>{was > 0 && <s className="text-lg font-medium text-brand-dark/75">{egp(was)}</s>}</p>
            {was > 0 && <p className="mt-1 text-base font-medium">سعر العرض لما تطلب 2 نوت بوك أو أكتر</p>}
            {sizes.length > 0 && <fieldset className="mt-5"><legend className="mb-2 text-lg font-black">{notebook ? "عدد الورق" : "المقاس"}</legend><div className="flex flex-wrap gap-2">{sizes.map((s) => <button key={s} aria-pressed={s === chosen} onClick={() => setSize(s)} className={cn("min-h-12 min-w-14 rounded-2xl px-5 text-lg font-black transition-colors", s === chosen ? "bg-brand-dark text-white" : "bg-brand-card hover:bg-brand-light")}><bdi dir={poster ? "ltr" : undefined}>{s.replace("*", " × ")}</bdi></button>)}</div></fieldset>}
            {product.spotifyUrl && <div className="mt-5"><MusicLink link={product.spotifyUrl} className="rounded-2xl" /></div>}
            <div className="mt-auto space-y-2 pt-6">
              {!product.isComingSoon && <button onClick={add} className="film-button w-full justify-center bg-brand-primary text-lg text-white hover:bg-brand-dark"><ShoppingCart className="h-5 w-5" /> {settings?.eid_offer_enabled ? "احجز دلوقتي" : "حطه في السلة"}</button>}
              {sticker && <button onClick={() => leave("/create-your-sheet")} className="film-button w-full justify-center bg-brand-light hover:bg-brand-dark hover:text-white"><Scissors className="h-5 w-5" /> اعمل شيت كامل</button>}
              <button onClick={() => leave(`/product/${productId}`)} className="film-button w-full justify-center bg-brand-card hover:bg-brand-light">كل التفاصيل</button>
            </div>
          </div>
        </>}
      </div>
    </div>, document.body);
}

const QuickPicture = ({ kind, picture, title }: { kind: "poster" | "notebook" | "sticker" | "garment"; picture: string; title: string }) => <div role="img" aria-label={title} className="h-72 md:h-full md:min-h-[30rem]"><Cut kind={kind} picture={picture} /></div>;

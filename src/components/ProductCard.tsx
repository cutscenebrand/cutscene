import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ShoppingCart, Eye, Scissors, X } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useUserBehavior } from "../hooks/useUserBehavior";
import { QuickViewModal } from "./QuickViewModal";
import { cn } from "../lib/utils";
import { choicesOf, keepSize, mySize, sizeText, type Choice } from "../lib/choices";
import { announce } from "../lib/toCart";
import { Live, liftLive } from "../live/Live";
import { useSettings } from "../context/SettingsContext";
import { getNotebookOfferStatus } from "../utils/notebookOffer";

export interface ColorVariant {
  name: string;
  image: string;
  secondaryImage?: string;
}

export interface Product {
  id: string;
  title: string;
  price: number;
  image: string;
  images?: {
    main: string;
    trailer: string;
    additional: string[];
  };
  hasColorVariants?: boolean;
  colors?: ColorVariant[];
  rating: number;
  isBoxOfficeHit: boolean;
  isGallery?: boolean;
  genres: string[];
  franchise?: string;
  season?: string;
  isComingSoon?: boolean;
  spotifyUrl?: string;
  trailerVideo?: string;
  availableSizes?: string[];
  stickerSize?: { widthCm: number; heightCm: number } | null;
  category?: string;
}

interface ProductCardProps {
  product: Product;
  priority?: boolean;
  /** Takes four places in its wall. */
  big?: boolean;
}

const has = (product: Product, ...words: string[]) =>
  [product.category, product.title, ...([] as unknown[]).concat(product.genres ?? [])].some((v) => words.some((w) => String(v || "").toLowerCase().includes(w)));

export function ProductCard({ product, big }: ProductCardProps) {
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [picking, setPicking] = useState(false), [added, setAdded] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { trackProductView, trackAddToCart } = useUserBehavior();
  const { settings } = useSettings();

  const isNotebook = has(product, "notebook", "نوت بوك");
  const isSticker = !isNotebook && (has(product, "sticker", "استيكر") || Boolean(product.stickerSize));
  const kind = product.isGallery ? "poster" : isNotebook ? "notebook" : isSticker ? "sticker" : "garment";
  const picture = (product.hasColorVariants && product.colors?.[0]?.image) || product.images?.main || product.image || "";
  const second = (product.hasColorVariants && product.colors?.[1]?.image) || product.images?.trailer || picture;
  const offer = getNotebookOfferStatus(settings?.notebook_offer_enabled !== false);

  const open = () => {
    trackProductView(product);
    navigate(`/product/${product.id}`);
  };

  const choices = choicesOf(product, kind, settings?.notebook_offer_enabled !== false);

  const add = async ({ size, price }: Choice) => {
    setPicking(false); setAdded(Date.now());
    trackAddToCart(product);
    if (kind === "garment" && choices.length > 1) keepSize(size);
    const item = { productId: product.id, title: product.title, price, image: product.images?.main || product.image, size, quantity: 1 };
    addToCart(item);
    const lifted = cardRef.current && await liftLive(cardRef.current);
    announce({ item, kind, picture, art: lifted?.art, from: lifted?.from ?? (cardRef.current?.querySelector(".live-flat canvas") ?? cardRef.current?.querySelector(".store-stage"))?.getBoundingClientRect() });
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (choices.length > 1) setPicking(true); else add(choices[0]);
  };

  useEffect(() => { if (!added) return; const end = setTimeout(() => setAdded(0), 1800); return () => clearTimeout(end); }, [added]);
  useEffect(() => {
    if (!picking) return;
    const card = cardRef.current!, away = (e: Event) => { if (!card.contains(e.target as Node)) setPicking(false); }, key = (e: KeyboardEvent) => { if (e.key === "Escape") setPicking(false); };
    card.querySelector<HTMLElement>("[data-mine]")?.focus({ preventScroll: true });
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [picking]);

  const openQuickView = (e: React.MouseEvent) => {
    e.stopPropagation();
    trackProductView(product);
    setIsQuickViewOpen(true);
  };

  const [was, now] = product.isGallery ? ["", "150 - 250"]
    : isNotebook ? (offer.isActive ? ["50 - 70", "35 - 45"] : ["", "50 - 70"])
    : [Math.round(product.price * 1.2).toLocaleString("en-US"), Math.round(product.price).toLocaleString("en-US")];
  const badge = product.isComingSoon ? "قريب" : product.isBoxOfficeHit ? "Box Office Hit" : "";

  return (
    <>
      <div ref={cardRef} data-live-area onClick={open} className={cn("store-card group", big && "store-big")}>
        <div className="store-stage">
          {!ready && <div className="store-wait" />}
          <Live kind={kind} pictures={second !== picture && (kind === "garment" || (isNotebook && !second.includes("drive.google"))) ? [picture, second] : [picture]} seed={product.id} alt={product.title} className="h-full w-full" onReady={() => setReady(true)} />
          {badge && <span className="absolute left-3 top-9 z-30 rounded-full bg-brand-primary px-3 py-1 text-xs font-bold text-white">{badge}</span>}
        </div>

        <div className="@container relative z-30 flex flex-1 flex-col gap-2 px-2.5 pb-5 md:px-5 md:pb-7">
          <h3 className="min-h-[2.5em] font-brand text-sm font-black italic leading-tight tracking-tight text-brand-dark md:text-lg">
            <button onClick={(e) => { e.stopPropagation(); open(); }} className="line-clamp-2 pr-1 text-left outline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-primary">{product.title}</button>
          </h3>
          <div className="mt-auto flex items-end justify-between gap-1 md:gap-2">
            <p className="whitespace-nowrap text-left leading-none text-brand-primary">
              {was && <s className="mb-1 block text-xs font-medium text-brand-dark/55 md:text-sm">{was}</s>}
              <span className="text-lg font-black tabular-nums max-md:text-[0.85rem] max-md:tracking-tight md:text-2xl">{now}</span> <span className="text-xs font-bold max-md:text-[0.65rem]">EGP</span>
            </p>
            <div className="flex shrink-0 gap-1.5 max-md:[&>button]:h-10 max-md:[&>button]:w-10 md:gap-2">
              <button onClick={openQuickView} aria-label={`نظرة سريعة على ${product.title}`} title="نظرة سريعة" className={cn("store-action bg-white text-brand-dark hover:bg-brand-dark hover:text-white", !product.isComingSoon && "@max-[15.5rem]:hidden")}><Eye className="h-5 w-5" /></button>
              {!product.isComingSoon && (
                <button onClick={handleAddToCart} aria-label={`أضف ${product.title} للسلة`} title={settings?.eid_offer_enabled ? "احجز دلوقتي" : "أضف للسلة"} className={cn("store-action text-white", added ? "bg-brand-primary" : "bg-brand-dark hover:bg-brand-primary")}>{added ? <Check key="yes" className="store-check h-5 w-5" strokeWidth={3} /> : <ShoppingCart className="h-5 w-5" />}</button>
              )}
            </div>
          </div>
          {isNotebook && offer.isActive && <p dir="rtl" className="text-xs font-bold text-brand-dark/70">سعر العرض عند طلب 2 نوت بوك أو أكثر</p>}
          {isSticker && (
            <button dir="rtl" onClick={(e) => { e.stopPropagation(); navigate("/create-your-sheet"); }} className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-primary px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-brand-dark md:text-sm">
              <Scissors className="h-4 w-4" /> اعمل شيت
            </button>
          )}
        </div>

        {picking && (
          <div dir="rtl" role="group" aria-label={`${kind === "garment" ? "اختار مقاسك" : kind === "notebook" ? "اختار عدد الورق" : "اختار المقاس"}: ${product.title}`} onClick={(e) => e.stopPropagation()} className="store-picker">
            <div className="flex items-center justify-between"><p className="text-sm font-black md:text-lg">{kind === "garment" ? "مقاسك إيه؟" : kind === "notebook" ? "كام ورقة؟" : "أنهي مقاس؟"}</p><button onClick={() => setPicking(false)} aria-label="اقفل" className="-ml-2 grid h-10 w-10 place-items-center rounded-full hover:bg-white/20"><X className="h-5 w-5" /></button></div>
            <div className={cn("grid gap-1.5 md:gap-2", kind !== "garment" ? cn("grid-cols-1", big && "md:grid-cols-2") : big ? "grid-cols-3 md:flex md:[&>button]:flex-1" : choices.length % 3 ? "grid-cols-2" : "grid-cols-3")}>
              {choices.map((choice, i) => {
                const mine = kind === "garment" && choice.size === mySize();
                return (
                  <button key={choice.size} onClick={() => add(choice)} data-mine={mine || (i === 0 && !choices.some((x) => x.size === mySize())) ? "" : undefined} className={cn("flex h-11 items-center justify-center gap-2 rounded-xl px-2 text-sm font-black tabular-nums transition-colors hover:bg-brand-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:h-12 md:text-base", mine ? "bg-brand-dark text-white" : "bg-white text-brand-dark")}>
                    <bdi dir={kind === "poster" ? "ltr" : undefined}>{sizeText(choice.size)}</bdi>{kind !== "garment" && <span className="font-bold opacity-75">{choice.price} ج.م</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <QuickViewModal productId={product.id} isOpen={isQuickViewOpen} onClose={() => setIsQuickViewOpen(false)} />
    </>
  );
}

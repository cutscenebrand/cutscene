import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Undo2, X } from "lucide-react";
import { useCart } from "../context/CartContext";
import type { Added } from "../lib/toCart";
import { sizeText } from "../lib/choices";
import { getImageUrl } from "../lib/utils";
import { flatPiece } from "../live/flat";
import { egp } from "./OrderItems";

const STAYS = 6000;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The cart button the customer can see now: the phone's bar before the header. */
function cartButton() {
  const seen = [...document.querySelectorAll<HTMLElement>(".global-cart-icon")].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.bottom > 0 && r.top < window.innerHeight);
  return seen.sort((a, b) => b.top - a.top)[0];
}

/** Lifts the product, throws it in an arc and drops it into the cart. */
async function fly(art: HTMLCanvasElement, from: NonNullable<Added["from"]>) {
  const to = cartButton();
  if (!to || calm()) return;
  const k = Math.min(from.width / art.width, from.height / art.height), w = art.width * k, h = art.height * k;
  const x0 = from.left + from.width / 2, y0 = from.top + from.height / 2, dx = to.left + to.width / 2 - x0, dy = to.top + to.height / 2 - y0, small = 30 / Math.max(w, h);
  const across = document.createElement("div"), up = document.createElement("div");
  across.style.cssText = `position:fixed;left:${x0 - w / 2}px;top:${y0 - h / 2}px;width:${w}px;height:${h}px;z-index:9999;pointer-events:none;will-change:transform`;
  up.style.cssText = "width:100%;height:100%;will-change:transform";
  art.style.cssText = "display:block;width:100%;height:100%";
  across.setAttribute("aria-hidden", "true");
  up.append(art); across.append(up); document.body.append(across);
  // Sideways at an even pace, up and down like something thrown: together they make the arc.
  const lift = Math.min(90, h * 0.3), time = 780, tilt = dx > 0 ? 16 : -16, far = dy > 0;
  across.animate([{ transform: "none" }, { transform: "none", offset: 0.2 }, { transform: `translateX(${dx}px)` }], { duration: time, easing: "linear", fill: "forwards" });
  const throwing = up.animate([
    { transform: "translateY(0) scale(1) rotate(0deg)", easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" },
    { transform: `translateY(${-lift * 0.35}px) scale(1.07) rotate(${-tilt / 4}deg)`, offset: 0.2, easing: far ? "cubic-bezier(0.2, 0, 0.6, 1)" : "cubic-bezier(0.3, 0, 0.7, 1)" },
    { transform: `translateY(${far ? -lift : dy * 0.62 - lift}px) scale(${(0.62 + small * 0.38).toFixed(3)}) rotate(${tilt}deg)`, offset: 0.56, easing: "cubic-bezier(0.5, 0, 0.9, 0.7)" },
    { transform: `translateY(${dy}px) scale(${small.toFixed(3)}) rotate(${tilt * 2}deg)` },
  ], { duration: time, fill: "forwards" });
  await throwing.finished.catch(() => {});
  across.remove();
}

export function CartAnimation() {
  const { items, totalItems, totalPrice, removeFromCart, updateQuantity, notebookOfferInfo: offer } = useCart();
  const [ticket, setTicket] = useState<{ id: number; added: Added; art: string } | null>(null), [held, setHeld] = useState(false);
  const count = useRef(0), { pathname } = useLocation();

  useEffect(() => {
    const onAdded = async (e: Event) => {
      const added = (e as CustomEvent<Added>).detail, id = ++count.current;
      let art = added.art ?? null;
      // A picture that is not here at once is not worth waiting for.
      if (!art) art = await Promise.race([flatPiece(added.kind, added.picture).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), 500))]);
      let still = ""; try { still = art?.toDataURL("image/webp", 0.85) ?? ""; } catch { /* a picture from elsewhere */ }
      if (art && added.from) await fly(art, added.from);
      window.dispatchEvent(new Event("cart-bump"));
      if (id === count.current) setTicket({ id, added, art: still || getImageUrl(added.picture, "w300") });
    };
    window.addEventListener("cart-added", onAdded);
    return () => window.removeEventListener("cart-added", onAdded);
  }, []);

  useEffect(() => { setTicket(null); }, [pathname]);
  useEffect(() => {
    if (!ticket || held) return;
    const end = setTimeout(() => setTicket(null), STAYS);
    return () => clearTimeout(end);
  }, [ticket, held]);

  const item = ticket?.added.item, inCart = item && items.find((i) => i.productId === item.productId && i.size === item.size && i.color === item.color && i.customText === item.customText);
  const undo = () => {
    if (item && inCart) { if (inCart.quantity > item.quantity) updateQuantity(item.productId, item.size, item.color, inCart.quantity - item.quantity, item.customText); else removeFromCart(item.productId, item.size, item.color, item.customText); }
    setTicket(null);
  };

  return createPortal(
    <div dir="rtl" role="status" className="pointer-events-none fixed inset-x-3 bottom-[6.25rem] z-[60] md:inset-x-auto md:bottom-auto md:left-1/2 md:top-28 md:w-[27rem] md:-translate-x-1/2">
      <AnimatePresence mode="popLayout">
        {ticket && item && inCart && (
          <motion.section key={ticket.id} aria-label="اللي اتحط في السلة" onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
            initial={{ opacity: 0, y: window.innerWidth < 768 ? 48 : -32, rotate: -1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: window.innerWidth < 768 ? 32 : -20 }} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="cart-ticket pointer-events-auto text-brand-dark">
            <div className="flex gap-4 bg-white p-4">
              <span className="grid h-24 w-20 shrink-0 place-items-center rounded-2xl bg-brand-light p-1.5"><img src={ticket.art} alt="" referrerPolicy="no-referrer" className="max-h-21 max-w-full object-contain" /></span>
              <div className="min-w-0 flex-1 py-0.5">
                <div className="flex items-start justify-between gap-2"><p className="text-base font-black text-ink-700">اتحطت في سلتك</p><button onClick={() => setTicket(null)} aria-label="اقفل" className="-ml-2 -mt-2.5 grid h-10 w-10 place-items-center rounded-full hover:bg-brand-card"><X className="h-4 w-4" /></button></div>
                <p dir="auto" className="truncate text-right font-brand text-lg font-black">{item.title}</p>
                <p className="mt-0.5 text-sm font-bold text-brand-dark/75">{ticket.added.kind !== "sticker" && <><bdi>{sizeText(item.size)}</bdi> · </>}{egp(inCart.price)}{inCart.quantity > 1 && <> · معاك منها {inCart.quantity}</>}</p>
                <button onClick={undo} className="-mx-2 mt-1 inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-sm font-bold text-brand-dark/75 hover:bg-brand-card hover:text-brand-dark"><Undo2 className="h-4 w-4" /> رجّعها</button>
              </div>
            </div>
            {offer.isActive && ticket.added.kind === "notebook" && offer.notebookCount === 1 && <Link to="/shop?category=notebooks" className="block bg-brand-light px-4 py-2.5 text-center text-sm font-black hover:underline">زوّد نوت بوك كمان وياخدوا سعر العرض</Link>}
            <Link to="/cart" className="cart-stub group flex items-center justify-between gap-3 bg-brand-primary px-5 py-3.5 text-white transition-colors hover:bg-brand-dark">
              <span className="text-lg font-black">شوف السلة</span>
              <span className="flex items-center gap-2.5 font-bold tabular-nums">{totalItems} قطعة · {egp(totalPrice)} <ArrowLeft className="h-5 w-5 transition-transform group-hover:-translate-x-1" /></span>
            </Link>
          </motion.section>
        )}
      </AnimatePresence>
    </div>, document.body);
}

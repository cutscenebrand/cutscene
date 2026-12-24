import { Check, Film } from "lucide-react";
import { Cut } from "../live/Cut";
import { Live } from "../live/Live";
import type { LiveKind } from "../live/engine";
import type { Kind } from "../lib/choices";
import { cn } from "../lib/utils";
import { StickerSheetThumbnail, parseSheetData } from "./StickerSheetThumbnail";

/** Prices look the same on every page. */
export const egp = (value: number) => `${Math.round(value).toLocaleString("en-US")} ج.م`;

export const pictureOf = (item: any): string => (typeof item?.image === "string" ? item.image : item?.image?.main) || "";
const isJson = (text?: string) => Boolean(text?.trim().startsWith("{"));
export const bundleOf = (item: any): any[] | null => {
  if (!isJson(item.customText)) return null;
  try { const data = JSON.parse(item.customText); return data?.isBundle && Array.isArray(data.items) ? data.items : null; } catch { return null; }
};

/** What an ordered thing is, so that it can stand on the stage. Null for sheets and bundles, which have their own picture. */
export function kindOfItem(item: any): LiveKind | null {
  if (isJson(item.customText) || !pictureOf(item)) return null;
  const size = String(item.size ?? "");
  if (/ورقة/.test(size)) return "notebook";
  if (/\d\s*[*x×]\s*\d/.test(size) || item.productId === "free-eid-poster") return "poster";
  return Number(item.price) > 100 ? "garment" : "sticker";
}

export function ItemPicture({ item, className }: { item: any; className?: string }) {
  const picture = pictureOf(item);
  return (
    <div className={cn("grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-brand-card", className)}>
      {isJson(item.customText) ? <StickerSheetThumbnail size={item.size} customText={item.customText} fallbackImage={picture} alt={item.title} className="h-full w-full" />
        : picture ? <Cut kind={kindOfItem(item) as Kind} picture={picture} />
        : <Film className="h-6 w-6 text-brand-dark/50" />}
    </div>
  );
}

/** What is inside a bundle or on a sticker sheet, or the words the customer asked for. */
export function ItemContents({ item }: { item: any }) {
  const text: string = item.customText?.trim() ?? "";
  if (!text) return null;
  const box = "mt-3 rounded-2xl bg-brand-card p-3 text-sm md:p-4", pieces = bundleOf(item), sheet = parseSheetData(text);
  if (pieces) return (
    <div className={box}>
      <p className="mb-3 font-bold">جوه البندل ({pieces.length})</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {pieces.map((piece, i) => (
          <li key={i} className="flex min-w-0 items-center gap-3 rounded-xl bg-white p-2">
            <ItemPicture item={{ image: piece.image, title: piece.title, size: piece.sizeLabel, customText: piece.customTextData }} className="h-14 w-12 rounded-lg" />
            <span className="min-w-0"><span className="block text-xs text-brand-dark/70">{piece.stepTitle || piece.sizeLabel}</span><bdi className="block truncate font-bold">{piece.title}</bdi></span>
          </li>
        ))}
      </ul>
    </div>
  );
  if (sheet) return <p className={cn(box, "flex items-center gap-2 font-bold")}><Check className="h-4 w-4 text-brand-primary" /> {sheet.placements!.length} استيكر على الشيت</p>;
  if (isJson(text)) return null;
  const lines = text.split("\n").filter((line) => line.trim().startsWith("•")).map((line) => line.replace(/^\s*•\s*/, ""));
  return <div className={box}>{lines.length ? <ul className="space-y-1.5">{lines.map((line, i) => <li key={i}>{line}</li>)}</ul> : <bdi className="font-bold">{text}</bdi>}</div>;
}

const STEPS = ["السلة", "بياناتك", "التأكيد"];
/** Where the customer is on the way to an order. */
export function Steps({ at }: { at: number }) {
  return (
    <ol dir="rtl" aria-label="خطوات الأوردر" className="mx-auto flex max-w-md items-center justify-center gap-2 text-sm font-bold md:gap-3 md:text-base">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === at ? "step" : undefined} className={cn("flex items-center gap-2 md:gap-3", i > at && "text-brand-dark/60")}>
          {i > 0 && <span aria-hidden className={cn("h-0.5 w-5 rounded-full md:w-12", i <= at ? "bg-brand-primary" : "bg-brand-dark/15")} />}
          <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs tabular-nums", i <= at ? "bg-brand-primary text-white" : "bg-brand-card")}>{i < at ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}</span>
          {step}
        </li>
      ))}
    </ol>
  );
}

/** Bars made from the text itself, so the same order always has the same code. */
const bars = (text: string) => Array.from({ length: 38 }, (_, i) => 1 + ((text.charCodeAt(i % text.length) * (i + 7)) % 4));

/** The customer's cinema ticket. It fills in while they type, and is printed when the order is in. */
export function OrderTicket({ name, place, pieces, total, code, className }: { name?: string; place?: string; pieces: number; total: number; code?: string; className?: string }) {
  const cell = (label: string, value: string, empty = "ــــــ") => <div className="min-w-0"><dt className="text-xs text-white/70">{label}</dt><dd className={cn("mt-0.5 truncate text-base font-black md:text-lg", !value && "text-white/40")}><bdi>{value || empty}</bdi></dd></div>;
  return (
    <div dir="rtl" className={cn("order-ticket bg-brand-dark text-white", className)}>
      <div className="flex items-center justify-between gap-3 px-6 pb-4 pt-6">
        <span dir="ltr" className="font-brand text-2xl font-black italic tracking-tighter">cut<span className="text-brand-primary">s</span>cene</span>
        <span dir="ltr" className="rounded-full bg-brand-primary px-3 py-1 text-xs font-black">{code ? `#${code}` : "ADMIT ONE"}</span>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 px-6 pb-6">
        {cell("البطل", name ?? "")}
        {cell("مكان العرض", place ?? "")}
        {cell("القطع", String(pieces))}
        {cell("الإجمالي", egp(total))}
      </dl>
      <div aria-hidden className="order-ticket-cut" />
      <div aria-hidden dir="ltr" className="flex h-16 items-stretch justify-center gap-[3px] px-6 py-4">
        {bars(code || "CUTSCENE").map((w, i) => <span key={i} className="bg-white" style={{ width: w }} />)}
      </div>
    </div>
  );
}

/** The ordered things themselves, standing side by side. */
export function OrderStage({ items }: { items: any[] }) {
  const shown = items.slice(0, 4);
  return (
    <div data-live-clip className="flex h-60 items-stretch justify-center md:h-96">
      {shown.map((item, i) => {
        const kind = kindOfItem(item);
        return <div key={i} data-live-area className={cn("relative min-w-0 max-w-80 flex-1", i > 1 && "max-md:hidden")}>
          {kind ? <Live kind={kind} pictures={[pictureOf(item)]} seed={item.title + i} alt={item.title} className="h-full w-full" /> : <div className="grid h-full place-items-center p-5"><ItemPicture item={item} className="aspect-[3/4] h-full max-w-full rounded-3xl" /></div>}
        </div>;
      })}
    </div>
  );
}

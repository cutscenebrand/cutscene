import { getEffectiveNotebookPrice } from "../utils/notebookOffer";

export type Kind = "garment" | "poster" | "notebook" | "sticker";
export interface Choice { size: string; price: number }

const ORDER = ["XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "4XL", "5XL"];
const place = (size: string) => { const i = ORDER.indexOf(size.toUpperCase()); return i < 0 ? ORDER.length : i; };
/** Small to large, whatever order they were saved in. */
export const sortSizes = (sizes: string[]) => [...sizes].sort((a, b) => place(a) - place(b));

/** What a customer can pick of one product, and what each costs. */
export function choicesOf(product: any, kind: Kind, notebookOffer: boolean): Choice[] {
  if (kind === "poster") return [{ size: "20*30", price: 150 }, { size: "40*60", price: 250 }];
  if (kind === "notebook") return ["25 ورقة", "50 ورقة"].map((size) => ({ size, price: getEffectiveNotebookPrice(size, 2, notebookOffer) }));
  const sizes = kind === "garment" ? sortSizes(product.availableSizes ?? []) : [];
  return (sizes.length ? sizes : ["M"]).map((size) => ({ size, price: Number(product.price) || 0 }));
}
export const sizeText = (size: string) => size.replace("*", " × ");

const KEY = "cutscene_size";
/** The customer's own shirt size, from the last one they took. */
export const mySize = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const keepSize = (size: string) => { try { localStorage.setItem(KEY, size); } catch { /* private window */ } };

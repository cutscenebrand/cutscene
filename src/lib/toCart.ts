import type { Kind } from "./choices";

export interface Added {
  item: { productId: string; title: string; price: number; size: string; color?: string; customText?: string; quantity: number; image: string };
  kind: Kind;
  picture: string;
  /** Where the product is on the screen now. */
  from?: { left: number; top: number; width: number; height: number };
  /** The solid thing itself, lifted off its card. */
  art?: HTMLCanvasElement | null;
}
/** Tells the shop that something went into the cart: it flies there, and its ticket comes out. */
export const announce = (added: Added) => window.dispatchEvent(new CustomEvent<Added>("cart-added", { detail: added }));

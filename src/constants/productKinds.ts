export type ProductKind = "tshirt" | "hoodie" | "poster" | "notebook" | "sticker";

/** What every kind of product costs and comes in, unless the owner says otherwise. */
export const KINDS: Record<ProductKind, { genre: string; price: number; sizes: string[]; gallery?: boolean }> = {
  tshirt: { genre: "T-Shirts", price: 499, sizes: ["S", "M", "L", "XL", "XXL"] },
  hoodie: { genre: "Hoodies", price: 599, sizes: ["S", "M", "L", "XL", "XXL"] },
  poster: { genre: "Posters", price: 150, sizes: ["20*30", "40*60"], gallery: true },
  notebook: { genre: "Notebooks", price: 50, sizes: [] },
  sticker: { genre: "Stickers", price: 20, sizes: [] },
};

/** Words the shop files its clothes under, and kinds of films. A product filed only under a kind of film is a garment too. */
const CLOTHES = ["t-shirts", "tshirts", "t-shirt", "tshirt", "hoodies", "hoodie", "shirts", "clothes", "تيشيرت", "تيشيرتات", "هودي", "هوديز"];
const MOODS = ["أنمي", "انمي", "خيال", "دراما", "رعب", "أكشن", "اكشن", "كوميدي", "كوميديا", "مغامرة", "جريمة", "إثارة", "رومانسي", "غموض", "anime", "fantasy", "drama", "horror", "action", "comedy", "crime", "thriller", "sci-fi", "adventure", "mystery"];

const words = (genres: unknown): string[] => ([] as unknown[]).concat(genres ?? []).flatMap((g) => String(g).split(/[,،]/)).map((g) => g.trim().toLowerCase()).filter(Boolean);
export const isMood = (genre: string) => words(genre).every((w) => MOODS.includes(w));
export const isClothing = (p: { isGallery?: boolean; genres?: unknown }) => {
  if (p.isGallery) return false;
  const all = words(p.genres);
  return all.some((w) => CLOTHES.includes(w)) || all.every((w) => MOODS.includes(w));
};

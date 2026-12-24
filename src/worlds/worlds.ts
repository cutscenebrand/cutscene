import type { Pace } from "../film/pace";
import type { WorldSet } from "./types";

export interface World {
  id: string;
  name: string;
  /** Finds the film's products by the name of their film or collection. */
  match: RegExp;
  line: string;
  /** The page's colour behind the scene, before it is drawn and without 3D. */
  back: string;
  /** What the words at the foot of the picture stand on, when the page's colour is too light for them. */
  deep?: string;
  /** Dark words on a pale scene. */
  pale?: boolean;
  /** Stops of the camera past the way out, indoors. */
  after?: number;
  /** What the last of those stops is called on the timeline. */
  inside?: string;
  /** Its own rhythm when it plays by itself. */
  pace: Pace;
  set: () => Promise<{ default: WorldSet }>;
}

/** Every film and series with a place of its own. */
export const WORLDS: World[] = [
  { id: "game-of-thrones", name: "Game of Thrones", match: /game of thrones|^got$/i, line: "امشي في التلج ونقّي رايتك", back: "#bce0f6", pale: true, pace: { open: 4, step: [3.4, 2.9, 3.2], flow: 0.65, end: 3.4 }, set: () => import("./sets/winter") },
  { id: "breaking-bad", name: "Breaking Bad", match: /breaking bad/i, line: "امشي في الصحرا وادخل العربية", after: 3, inside: "جوه العربية", back: "#f0c383", deep: "#f6d09a", pale: true, pace: { open: 3.8, step: [3, 2.5], flow: 0.6, end: 2.7 }, set: () => import("./sets/breakingBad") },
  { id: "stranger-things", name: "Stranger Things", match: /stranger things/i, line: "ادخل من الحيطة للعالم المقلوب", back: "#12060f", pace: { open: 3.9, step: [2.3, 3.1, 2.6], flow: 0.4, end: 3 }, set: () => import("./sets/strangerThings") },
  { id: "peaky-blinders", name: "Peaky Blinders", match: /peaky/i, line: "شارع المصانع في برمنجهام بالليل", back: "#1c1613", pace: { open: 3.8, step: [3, 2.6], flow: 0.8, end: 3 }, set: () => import("./sets/peakyBlinders") },
  { id: "the-godfather", name: "The Godfather", match: /godfather/i, line: "مكتب الدون، والخيوط كلها في إيده", back: "#140d08", pace: { open: 4.6, step: [3.7, 3.2], flow: 0.6, end: 3.4 }, set: () => import("./sets/godfather") },
  { id: "dexter", name: "Dexter", match: /dexter/i, line: "عدّي من ورا النايلون", back: "#dfe8ea", pale: true, pace: { open: 3.7, step: [3, 2.5], flow: 0.45, end: 2.8 }, set: () => import("./sets/dexter") },
  { id: "fight-club", name: "Fight Club", match: /fight club/i, line: "انزل البدروم، ومتتكلمش عنه", back: "#15130f", pace: { open: 5.4, step: [2.3, 1.8, 2.6], flow: 0.35, end: 2.2 }, set: () => import("./sets/fightClub") },
  { id: "spider-man", name: "Spider-Man", match: /spider/i, line: "اتأرجح بين ناطحات نيويورك", back: "#8f5a5c", deep: "#3a2a44", pace: { open: 3.6, step: [2.7, 2.4], flow: 0.4, end: 2.8 }, set: () => import("./sets/spiderMan") },
  { id: "attack-on-titan", name: "Attack on Titan", match: /attack on titan/i, line: "اطلع السور قبل ما يوصلوا", back: "#dfd3b8", deep: "#efe0c2", pale: true, pace: { open: 3.6, step: [2.9, 2.4], flow: 0.5, end: 3 }, set: () => import("./sets/attackOnTitan") },
  { id: "la-casa-de-papel", name: "La Casa de Papel", match: /casa de papel|money heist/i, line: "افتح الخزنة والفلوس بتمطّر", back: "#2a0808", pace: { open: 3.8, step: [3.1, 2.8, 2.4, 2.1], flow: 0.5, end: 2.8 }, set: () => import("./sets/casaDePapel") },
  { id: "the-punisher", name: "The Punisher", match: /punisher/i, line: "الجمجمة على الحيطة والمطر برّه", back: "#0c0d0f", pace: { open: 3.7, step: [3, 2.5, 2.5], flow: 0.4, end: 2.8 }, set: () => import("./sets/punisher") },
  { id: "demon-slayer", name: "Demon Slayer", match: /demon slayer|kimetsu/i, line: "اطلع السلم تحت الوستارية", back: "#0f1230", pace: { open: 3.7, step: [2.8, 2.8, 2.2], flow: 0.4, end: 3 }, set: () => import("./sets/demonSlayer") },
  { id: "michael-jackson", name: "Michael Jackson", match: /^michael( jackson)?$/i, line: "الأرض بتنوّر مع كل خطوة", back: "#070a1c", pace: { open: 4.1, step: 2.56, flow: 0.45, end: 2.56 }, set: () => import("./sets/michael") },
  { id: "the-walking-dead", name: "The Walking Dead", match: /walking dead/i, line: "الطريق لأتلانتا، ومتفتحش الباب", back: "#cfcbb0", deep: "#ece6cc", pale: true, pace: { open: 4.3, step: [3.2, 2.8], flow: 0.85, end: 3.4 }, set: () => import("./sets/walkingDead") },
];

export const worldNamed = (name?: string | null) => (name ? WORLDS.find((w) => w.match.test(name.trim())) : undefined);
export const worldOf = (product: any) => worldNamed(product?.franchise) ?? worldNamed(product?.collection_name);
/** The page of a film: its own world if it has one, its part of the shop if not. */
export const filmLink = (name: string) => { const world = worldNamed(name); return world ? `/world/${world.id}` : `/shop?franchise=${encodeURIComponent(name)}`; };

const kindWords = (product: any) => [product?.category, product?.title, ...(Array.isArray(product?.genres) ? product.genres : [product?.genres])].map((v) => String(v || "").toLowerCase()).join(" ");
/** Which solid thing a product is. */
export const kindOf = (product: any): "garment" | "poster" | "notebook" | "sticker" =>
  product?.isGallery ? "poster" : /notebook|نوت بوك/.test(kindWords(product)) ? "notebook" : /sticker|استيكر/.test(kindWords(product)) ? "sticker" : "garment";

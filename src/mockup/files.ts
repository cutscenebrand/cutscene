import type { ProductKind } from "../constants/productKinds";

export type Side = "a" | "b";
/** One product's pictures: its first side (front, cover, art) and maybe its second (back, inner page). */
export interface Pair { a?: File; b?: File; title: string; film: string }

const WORDS = { front: "front|قدام|وش|الوش", back: "back|ورا|ضهر|الضهر", cover: "cover|غلاف|الغلاف", page: "inside|inner|page|paper|جوه|جوا|ورقة|الورقة|صفحة|الصفحة" };
const tail = (words: string) => new RegExp(`(?:^|[\\s_\\-.()]+)(?:${words})[\\s)]*$`, "i");
const FIRST = tail(`${WORDS.front}|${WORDS.cover}`), SECOND = tail(`${WORDS.back}|${WORDS.page}`);
/** Names that phones, chats and design tools give, which say nothing about the design. */
const JUNK = /^(?:img|image|photo|pic|picture|screenshot|screen shot|whatsapp|dsc|dcim|untitled|unnamed|download|file|copy|design|artboard|asset|layer|صورة|تصميم)?[\s\d()._\-:,]*(?:copy|at|am|pm|wa\d+)?[\s\d()._\-:,apm]*$/i;
const HASH = /^[0-9a-f]{8}[0-9a-f\s-]{6,}$/i;

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** "breaking-bad_danger_back.png" is the back of "danger", from Breaking Bad. */
export function readName(file: string, films: string[]) {
  const base = file.replace(/\.[a-z0-9]{2,5}$/i, "").trim(), side: Side | null = SECOND.test(base) ? "b" : FIRST.test(base) ? "a" : null;
  const words = (side ? base.replace(side === "b" ? SECOND : FIRST, "") : base).replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();
  const film = [...films].sort((x, y) => y.length - x.length).find((f) => f.length > 2 && ` ${plain(words)} `.includes(` ${plain(f)} `)) ?? "";
  // The film's own name is not repeated in the title, unless it is all there is.
  const rest = film ? words.replace(new RegExp(plain(film).split(" ").join("[^\\p{L}\\p{N}]+"), "iu"), "").replace(/\s+/g, " ").trim() : words;
  const title = [rest, words].find((t) => t && !JUNK.test(t) && !HASH.test(t)) ?? "";
  return { key: plain(words), side, film, title };
}

/** Sorts a pile of files into products. `every2`: the files come in pairs, one after the other. */
export function pairUp(files: File[], kind: ProductKind, films: string[], every2: boolean): Pair[] {
  const sorted = [...files].sort((x, y) => x.name.localeCompare(y.name, undefined, { numeric: true }));
  if (kind === "poster" || kind === "sticker") return sorted.map((a) => { const { title, film } = readName(a.name, films); return { a, title, film }; });
  if (every2) {
    const pairs: Pair[] = [];
    for (let i = 0; i < sorted.length; i += 2) {
      const one = readName(sorted[i].name, films), two = sorted[i + 1] && readName(sorted[i + 1].name, films), turned = one.side === "b" || two?.side === "a";
      pairs.push({ a: turned ? sorted[i + 1] : sorted[i], b: turned ? sorted[i] : sorted[i + 1], title: one.title || two?.title || "", film: one.film || two?.film || "" });
    }
    return pairs;
  }
  const open = new Map<string, Pair>(), out: Pair[] = [];
  for (const file of sorted) {
    const { key, side, film, title } = readName(file.name, films), slot: Side = side ?? "a", have = side ? open.get(key) : undefined;
    if (have && !have[slot]) { have[slot] = file; continue; }
    const pair: Pair = { title, film, [slot]: file };
    out.push(pair);
    if (side) open.set(key, pair);
  }
  // "danger.png" with "danger back.png" is one product too.
  for (const pair of [...out]) {
    if (!pair.b || pair.a) continue;
    const key = readName(pair.b.name, films).key, front = out.find((p) => p !== pair && p.a && !p.b && readName(p.a.name, films).key === key);
    if (front) { front.b = pair.b; out.splice(out.indexOf(pair), 1); }
  }
  return out;
}

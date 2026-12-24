/**
 * Adds films and products to the shop's database from one JSON file.
 *
 *   npx tsx scripts/add.ts drafts/new.json            checks everything and shows what would be added, writes nothing
 *   npx tsx scripts/add.ts drafts/new.json --write    adds it
 *
 * { "films": [{ "name", "category", "poster", "description"?, "soon"? }],
 *   "products": [{ "type", "title", "film"?, "picture", "price"?, "description"?, "sizes"?, "colors"?: [{ "name", "picture" }], "more"?: [], "soon"?, "hidden"?, "stock"? }] }
 */
import crypto from "crypto";
import fs from "fs";
import { BOX_OFFICE } from "../src/constants/boxOffice";
import { KINDS as SHOP_KINDS } from "../src/constants/productKinds";

const [file, ...flags] = process.argv.slice(2), write = flags.includes("--write");
if (!file) { console.error("Usage: npx tsx scripts/add.ts <file.json> [--write]"); process.exit(1); }

const KINDS: Record<string, (typeof SHOP_KINDS)[keyof typeof SHOP_KINDS]> = SHOP_KINDS;
// The database layer prints every question it asks; only the report below matters here.
const say = console.log.bind(console); console.log = () => {};
const bad: string[] = [], warn: string[] = [], text = (v: unknown) => String(v ?? "").trim();
const driveId = (url: string) => url.match(/(?:\/d\/|[?&]id=)([\w-]{20,})/)?.[1];

/** Asks for the picture the way the site does, and looks at what comes back. */
async function look(url: string, who: string, garment: boolean) {
  if (!/^https?:\/\//.test(url)) { if (url.startsWith("/") && fs.existsSync(`public${url}`)) return; bad.push(`${who}: "${url}" is neither a link nor a file in public/`); return; }
  const id = driveId(url), src = id ? `https://lh3.googleusercontent.com/d/${id}=w800-rw` : url;
  try {
    const r = await fetch(src, { headers: { "User-Agent": "asset-fetch/1.0" }, signal: AbortSignal.timeout(20000) }), type = r.headers.get("content-type") ?? "";
    if (!r.ok || !type.startsWith("image/")) { bad.push(`${who}: the picture does not open (${r.status}${id ? ", share the Drive file with anyone who has the link" : ""})`); return; }
    const d = Buffer.from(await r.arrayBuffer());
    // WebP says in its header whether it has see-through parts. A garment needs them: the 3D cloth is cut from the picture's outline.
    const clear = d.toString("latin1", 12, 16) === "VP8X" ? Boolean(d[20] & 16) : d.toString("latin1", 12, 16) === "VP8L" ? Boolean(d[24] & 16) : null;
    if (garment && clear === false) warn.push(`${who}: the picture has a background. Cut it out (transparent PNG) or the shop shows a flat picture instead of solid cloth`);
  } catch (error: any) { bad.push(`${who}: the picture did not answer (${error?.name})`); }
}

(async () => {
  const draft = JSON.parse(fs.readFileSync(file, "utf8")), films: any[] = draft.films ?? [], products: any[] = draft.products ?? [];
  const { db } = await import("../src/server/db");
  const known = (await db.execute("SELECT id, name, category FROM collections")).rows as any[], have = (await db.execute("SELECT title, genres, franchise FROM products")).rows as any[];
  const same = (a: unknown, b: unknown) => text(a).toLowerCase() === text(b).toLowerCase(), filmOf = (name: string) => known.find((c) => same(c.name, name));

  for (const f of films) {
    if (!text(f.name)) bad.push("A film has no name"); else if (filmOf(f.name)) bad.push(`Film "${f.name}" is already there`);
    if (!BOX_OFFICE.some((s) => s.id === f.category)) bad.push(`Film "${f.name}": category must be one of ${BOX_OFFICE.map((s) => s.id).join(" / ")}`);
    if (!text(f.poster)) bad.push(`Film "${f.name}" has no poster`); else await look(f.poster, `Film "${f.name}"`, false);
  }
  await Promise.all(products.map(async (p, i) => {
    const kind = KINDS[p.type], who = `${i + 1}. ${text(p.title) || "(no title)"}`;
    if (!kind) { bad.push(`${who}: type must be one of ${Object.keys(KINDS).join(" / ")}`); return; }
    if (!text(p.title)) bad.push(`${who}: no title`);
    if (p.price !== undefined && !(Number(p.price) > 0)) bad.push(`${who}: price must be a number above zero`);
    if (p.film && !filmOf(p.film) && !films.some((f) => same(f.name, p.film))) bad.push(`${who}: film "${p.film}" is neither in the shop nor in this file. In the shop: ${known.map((c) => c.name).join(", ")}`);
    if (!p.film) warn.push(`${who}: no film, so it hangs in the Cutscene foyer`);
    if (have.some((h) => same(h.title, p.title) && String(h.genres).includes(kind.genre) && same(h.franchise, p.film))) bad.push(`${who}: the shop already has a ${p.type} with this title`);
    if (!text(p.picture)) { bad.push(`${who}: no picture`); return; }
    const cloth = p.type === "tshirt" || p.type === "hoodie";
    await look(p.picture, who, cloth); for (const c of p.colors ?? []) await look(text(c.picture), `${who} (${c.name})`, cloth); for (const m of p.more ?? []) await look(text(m), `${who} (extra)`, false);
  }));

  say(`\nDatabase: ${process.env.CLOUDFLARE_WORKER_URL ? new URL(process.env.CLOUDFLARE_WORKER_URL).host : "the live shop"}`);
  for (const f of films) say(`  film     ${f.name}  [${f.category}]${f.soon ? "  coming soon" : ""}`);
  for (const p of products) { const k = KINDS[p.type]; if (k) say(`  ${p.type.padEnd(8)} ${p.title}  ${p.price ?? k.price} EGP  ${p.film ?? "no film"}  ${(p.sizes ?? k.sizes).join(" ")}${p.soon ? "  coming soon" : ""}${p.hidden ? "  hidden" : ""}`); }
  warn.forEach((w) => say(`  ! ${w}`));
  if (bad.length) { say("\nNothing was written. Fix these first:"); bad.forEach((b) => say(`  x ${b}`)); process.exit(1); }
  if (!write) { say("\nAll good. Nothing was written: add --write to put it in the shop."); process.exit(0); }

  for (const f of films) {
    const id = crypto.randomUUID();
    await db.execute({ sql: "INSERT INTO collections (id, name, poster_url, description, spotify_url, status, has_sub_collections, sub_collections, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", args: [id, text(f.name), f.poster, f.description ?? null, null, f.soon ? "coming_soon" : "available", 0, null, f.category] });
    known.push({ id, name: text(f.name), category: f.category }); say(`+ film ${f.name}`);
  }
  for (const p of products) {
    const k = KINDS[p.type], film = p.film ? filmOf(p.film) : null, id = crypto.randomUUID(), stock = Number(p.stock ?? 100);
    const row: Record<string, unknown> = { id, title: text(p.title), description: p.description ?? "", price: Number(p.price ?? k.price), genres: JSON.stringify([k.genre]), image_main: p.picture, image_trailer: null, images: JSON.stringify(p.more ?? []), colors: JSON.stringify((p.colors ?? []).map((c: any) => ({ name: c.name, image: c.picture, secondaryImage: "" }))), has_color_variants: p.colors?.length ? 1 : 0, sizes: JSON.stringify(p.sizes ?? k.sizes), inventory_s: stock, inventory_m: stock, inventory_l: stock, is_box_office_hit: 0, is_coming_soon: p.soon ? 1 : 0, is_hidden: p.hidden ? 1 : 0, franchise: film?.name ?? null, collection_id: film?.id ?? null, sub_collection: null, season: "all-season", is_gallery: k.gallery ? 1 : 0, bts_content: "null" };
    await db.execute({ sql: `INSERT INTO products (${Object.keys(row).join(", ")}) VALUES (${Object.keys(row).map(() => "?").join(", ")})`, args: Object.values(row) as any[] });
    const back = (await db.execute({ sql: "SELECT id FROM products WHERE id = ?", args: [id] })).rows; say(back.length ? `+ ${p.type} ${p.title}  /#/product/${id}` : `x ${p.title} was not saved`); if (!back.length) process.exitCode = 1;
  }
  process.exit();
})().catch((error) => { console.error("Stopped:", error?.message ?? error); process.exit(1); });

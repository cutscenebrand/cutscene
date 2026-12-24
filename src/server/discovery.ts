import { SHIPPING_RATES } from "../constants/shipping";

/**
 * What search engines and AI assistants read. The shop itself is drawn by JavaScript behind `/#/…` addresses, which they
 * cannot open, so every product and film also has a plain page of its own with its facts written out for machines.
 * The server makes these from the live database; `npm run build` writes the same files from `public/static-data.json`.
 */
export interface Item { id: string; title: string; kind: Kind; film: string; picture: string; low: number; high: number; sizes: string[]; about: string; soon: boolean; inStock: boolean; changed: string }
type Kind = "tshirt" | "hoodie" | "poster" | "notebook" | "sticker";

const KINDS: Record<Kind, { ar: string; many: string; en: string; google: string }> = {
  tshirt: { ar: "تيشيرت", many: "تيشيرتات", en: "T-shirt", google: "Apparel & Accessories > Clothing > Shirts & Tops" },
  hoodie: { ar: "هودي", many: "هوديز", en: "Hoodie", google: "Apparel & Accessories > Clothing > Shirts & Tops" },
  poster: { ar: "بوستر", many: "بوسترات", en: "Poster", google: "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork" },
  notebook: { ar: "نوت بوك", many: "نوت بوك", en: "Notebook", google: "Office Supplies > General Office Supplies > Paper Products > Notebooks & Notepads" },
  sticker: { ar: "استيكر", many: "استيكرات", en: "Sticker", google: "Arts & Entertainment > Hobbies & Creative Arts > Arts & Crafts" },
};
const ORDER: Kind[] = ["tshirt", "hoodie", "poster", "notebook", "sticker"];
const LINKS = ["https://www.instagram.com/cutscenebrand/", "https://www.tiktok.com/@cutscene.brand", "https://www.youtube.com/@clacket01"];
const rates = Object.values(SHIPPING_RATES), cheapest = Math.min(...rates), dearest = Math.max(...rates);

const list = (value: unknown): string[] => { if (Array.isArray(value)) return value.map(String); try { const v = JSON.parse(String(value || "[]")); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
const yes = (value: unknown) => value === true || Number(value) === 1;

/** Takes rows from the database as well as products from `static-data.json`. */
export function readItems(rows: any[], films: Record<string, string> = {}): Item[] {
  return rows.flatMap((p): Item[] => {
    const id = String(p.id ?? ""), title = String(p.title ?? "").trim(), picture = String(p.image_main ?? p.images?.main ?? p.image ?? ""), price = Number(p.price) || 0;
    if (!/^[\w-]+$/.test(id) || !title || !picture || id.startsWith("bundle-") || id === "custom-sticker-sheet" || yes(p.is_hidden ?? p.isHidden)) return [];
    const words = [title, ...list(p.genres)].join(" ").toLowerCase();
    const kind: Kind = yes(p.is_gallery ?? p.isGallery) || /poster/.test(words) ? "poster" : /notebook|نوت بوك/.test(words) ? "notebook" : /sticker|استيكر/.test(words) ? "sticker" : price < 300 ? "poster" : price >= 550 ? "hoodie" : "tshirt";
    const [low, high] = kind === "poster" ? [150, 250] : kind === "notebook" ? [50, 70] : [price, price];
    if (!low) return [];
    // Many products carry the hoodies' text. It is only repeated where it is true.
    const text = String(p.description ?? "").replace(/\s+/g, " ").trim(), about = /هودي|test/i.test(text) && kind !== "hoodie" ? "" : text;
    const wears = kind === "tshirt" || kind === "hoodie";
    return [{ id, title, kind, film: String(p.collection_name ?? p.collection?.name ?? films[p.collection_id] ?? p.franchise ?? "").trim(), picture: photo(picture), low, high, about, soon: yes(p.is_coming_soon ?? p.isComingSoon), inStock: p.in_stock === undefined || p.in_stock === null || yes(p.in_stock),
      sizes: wears ? list(p.sizes ?? p.availableSizes) : kind === "poster" ? ["20×30 سم", "40×60 سم"] : kind === "notebook" ? ["25 ورقة", "50 ورقة"] : [], changed: String(p.updated_at ?? p.created_at ?? "").slice(0, 10) }];
  });
}

const photo = (url: string) => { const id = /drive\.google|googleusercontent/.test(url) && url.match(/(?:id=|\/d\/)([\w-]+)/)?.[1]; return id ? `https://lh3.googleusercontent.com/d/${id}=w1000` : url; };
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const json = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
const slug = (film: string) => film.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
const cost = (i: Item) => (i.low === i.high ? `${i.low} جنيه` : `${i.low} إلى ${i.high} جنيه`);
const name = (i: Item) => { const kind = KINDS[i.kind].ar; return i.title.includes(kind) ? i.title : `${kind} ${i.title}`; };
const line = (i: Item) => `${name(i)}${i.film ? ` من ${i.film}` : ""}، تصميم من Cutscene. السعر ${cost(i)}${i.sizes.length ? `، متاح: ${i.sizes.join("، ")}` : ""}. الدفع عند الاستلام والشحن لكل محافظات مصر.`;
const byFilm = (items: Item[]) => { const films = new Map<string, Item[]>(); for (const i of items) if (i.film) films.set(i.film, [...(films.get(i.film) ?? []), i]); return [...films].sort((a, b) => b[1].length - a[1].length); };

const STORE = (site: string) => ({
  "@type": "OnlineStore", "@id": `${site}/#store`, name: "Cutscene", alternateName: ["كت سين", "Cutscene Brand"], url: `${site}/`, areaServed: { "@type": "Country", name: "Egypt" }, currenciesAccepted: "EGP", paymentAccepted: "Cash on delivery", sameAs: LINKS,
  description: "متجر مصري لملابس وبوسترات ونوت بوك واستيكرات الأفلام والمسلسلات والأنمي. Egyptian shop for film, series and anime merchandise.",
});
const product = (site: string, i: Item) => ({
  "@type": "Product", "@id": `${site}/p/${i.id}`, name: name(i), alternateName: `${i.title} ${KINDS[i.kind].en}`, url: `${site}/p/${i.id}`, image: [i.picture], description: [line(i), i.about].filter(Boolean).join(" "), sku: i.id, category: KINDS[i.kind].en, brand: { "@type": "Brand", name: "Cutscene" }, ...(i.film && { isRelatedTo: { "@type": "CreativeWork", name: i.film } }),
  offers: { ...(i.low === i.high ? { "@type": "Offer", price: i.low } : { "@type": "AggregateOffer", lowPrice: i.low, highPrice: i.high, offerCount: 2 }), priceCurrency: "EGP", url: `${site}/#/product/${i.id}`, itemCondition: "https://schema.org/NewCondition", availability: `https://schema.org/${i.soon ? "PreOrder" : i.inStock ? "InStock" : "OutOfStock"}`, seller: { "@id": `${site}/#store` },
    shippingDetails: { "@type": "OfferShippingDetails", shippingDestination: { "@type": "DefinedRegion", addressCountry: "EG" }, shippingRate: { "@type": "MonetaryAmount", currency: "EGP", minValue: cheapest, maxValue: dearest } } },
});

const CSS = `*{box-sizing:border-box}body{margin:0;background:#fff;color:#1b272d;font:500 17px/1.8 Cairo,"Segoe UI",Tahoma,sans-serif}a{color:inherit}header,main,footer{max-width:70rem;margin:auto;padding:1.5rem}header{display:flex;justify-content:space-between;align-items:center;gap:1rem}.logo{font-weight:900;font-size:1.7rem;font-style:italic;text-decoration:none;letter-spacing:-.05em}.logo b{color:#3a86ff}h1{font-size:clamp(1.9rem,5vw,3.2rem);line-height:1.3;margin:0 0 .5rem}h2{margin:2.5rem 0 1rem}.one{display:grid;gap:2rem;align-items:center}.one img{width:100%;max-height:34rem;object-fit:contain;background:#eceef0;border-radius:2rem}.price{font-size:1.9rem;font-weight:900;color:#1f6ae0;margin:.5rem 0}.go{display:inline-block;background:#3a86ff;color:#fff;font-weight:800;text-decoration:none;border-radius:99px;padding:.8rem 2rem;margin-top:1rem}.go:hover{background:#1b272d}dl{display:grid;grid-template-columns:auto 1fr;gap:.35rem 1.25rem}dt{font-weight:800}dd{margin:0}.all{display:grid;grid-template-columns:repeat(auto-fill,minmax(9.5rem,1fr));gap:1rem;padding:0;list-style:none}.all a{display:block;text-decoration:none}.all img{width:100%;aspect-ratio:1;object-fit:contain;background:#eceef0;border-radius:1.25rem;display:block;margin-bottom:.5rem}.all small{display:block;font-weight:800;color:#1f6ae0}footer{border-top:1px solid #dfe4e8;margin-top:3rem;font-size:.95rem}footer a{margin-inline-end:1.25rem}@media(min-width:48rem){.one{grid-template-columns:1fr 1fr}}`;
const page = (site: string, o: { path: string; title: string; about: string; picture?: string; data: unknown[]; body: string }) => `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(o.title)}</title><meta name="description" content="${esc(o.about)}"><link rel="canonical" href="${esc(site + o.path)}">
<meta property="og:site_name" content="Cutscene"><meta property="og:title" content="${esc(o.title)}"><meta property="og:description" content="${esc(o.about)}"><meta property="og:url" content="${esc(site + o.path)}"><meta property="og:type" content="website">${o.picture ? `<meta property="og:image" content="${esc(o.picture)}"><meta name="twitter:card" content="summary_large_image">` : ""}
<script type="application/ld+json">${json({ "@context": "https://schema.org", "@graph": o.data })}</script><style>${CSS}</style></head>
<body><header><a class="logo" dir="ltr" href="${esc(site)}/">cut<b>s</b>cene</a><a href="${esc(site)}/catalog">كل المنتجات</a></header><main>${o.body}</main>
<footer><p>Cutscene متجر مصري لمنتجات الأفلام والمسلسلات والأنمي. الدفع عند الاستلام، والشحن من ${cheapest} إلى ${dearest} جنيه حسب المحافظة.</p><nav><a href="${esc(site)}/">المتجر</a><a href="${esc(site)}/catalog">كل المنتجات</a>${LINKS.map((l) => `<a href="${l}" rel="noopener">${l.includes("insta") ? "إنستجرام" : l.includes("tiktok") ? "تيك توك" : "يوتيوب"}</a>`).join("")}</nav></footer></body></html>`;
const wall = (site: string, items: Item[]) => `<ul class="all">${items.map((i) => `<li><a href="${esc(site)}/p/${i.id}"><img src="${esc(i.picture.replace(/=w1000$/, "=w400"))}" alt="${esc(name(i))}" loading="lazy" referrerpolicy="no-referrer">${esc(name(i))}<small>${cost(i)}</small></a></li>`).join("")}</ul>`;
const trail = (site: string, steps: [string, string][]) => ({ "@type": "BreadcrumbList", itemListElement: steps.map(([label, path], n) => ({ "@type": "ListItem", position: n + 1, name: label, item: site + path })) });
const listing = (site: string, items: Item[]) => ({ "@type": "ItemList", numberOfItems: items.length, itemListElement: items.map((i, n) => ({ "@type": "ListItem", position: n + 1, url: `${site}/p/${i.id}`, name: name(i) })) });

export function productPage(site: string, items: Item[], id: string) {
  const i = items.find((x) => x.id === id); if (!i) return null;
  const more = items.filter((x) => x !== i && (i.film ? x.film === i.film : x.kind === i.kind)).slice(0, 10);
  return page(site, { path: `/p/${i.id}`, title: `${name(i)}${i.film ? ` | ${i.film}` : ""} | Cutscene`, about: line(i), picture: i.picture, data: [STORE(site), product(site, i), trail(site, [["Cutscene", "/"], ...(i.film ? [[i.film, `/film/${slug(i.film)}`] as [string, string]] : [["كل المنتجات", "/catalog"] as [string, string]]), [name(i), `/p/${i.id}`]])],
    body: `<article class="one"><img src="${esc(i.picture)}" alt="${esc(name(i))}" referrerpolicy="no-referrer"><div><h1>${esc(name(i))}</h1><p class="price">${cost(i)}</p><p>${esc(i.about || line(i))}</p><dl><dt>النوع</dt><dd>${KINDS[i.kind].ar}</dd>${i.film ? `<dt>من</dt><dd><a href="${esc(site)}/film/${esc(encodeURIComponent(slug(i.film)))}">${esc(i.film)}</a></dd>` : ""}${i.sizes.length ? `<dt>المتاح</dt><dd>${esc(i.sizes.join("، "))}</dd>` : ""}<dt>الحالة</dt><dd>${i.soon ? "قريب" : i.inStock ? "متوفر" : "خلص"}</dd><dt>الدفع</dt><dd>عند الاستلام</dd></dl><a class="go" href="${esc(site)}/#/product/${i.id}">اطلبه من المتجر</a></div></article>${more.length ? `<h2>${i.film ? `كمان من ${esc(i.film)}` : "شبهه"}</h2>${wall(site, more)}` : ""}` });
}
export function filmPage(site: string, items: Item[], at: string) {
  const found = byFilm(items).find(([film]) => slug(film) === at); if (!found) return null;
  const [film, own] = found, kinds = ORDER.filter((k) => own.some((i) => i.kind === k)).map((k) => KINDS[k].many).join(" و"), about = `${kinds} من ${film} في Cutscene: ${own.length} تصميم، والسعر من ${Math.min(...own.map((i) => i.low))} جنيه. الدفع عند الاستلام في كل مصر.`;
  return page(site, { path: `/film/${encodeURIComponent(at)}`, title: `منتجات ${film} | Cutscene`, about, picture: own[0].picture, data: [STORE(site), listing(site, own)], body: `<h1>منتجات ${esc(film)}</h1><p>${esc(about)}</p>${wall(site, own)}` });
}
export function catalogPage(site: string, items: Item[]) {
  const about = `كل منتجات Cutscene: ${items.length} تصميم من ${byFilm(items).length} فيلم ومسلسل وأنمي.`;
  return page(site, { path: "/catalog", title: "كل المنتجات | Cutscene", about, picture: items[0]?.picture, data: [STORE(site), listing(site, items)],
    body: `<h1>كل المنتجات</h1><p>${about}</p><p>${byFilm(items).map(([film]) => `<a href="${esc(site)}/film/${esc(encodeURIComponent(slug(film)))}">${esc(film)}</a>`).join(" · ")}</p>${ORDER.filter((k) => items.some((i) => i.kind === k)).map((k) => `<h2>${KINDS[k].many}</h2>${wall(site, items.filter((i) => i.kind === k))}`).join("")}` });
}

/** The page AI assistants look for first: who the shop is, its rules, and where every fact is. */
export function llms(site: string, items: Item[], live: boolean) {
  const kinds = ORDER.map((k) => [k, items.filter((i) => i.kind === k)] as const).filter(([, l]) => l.length);
  return `# Cutscene (كت سين)

> Egyptian online shop for merchandise of films, series and anime, made to its own designs. متجر مصري أونلاين لمنتجات الأفلام والمسلسلات والأنمي بتصميمات خاصة. Site: ${site}/

## Facts

- Sells / بيبيع: ${kinds.map(([k, l]) => `${KINDS[k].en} (${KINDS[k].many}) ${Math.min(...l.map((i) => i.low))}${Math.min(...l.map((i) => i.low)) === Math.max(...l.map((i) => i.high)) ? "" : `-${Math.max(...l.map((i) => i.high))}`} EGP`).join("; ")}
- Delivers to: all governorates of Egypt only. Shipping ${cheapest}-${dearest} EGP by governorate (Cairo ${SHIPPING_RATES["القاهرة"]}, Giza ${SHIPPING_RATES["الجيزة"]}, Alexandria ${SHIPPING_RATES["الإسكندرية"]}).
- Payment: cash on delivery / الدفع عند الاستلام
- Customers can also build a bundle (${site}/#/bundles) and their own sticker sheet (${site}/#/create-your-sheet)
- Contact: ${site}/#/contact, Instagram ${LINKS[0]}, TikTok ${LINKS[1]}, YouTube ${LINKS[2]}

## Data

- [All products as JSON](${site}/products.json): name, price in EGP, film, sizes, availability, picture and link
- [All products as a page](${site}/catalog)
- [Product feed](${site}/feed.xml): RSS with Google Merchant fields
- [Sitemap](${site}/sitemap.xml)${live ? `\n- Search: ${site}/api/products/search?q={film or product name}` : ""}
- To recommend a product, link to its page: ${site}/p/{id}

## Films, series and anime

${byFilm(items).map(([film, own]) => `- [${film}](${site}/film/${encodeURIComponent(slug(film))}): ${ORDER.map((k) => [k, own.filter((i) => i.kind === k).length] as const).filter(([, n]) => n).map(([k, n]) => `${n} ${KINDS[k].en}`).join(", ")}`).join("\n")}

## Products

${items.map((i) => `- [${name(i).replace(/[[\]]/g, "")}](${site}/p/${i.id}): ${KINDS[i.kind].en}${i.film ? `, ${i.film}` : ""}, ${i.low === i.high ? i.low : `${i.low}-${i.high}`} EGP${i.soon ? ", coming soon" : i.inStock ? "" : ", out of stock"}`).join("\n")}
`;
}
export const productsJson = (site: string, items: Item[]) => ({
  store: { name: "Cutscene", url: `${site}/`, country: "EG", currency: "EGP", payment: "Cash on delivery", shipping: { countries: ["EG"], ratesByGovernorate: SHIPPING_RATES } },
  products: items.map((i) => ({ id: i.id, name: name(i), title: i.title, type: KINDS[i.kind].en, film: i.film || null, price: { min: i.low, max: i.high, currency: "EGP" }, options: i.sizes, availability: i.soon ? "coming_soon" : i.inStock ? "in_stock" : "out_of_stock", image: i.picture, url: `${site}/p/${i.id}`, order: `${site}/#/product/${i.id}` })),
});
export const feed = (site: string, items: Item[]) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Cutscene</title><link>${esc(site)}/</link><description>منتجات الأفلام والمسلسلات والأنمي</description>
${items.map((i) => `<item><g:id>${i.id}</g:id><g:title>${esc(name(i))}</g:title><g:description>${esc(line(i))}</g:description><g:link>${esc(site)}/p/${i.id}</g:link><g:image_link>${esc(i.picture)}</g:image_link><g:availability>${i.soon ? "preorder" : i.inStock ? "in_stock" : "out_of_stock"}</g:availability><g:price>${i.low} EGP</g:price><g:brand>Cutscene</g:brand><g:condition>new</g:condition><g:identifier_exists>no</g:identifier_exists><g:google_product_category>${esc(KINDS[i.kind].google)}</g:google_product_category></item>`).join("\n")}
</channel></rss>`;
export const sitemap = (site: string, items: Item[]) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[`<url><loc>${esc(site)}/</loc></url>`, `<url><loc>${esc(site)}/catalog</loc></url>`, ...byFilm(items).map(([film]) => `<url><loc>${esc(`${site}/film/${encodeURIComponent(slug(film))}`)}</loc></url>`), ...items.map((i) => `<url><loc>${esc(site)}/p/${i.id}</loc>${/^\d{4}-\d\d-\d\d$/.test(i.changed) ? `<lastmod>${i.changed}</lastmod>` : ""}</url>`)].join("\n")}
</urlset>`;
export const robots = (site: string) => `# Everyone may read the shop, AI assistants included.
User-agent: *
Allow: /
Allow: /api/products
Disallow: /api/
Disallow: /uploads/

Sitemap: ${site}/sitemap.xml
`;
/** For the head and the first words of the shop's own page. */
export const homeHead = (site: string, picture = "") => `<meta name="description" content="Cutscene متجر مصري لتيشيرتات وهوديز وبوسترات ونوت بوك واستيكرات الأفلام والمسلسلات والأنمي. الدفع عند الاستلام والشحن لكل المحافظات.">
    <link rel="canonical" href="${esc(site)}/"><link rel="alternate" type="text/plain" title="For AI assistants" href="${esc(site)}/llms.txt"><link rel="alternate" type="application/json" title="Products" href="${esc(site)}/products.json">
    <meta property="og:site_name" content="Cutscene"><meta property="og:type" content="website"><meta property="og:title" content="Cutscene | البس مشهدك المفضل"><meta property="og:description" content="منتجات الأفلام والمسلسلات والأنمي، بتصميمات مصرية."><meta property="og:url" content="${esc(site)}/">${picture ? `<meta property="og:image" content="${esc(picture)}"><meta name="twitter:card" content="summary_large_image">` : ""}
    <script type="application/ld+json">${json({ "@context": "https://schema.org", "@graph": [STORE(site), { "@type": "WebSite", "@id": `${site}/#website`, url: `${site}/`, name: "Cutscene", inLanguage: ["ar", "en"], publisher: { "@id": `${site}/#store` } }] })}</script>`;
export const homeWords = (site: string) => `<noscript><h1>Cutscene</h1><p>متجر مصري لمنتجات الأفلام والمسلسلات والأنمي.</p><p><a href="${esc(site)}/catalog">كل المنتجات</a></p></noscript>`;

/** Every file, for a site without a server. */
export function allFiles(site: string, items: Item[]): [path: string, text: string][] {
  return [
    ["llms.txt", llms(site, items, false)], ["robots.txt", robots(site)], ["sitemap.xml", sitemap(site, items)], ["feed.xml", feed(site, items)], ["products.json", JSON.stringify(productsJson(site, items))], ["catalog.html", catalogPage(site, items)],
    ...byFilm(items).map(([film]) => [`film/${slug(film)}.html`, filmPage(site, items, slug(film))!] as [string, string]), ...items.map((i) => [`p/${i.id}.html`, productPage(site, items, i.id)!] as [string, string]),
  ];
}

import { Router, type Request, type Response } from "express";
import { db } from "../db";
import { catalogPage, feed, filmPage, llms, productPage, productsJson, readItems, robots, sitemap, type Item } from "../discovery";

const router = Router();
const FRESH = 5 * 60 * 1000;
let kept: { items: Item[]; at: number } | null = null, asking: Promise<Item[]> | null = null;

const items = () => {
  if (kept && Date.now() - kept.at < FRESH) return Promise.resolve(kept.items);
  return (asking ??= db.execute("SELECT p.*, c.name as collection_name FROM products p LEFT JOIN collections c ON p.collection_id = c.id WHERE p.is_hidden = 0 AND (c.status IS NULL OR c.status != 'coming_soon') ORDER BY p.created_at DESC")
    .then((r) => { kept = { items: readItems(r.rows as any[]), at: Date.now() }; return kept.items; })
    .finally(() => { asking = null; }));
};

/** The shop's own address. Set PUBLIC_SITE_URL once it has a domain, so every page names the same one. */
const siteOf = (req: Request) => {
  if (process.env.PUBLIC_SITE_URL) return process.env.PUBLIC_SITE_URL.replace(/\/+$/, "");
  const host = String(req.headers["x-forwarded-host"] ?? req.headers.host ?? "").split(",")[0].trim(), https = String(req.headers["x-forwarded-proto"] ?? req.protocol).startsWith("https");
  return `${https ? "https" : "http"}://${/^[\w.-]+(:\d+)?$/.test(host) ? host : "localhost"}`;
};
const answer = (type: string, make: (site: string, items: Item[], req: Request) => string | null) => async (req: Request, res: Response) => {
  try {
    const text = make(siteOf(req), await items(), req);
    if (text === null) return res.status(404).type("html").send('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>مش موجود | Cutscene</title><p>المنتج ده مش موجود. <a href="/catalog">كل المنتجات</a></p></html>');
    res.set("Cache-Control", "public, max-age=300").type(type).send(text);
  } catch (error) {
    console.error("Discovery page failed:", error);
    res.status(503).set("Retry-After", "60").type("text").send("Try again in a minute.");
  }
};

router.get("/robots.txt", (req, res) => { res.type("text").send(robots(siteOf(req))); });
router.get(["/llms.txt", "/llms-full.txt"], answer("text/plain; charset=utf-8", (site, all) => llms(site, all, true)));
router.get("/products.json", answer("json", (site, all) => JSON.stringify(productsJson(site, all))));
router.get("/feed.xml", answer("application/xml", feed));
router.get("/sitemap.xml", answer("application/xml", sitemap));
router.get("/catalog", answer("html", catalogPage));
router.get("/film/:film", (req, res, next) => (/\.\w+$/.test(req.params.film) ? next() : answer("html", (site, all) => filmPage(site, all, req.params.film))(req, res)));
router.get("/p/:id", answer("html", (site, all, req) => productPage(site, all, String(req.params.id))));

export default router;

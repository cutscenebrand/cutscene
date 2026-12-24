import type { RequestHandler } from "express";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import { promisify } from "util";

const brotli = promisify(zlib.brotliCompress), gzip = promisify(zlib.gzip);
const TYPES: Record<string, string> = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".bin": "application/octet-stream", ".html": "text/html; charset=utf-8" };

/** Sends the site's own code and models compressed: about a third of the size. Each file is compressed once and kept in memory. */
export function squeezed(root: string): RequestHandler {
  const kept = new Map<string, Promise<Buffer>>(), names = new Set<string>();
  const walk = (dir: string) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, f.name); if (f.isDirectory()) walk(full); else if (TYPES[path.extname(f.name)]) names.add("/" + path.relative(root, full).split(path.sep).join("/")); } };
  walk(root);
  return async (req, res, next) => {
    // Only files that were there when the server started, so a request can never name another one.
    const file = req.path === "/" ? "/index.html" : req.path;
    if ((req.method !== "GET" && req.method !== "HEAD") || !names.has(file)) return next();
    const way = req.acceptsEncodings("br", "gzip");
    if (way !== "br" && way !== "gzip") return next();
    try {
      const key = way + file;
      if (!kept.has(key)) kept.set(key, fs.promises.readFile(path.join(root, file)).then((data) => (way === "br" ? brotli(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 7 } }) : gzip(data)) as Promise<Buffer>));
      const data = await kept.get(key)!;
      res.setHeader("Content-Type", TYPES[path.extname(file)]); res.setHeader("Content-Encoding", way); res.setHeader("Vary", "Accept-Encoding");
      // Names in assets change with their contents.
      res.setHeader("Cache-Control", file.startsWith("/assets/") ? "public, max-age=31536000, immutable" : file.endsWith(".html") ? "no-cache" : "public, max-age=86400");
      res.end(req.method === "HEAD" ? undefined : data);
    } catch (error) { kept.delete(way + file); next(error); }
  };
}

/** The same for the answers of the API: the list of products is ten times smaller this way. */
export const squeezedJson: RequestHandler = (req, res, next) => {
  const plain = res.json.bind(res);
  res.json = (body) => {
    const text = JSON.stringify(body), way = req.acceptsEncodings("br", "gzip");
    if (!text || text.length < 2000 || (way !== "br" && way !== "gzip")) return plain(body);
    (way === "br" ? brotli(text, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }) : gzip(text)).then((data) => {
      res.setHeader("Content-Encoding", way); res.vary("Accept-Encoding"); res.type("json").send(data);
    }, () => plain(body));
    return res;
  };
  next();
};

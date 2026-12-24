import { getDirectDriveLink, getImageUrl } from "../lib/utils";

/** Google refuses pictures when too many are asked for at once, so they wait in line and are asked for again. */
const AT_ONCE = 6;
const RETRY_AFTER = [900, 2500, 6000];
/** An answer that has not come by then never will: ask again. */
const PATIENCE = 12000;

/** Same picture, straight from Google's picture server: no redirect, usable in 3D, and much lighter files. Solid pictures travel as JPEG. */
export function pictureSrc(url: string, width: number, solid = false) {
  const plain = getImageUrl(url);
  const id = /drive\.google\.com|googleusercontent\.com/.test(plain) && getDirectDriveLink(plain).match(/[?&]id=([\w-]+)/)?.[1];
  return id ? `https://lh3.googleusercontent.com/d/${id}=w${width}-${solid ? "rj-l85" : "rw"}` : plain;
}

const line: (() => void)[] = [];
let busy = 0;
const next = () => {
  while (busy < AT_ONCE && line.length) { busy++; line.shift()!(); }
};
const done = () => { busy--; next(); };

const once = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  line.push(() => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    image.decoding = "async";
    const fail = () => { clearTimeout(late); image.onload = image.onerror = null; done(); reject(new Error(`Picture failed: ${src}`)); };
    const late = setTimeout(() => { fail(); image.src = ""; }, PATIENCE);
    // Unpacked beside the page's own work, not in the middle of a scroll.
    image.onload = () => { clearTimeout(late); done(); image.decode().catch(() => {}).then(() => resolve(image)); };
    image.onerror = fail;
    image.src = src;
  });
  next();
});

const known = new Map<string, Promise<HTMLImageElement>>();

export function loadPicture(src: string): Promise<HTMLImageElement> {
  const have = known.get(src);
  if (have) return have;
  const load = (async () => {
    for (const wait of RETRY_AFTER) {
      try { return await once(src); } catch { await new Promise((r) => setTimeout(r, wait * (0.7 + Math.random() * 0.6))); }
    }
    return once(src);
  })();
  known.set(src, load);
  load.catch(() => known.delete(src));
  if (known.size > 160) known.delete(known.keys().next().value!);
  return load;
}

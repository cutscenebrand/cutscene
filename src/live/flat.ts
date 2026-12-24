import type { Kind } from "../lib/choices";
import { findCover } from "./cover";
import { findPrint } from "./crop";
import { loadPicture, pictureSrc } from "./pictures";

/** The product alone, without the wall behind it: a poster in its frame, a notebook's cover, a shirt as it is. */
export async function flatPiece(kind: Kind, picture: string): Promise<HTMLCanvasElement | null> {
  if (!picture) return null;
  const solid = kind === "poster" || kind === "notebook", image = await loadPicture(pictureSrc(picture, kind === "poster" ? 1000 : kind === "notebook" ? 900 : 600, solid));
  const print = kind === "poster" ? findPrint(image) : null, W = image.width, H = image.height;
  const { x, y, w, h } = print ? { x: print.x * W, y: print.y * H, w: print.w * W, h: print.h * H } : (kind === "notebook" && findCover(image)) || { x: 0, y: 0, w: W, h: H }, k = Math.min(1, 520 / Math.max(w, h)), rim = kind === "poster" ? 9 : 0;
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d")!;
  canvas.width = Math.round(w * k) + rim * 2; canvas.height = Math.round(h * k) + rim * 2;
  if (rim) { g.fillStyle = "#1b272d"; g.fillRect(0, 0, canvas.width, canvas.height); }
  g.drawImage(image, x, y, w, h, rim, rim, canvas.width - rim * 2, canvas.height - rim * 2);
  return canvas;
}

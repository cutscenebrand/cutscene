import { useEffect, useRef, useState } from "react";
import type { Kind } from "../lib/choices";
import { cn, getImageUrl } from "../lib/utils";
import { flatPiece } from "./flat";

/** A small still picture of a product, cut out of its photo, on the shop's one colour. */
export function Cut({ kind, picture, className }: { kind: Kind; picture: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    let gone = false;
    setPlain(false);
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      flatPiece(kind, picture).then((art) => { if (gone) return; if (art) ref.current!.replaceChildren(art); else setPlain(true); }).catch(() => !gone && setPlain(true));
    }, { rootMargin: "300px" });
    // The inner span has no box of its own to watch.
    watch.observe(ref.current!.parentElement!);
    return () => { gone = true; watch.disconnect(); };
  }, [kind, picture]);
  return (
    <span className={cn("product-cut", className)}>
      <span ref={ref} className={plain ? "hidden" : "contents"} />
      {plain && <img src={getImageUrl(picture, "w400")} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.src = "/placeholder-product.svg"; }} />}
    </span>
  );
}

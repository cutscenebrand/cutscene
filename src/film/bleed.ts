import { useLayoutEffect, useState, type RefObject } from "react";

/** Makes a section as wide as the window and starts it behind the header, whatever column it lives in. */
export function useBleed(section: RefObject<HTMLElement | null>, /** False while the section is not on the page yet. */ there = true) {
  const [box, setBox] = useState({ top: 0, left: 0, width: 0 });
  useLayoutEffect(() => {
    const place = () => {
      const el = section.current;
      if (!el) return;
      const { marginTop, marginLeft } = el.style;
      el.style.marginTop = el.style.marginLeft = "0px";
      const own = el.getBoundingClientRect();
      Object.assign(el.style, { marginTop, marginLeft });
      setBox({ top: -(own.top + window.scrollY), left: -own.left, width: document.documentElement.clientWidth });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [section, there]);
  return { marginTop: box.top, marginLeft: box.left, marginRight: box.left, width: box.width || "100%" };
}

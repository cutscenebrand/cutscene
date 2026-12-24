import { useLayoutEffect } from "react";

/** index.html puts the first picture on the screen before this code has arrived. The page takes over from it without starting the entrance again. */
export const sinceBoot = () => {
  const at = (window as any).__boot, late = at === undefined ? 0 : performance.now() - at;
  document.documentElement.style.setProperty("--late", String(late));
  return late;
};
export const bootOver = () => { document.getElementById("boot")?.remove(); delete (window as any).__boot; };
export const useBootOver = () => useLayoutEffect(bootOver, []);

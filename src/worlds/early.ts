import { WORLDS } from "./worlds";

const asked = new Set<string>();
/** Fetches the code of a world while the finger is still on its link, so the page behind it opens without a wait. */
export function comeEarly() {
  if ((navigator as any).connection?.saveData) return () => {};
  const look = (e: Event) => {
    const to = (e.target as Element | null)?.closest?.("a[href]")?.getAttribute("href") ?? "", id = to.match(/\/world\/([\w-]+)/)?.[1] ?? (/\/product\//.test(to) ? "product" : "");
    if (!id || asked.has(id)) return;
    asked.add(id);
    Promise.all([import("./WorldScene"), id === "product" ? import("./sets/studio") : WORLDS.find((w) => w.id === id)?.set()]).catch(() => asked.delete(id));
  };
  document.addEventListener("pointerover", look, { passive: true });
  document.addEventListener("pointerdown", look, { passive: true });
  return () => { document.removeEventListener("pointerover", look); document.removeEventListener("pointerdown", look); };
}

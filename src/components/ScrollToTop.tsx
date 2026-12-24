import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** Where each visited page was left. */
const left = new Map<string, number>();
const here = () => (window.history.state?.key ?? "") + window.location.hash;

/** A new page starts at its top. Going back returns to the same spot, as soon as the page is long enough again. */
export function ScrollToTop() {
  const { pathname, search } = useLocation(), type = useNavigationType(), current = useRef(here());
  useEffect(() => {
    history.scrollRestoration = "manual";
    // A shorter new page moves the scroll before this component hears of the change: that is not where the old page was left.
    const keep = () => { if (here() === current.current) left.set(current.current, window.scrollY); };
    window.addEventListener("scroll", keep, { passive: true });
    return () => window.removeEventListener("scroll", keep);
  }, []);

  useEffect(() => {
    current.current = here();
    const to = type === "POP" ? left.get(here()) ?? 0 : 0, until = performance.now() + 2000;
    let frame = 0;
    const go = () => {
      const room = document.documentElement.scrollHeight - window.innerHeight;
      if (to && room < to && performance.now() < until) { frame = requestAnimationFrame(go); return; }
      window.scrollTo({ top: to, left: 0, behavior: "instant" });
    };
    go();
    const stop = () => cancelAnimationFrame(frame);
    window.addEventListener("wheel", stop, { passive: true }); window.addEventListener("touchstart", stop, { passive: true });
    return () => { stop(); window.removeEventListener("wheel", stop); window.removeEventListener("touchstart", stop); };
  }, [pathname, search]);

  return null;
}

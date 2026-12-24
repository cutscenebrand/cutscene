import { useState, useEffect } from "react";
import { ArrowUp } from "lucide-react";
import { useLocation } from "react-router-dom";
import { cn } from "../lib/utils";

export function BackToTop() {
  const [isVisible, setIsVisible] = useState(false);
  const location = useLocation();

  useEffect(() => {
    // On phones it would sit on prices and buttons, so it only comes while someone is on the way up.
    let last = window.scrollY;
    const toggleVisibility = () => { const y = window.scrollY, up = y < last - 4, down = y > last + 4; if (up || down) { setIsVisible(y > 900 && (up || window.innerWidth >= 768)); last = y; } };
    window.addEventListener("scroll", toggleVisibility, { passive: true });
    return () => window.removeEventListener("scroll", toggleVisibility);
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  if (
    location.pathname.startsWith("/product/") ||
    location.pathname === "/cart" ||
    location.pathname === "/checkout"
  )
    return null;

  return (
    <button
      onClick={scrollToTop}
      id="back-to-top"
      aria-label="ارجع لفوق"
      className={cn(
        "fixed bottom-28 right-4 md:bottom-8 md:right-8 p-3 rounded-full bg-brand-dark text-white shadow-lg transition duration-300 z-50 hover:bg-brand-primary hover:-translate-y-1 border border-white/5",
        isVisible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-10 pointer-events-none",
      )}
    >
      <ArrowUp className="h-5.5 w-5.5 sm:h-6 sm:w-6" />
    </button>
  );
}

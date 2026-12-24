import { useState, useEffect } from "react";
import { ArrowUp } from "lucide-react";
import { useLocation } from "react-router-dom";
import { cn } from "../lib/utils";

export function BackToTop() {
  const [isVisible, setIsVisible] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const toggleVisibility = () => setIsVisible(window.scrollY > 300);
    window.addEventListener("scroll", toggleVisibility);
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
      aria-label="Back to top"
      className={cn(
        "fixed bottom-24 sm:bottom-24 md:bottom-24 right-6 p-3 rounded-full bg-brand-dark text-white shadow-lg transition-all duration-300 z-50 hover:bg-brand-primary hover:-translate-y-1 border border-white/5",
        isVisible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-10 pointer-events-none",
      )}
    >
      <ArrowUp className="h-5.5 w-5.5 sm:h-6 sm:w-6" />
    </button>
  );
}

import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Grid, ShoppingCart, User, Gift } from "lucide-react";
import { motion } from "motion/react";
import { useCart } from "../context/CartContext";
import { cn } from "../lib/utils";

export function BottomNav() {
  const location = useLocation();
  const { totalItems } = useCart();
  const [isBumping, setIsBumping] = useState(false);

  useEffect(() => {
    const handleBump = () => {
      setIsBumping(true);
      setTimeout(() => setIsBumping(false), 300);
    };
    window.addEventListener('cart-bump', handleBump);
    return () => window.removeEventListener('cart-bump', handleBump);
  }, []);

  if (
    location.pathname.startsWith("/product/") ||
    location.pathname === "/cart" ||
    location.pathname === "/checkout"
  )
    return null;

  const navItems = [
    { name: "الرئيسية", path: "/", icon: Home, isCart: false },
    { name: "البندلز", path: "/bundles", icon: Gift, isCart: false },
    { name: "الأفلام", path: "/box-office", icon: Grid, isCart: false },
    { name: "السلة", path: "/cart", icon: ShoppingCart, isCart: true },
    { name: "حسابي", path: "/account", icon: User, isCart: false },
  ];

  return (
    <div id="bottom-nav" className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-sm md:hidden">
      <div className="flex items-center justify-between rounded-full bg-brand-dark/95 px-2 py-1.5 shadow-[0_10px_30px_rgba(27,39,45,0.35)]">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;

          return (
            <Link
              key={item.name}
              to={item.path}
              className={cn(
                "relative flex flex-1 items-center justify-center px-1 py-1 transition-transform",
                item.isCart ? "global-cart-icon" : "",
                item.isCart && isBumping ? "scale-125" : ""
              )}
            >
              <div
                className={cn(
                  "relative z-10 flex flex-col items-center gap-1 transition duration-300 py-2 w-full rounded-full",
                  isActive
                    ? "text-white"
                    : "text-white/75 hover:text-white",
                  item.isCart && isBumping ? "text-brand-primary ring-2 ring-brand-primary/50" : ""
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="bottomNavIndicator"
                    className="absolute inset-0 rounded-full bg-brand-primary"
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                )}
                <item.icon
                  className={cn(
                    "h-5.5 w-5.5 sm:h-6 sm:w-6",
                    "relative",
                  )}
                />
                <span
                  className={cn(
                    "relative whitespace-nowrap text-[11px] font-bold leading-none",
                  )}
                >
                  {item.name}
                </span>

                {item.isCart && totalItems > 0 && !isActive && (
                  <span className="absolute right-2 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-brand-primary text-[10px] font-black text-white shadow-lg">
                    {totalItems}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

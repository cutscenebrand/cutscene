import { Suspense, useState, useEffect } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { Film, ShoppingCart, User, Clapperboard, LogOut, Heart, Search, Youtube, Instagram, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { BottomNav } from "./BottomNav";
import { BackToTop } from "./BackToTop";
import { CinematicLoader } from "./CinematicLoader";
import { useUserBehavior } from "../hooks/useUserBehavior";
import { CartAnimation } from "./CartAnimation";
import { cn } from "../lib/utils";
import { LiveLayer } from "../live/Live";
import { comeEarly } from "../worlds/early";

const TikTokIcon = ({ className }: { className?: string }) => (
  // ... svg omitted for brevity, I will copy it exactly
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
  </svg>
);

const SOCIAL = [
  { name: "Instagram", url: "https://www.instagram.com/cutscenebrand/", Icon: Instagram },
  { name: "TikTok", url: "https://www.tiktok.com/@cutscene.brand", Icon: TikTokIcon },
  { name: "YouTube", url: "https://www.youtube.com/@clacket01", Icon: Youtube },
];
const FOOTER: { title: string; links: [string, string][] }[] = [
  { title: "المتجر", links: [["تيشيرتات", "/shop?category=tshirts"], ["بوسترات", "/shop?category=portraits"], ["نوت بوك", "/shop?category=notebooks"], ["اعمل شيت استيكرات", "/create-your-sheet"], ["البندلز", "/bundles"]] },
  { title: "عوالم الأفلام", links: [["كل الأفلام", "/box-office"], ["Game of Thrones", "/world/game-of-thrones"], ["Spider-Man", "/world/spider-man"], ["Breaking Bad", "/world/breaking-bad"], ["Demon Slayer", "/world/demon-slayer"]] },
  { title: "مساعدة", links: [["كلّمنا", "/contact"], ["أسئلة متكررة", "/faq"], ["الاستبدال والاسترجاع", "/returns"], ["الشروط", "/terms"], ["عن كت سين", "/about"]] },
];
const CREDITS = [["Directed by", "Youssef Amr"], ["Produced by", "Cutscene Team"], ["Starring", "Our Community"], ["Location", "Cairo, Egypt"]];

export function Layout() {
  const { user, logout } = useAuth();
  const { totalItems } = useCart();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const { trackSearch } = useUserBehavior();
  const [isBumping, setIsBumping] = useState(false);

  useEffect(comeEarly, []);

  useEffect(() => {
    const handleBump = () => {
      setIsBumping(true);
      setTimeout(() => setIsBumping(false), 300);
    };
    window.addEventListener('cart-bump', handleBump);
    return () => window.removeEventListener('cart-bump', handleBump);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="relative min-h-screen overflow-x-clip text-brand-dark font-sans selection:bg-brand-primary/30 flex flex-col">
      <CartAnimation />
      <LiveLayer />
      {/* Desktop Floating Header Pill */}
      <header className="hidden md:flex justify-center sticky top-6 z-50 pointer-events-none mt-6 mb-6">
        <div className="pointer-events-auto flex items-center gap-5 whitespace-nowrap rounded-full bg-white/80 px-6 py-3 backdrop-blur-xl lg:gap-8 lg:px-8 shadow-2xl border border-gray-200">
          <Link to="/" className="flex items-center gap-1 group">
            <span className="font-brand text-3xl font-black italic tracking-tighter text-brand-dark group-hover:text-brand-primary transition-colors">
              cut<span className="text-brand-primary">s</span>cene
            </span>
          </Link>
          
          <nav className="flex items-center gap-4 text-sm lg:gap-6 font-bold text-brand-dark/70">
            <Link to="/bundles" className="flex items-center gap-1 rounded-full bg-brand-primary px-3 py-1 font-black text-white transition-colors hover:bg-brand-dark">
              البندلز
            </Link>
            <Link to="/shop?category=tshirts" className="hover:text-brand-primary transition-colors flex items-center gap-1.5">تيشيرتات وهوديز</Link>
            <Link to="/shop?category=portraits" className="hover:text-brand-primary transition-colors flex items-center gap-1.5">بوسترات</Link>
            <Link to="/box-office" className="hover:text-brand-primary transition-colors flex items-center gap-1.5">Box Office</Link>
            {user && <Link to="/watchlist" className="hover:text-brand-primary transition-colors">المحفوظات</Link>}
            {user?.role === "admin" && (
              <Link to="/admin" className="text-brand-primary hover:text-brand-primary/80 transition-colors">لوحة التحكم</Link>
            )}
          </nav>

          <div className="flex items-center gap-4 text-brand-dark/70 lg:gap-6">
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const q = formData.get('q');
                if (q) {
                  trackSearch(q.toString());
                  navigate(`/search?q=${encodeURIComponent(q.toString())}`);
                }
              }}
              className="relative hidden lg:block"
            >
              <input 
                name="q"
                type="text" 
                dir="rtl" placeholder="دور في المتجر" aria-label="دور في المتجر" 
                className="w-48 rounded-full bg-gray-100 border border-gray-200 px-4 py-2 text-sm focus-visible:outline-2 focus-visible:outline-brand-primary placeholder:text-brand-dark/60 text-brand-dark"
              />
              <button type="submit" aria-label="دور" className="absolute left-3 top-1/2 -translate-y-1/2 hover:text-brand-primary transition-colors">
                <Search className="h-4 w-4" />
              </button>
            </form>

            <Link to="/search" aria-label="دور في المتجر" className="lg:hidden hover:text-brand-primary transition-colors">
              <Search className="h-5 w-5" />
            </Link>
            
            {user ? (
              <div className="flex items-center gap-4">
                <Link to="/account" aria-label="حسابي" className="hover:text-brand-primary transition-colors">
                  <User className="h-5 w-5" />
                </Link>
                <button onClick={handleLogout} aria-label="اخرج" className="hover:text-red-400 transition-colors">
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <Link to="/login" className="text-sm font-bold text-brand-dark hover:text-brand-primary transition-colors">
                دخول
              </Link>
            )}

            <Link to="/cart" aria-label="السلة" className={cn("global-cart-icon relative hover:text-brand-primary transition flex items-center justify-center h-10 w-10 bg-gray-100 border border-gray-200 rounded-full", isBumping ? "scale-125 bg-brand-primary/20 ring-4 ring-brand-primary/30" : "")}>
              <ShoppingCart className="h-5 w-5 text-brand-dark" />
              {totalItems > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-primary text-[10px] font-bold text-white">
                  {totalItems}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl shadow-sm md:hidden px-6 py-4 flex items-center justify-between rounded-b-3xl border-b border-gray-200 transition duration-300">
        <Link to="/" className="flex items-center gap-1">
          <span className="font-brand text-3xl font-black italic tracking-tighter text-brand-dark">
            cut<span className="text-brand-primary">s</span>cene
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <Link to="/search" aria-label="دور في المتجر" className="flex items-center justify-center h-10 w-10 bg-gray-100 rounded-full shadow-sm border border-gray-200">
            <Search className="h-5 w-5 text-brand-dark" />
          </Link>
          <Link to="/cart" aria-label="السلة" className={cn("global-cart-icon relative flex items-center justify-center h-10 w-10 bg-gray-100 rounded-full shadow-sm border border-gray-200 transition-transform", isBumping ? "scale-125 bg-brand-primary/20 ring-4 ring-brand-primary/30" : "")}>
            <ShoppingCart className="h-5 w-5 text-brand-dark" />
            {totalItems > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-primary text-[10px] font-bold text-white shadow-sm">
                {totalItems}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 pb-32 bg-transparent text-brand-dark">
        <Suspense fallback={<div className="grid min-h-svh place-items-center"><CinematicLoader size="lg" /></div>}><Outlet /></Suspense>
      </main>

      {/* Mobile Navigation */}
      <BottomNav />

      {/* Cinematic Credits Footer */}
      <footer className="mt-auto bg-brand-dark px-5 pb-32 pt-12 text-white md:px-6 md:pb-10 md:pt-20">
        <div className="mx-auto max-w-7xl">
          <div dir="rtl" className="grid gap-12 lg:grid-cols-[1.3fr_2fr] lg:gap-16">
            <div className="space-y-6">
              <Link to="/" dir="ltr" aria-label="Cutscene" className="inline-block rounded-lg font-brand text-4xl font-black italic tracking-tighter focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:text-6xl">CUT<span className="text-brand-primary">SCENE</span></Link>
              <p className="max-w-sm text-base font-medium leading-relaxed text-white/80">تيشيرتات وهوديز وبوسترات ونوت بوك واستيكرات من الأفلام والمسلسلات والأنمي اللي بتحبها. بنوصّل لكل محافظات مصر، والدفع عند الاستلام.</p>
              <div className="flex flex-wrap gap-3">
                {SOCIAL.map(({ name, url, Icon }) => (
                  <a key={name} href={url} target="_blank" rel="noopener noreferrer" dir="ltr" className="inline-flex h-12 items-center gap-2.5 rounded-full bg-white/10 px-5 text-sm font-bold transition-colors duration-200 hover:bg-white hover:text-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Icon className="h-[18px] w-[18px]" />{name}</a>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
              {FOOTER.map(({ title, links }) => (
                <nav key={title} aria-label={title}>
                  <h2 className="mb-3 text-base font-black">{title}</h2>
                  <ul>{links.map(([label, to]) => <li key={to}><Link to={to} className="inline-block py-2 text-base font-medium text-white/75 transition-colors duration-200 hover:text-white focus-visible:outline-2 focus-visible:outline-white">{label}</Link></li>)}</ul>
                </nav>
              ))}
            </div>
          </div>

          {/* The end credits */}
          <dl dir="ltr" className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/15 pt-10 text-center md:mt-16 md:grid-cols-4">
            {CREDITS.map(([job, name]) => <div key={job}><dt className="text-sm font-medium text-white/70">{job}</dt><dd className="mt-1 font-brand text-lg font-black">{name}</dd></div>)}
          </dl>
          <p dir="ltr" className="mt-10 text-center text-sm font-medium text-white/70">© {new Date().getFullYear()} Cutscene Brand. All rights reserved.</p>
        </div>
      </footer>
      <BackToTop />
    </div>
  );
}

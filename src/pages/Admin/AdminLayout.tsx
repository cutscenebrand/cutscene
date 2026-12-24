import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { BarChart3, ClipboardList, FileText, Grid, Home, Image as ImageIcon, Layers, LogOut, Megaphone, Menu, MessageSquare, Scissors, Settings, Shirt, ShoppingBag, Sparkles, Ticket, Users, Wand2, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { LiveLayer } from "../../live/Live";
import { cn } from "../../lib/utils";

const NAV = [
  { title: "كل يوم", links: [["الأوردرات", "orders", ShoppingBag], ["المنتجات", "products", Shirt], ["استوديو الموك أب", "mockups", Layers], ["رسايل العملاء", "support-tickets", MessageSquare]] },
  { title: "المتجر", links: [["الأفلام والمجموعات", "collections", Grid], ["كوبونات الخصم", "coupons", Ticket], ["الصور", "media", ImageIcon], ["تجميع شيت", "sheet-builder", Scissors], ["قوالب الشيت", "sheet-template", Layers]] },
  { title: "التسويق", links: [["مساعد التسويق", "digital-marketing", Megaphone], ["خطة البوستات", "social-ai", Sparkles], ["منتجات من درايف", "automation", Wand2]] },
  { title: "المتابعة", links: [["الإحصائيات", "stats", BarChart3], ["العملاء", "users", Users], ["التقارير", "reports", FileText], ["سجل التعديلات", "audit", ClipboardList], ["الإعدادات", "settings", Settings]] },
] as const;

export function AdminLayout() {
  const { pathname } = useLocation(), { logout, user } = useAuth(), [open, setOpen] = useState(false);
  const here = NAV.flatMap((g) => [...g.links]).find(([, path]) => pathname.startsWith(`/admin/${path}`));
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);

  const menu = (
    <>
      <div className="flex items-center justify-between px-6 py-5">
        <Link to="/" dir="ltr" className="font-brand text-3xl font-black italic tracking-tighter">cut<span className="text-brand-primary">s</span>cene</Link>
        <button onClick={() => setOpen(false)} aria-label="اقفل القايمة" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 lg:hidden"><X className="h-5 w-5" /></button>
      </div>
      <nav aria-label="لوحة التحكم" className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
        {NAV.map((group) => (
          <div key={group.title}>
            <p className="px-4 pb-2 text-sm font-bold text-white/65">{group.title}</p>
            {group.links.map(([label, path, Icon]) => {
              const on = here?.[1] === path;
              return <Link key={path} to={`/admin/${path}`} aria-current={on ? "page" : undefined} className={cn("flex h-11 items-center gap-3 rounded-xl px-4 text-base font-bold transition-colors", on ? "bg-brand-primary text-white" : "text-white/85 hover:bg-white/10 hover:text-white")}><Icon className="h-5 w-5 shrink-0" />{label}</Link>;
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-white/15 p-3">
        <Link to="/" className="flex h-11 items-center gap-3 rounded-xl px-4 text-base font-bold text-white/85 hover:bg-white/10"><Home className="h-5 w-5" />ارجع للمتجر</Link>
        <button onClick={logout} className="flex h-11 w-full items-center gap-3 rounded-xl px-4 text-base font-bold text-white/85 hover:bg-white/10"><LogOut className="h-5 w-5" />اخرج</button>
      </div>
    </>
  );

  return (
    <div dir="rtl" className="relative min-h-screen bg-white font-sans text-brand-dark lg:pr-72">
      <LiveLayer />
      <aside className="fixed inset-y-0 right-0 z-40 hidden w-72 flex-col bg-brand-dark text-white lg:flex">{menu}</aside>
      {open && <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="اقفل القايمة" onClick={() => setOpen(false)} className="absolute inset-0 bg-brand-dark/60" /><aside className="absolute inset-y-0 right-0 flex w-72 max-w-[86vw] flex-col bg-brand-dark text-white">{menu}</aside></div>}

      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b-2 border-brand-card bg-white px-4 md:px-8">
        <button onClick={() => setOpen(true)} aria-label="افتح القايمة" className="grid h-11 w-11 place-items-center rounded-full bg-brand-card lg:hidden"><Menu className="h-5 w-5" /></button>
        <p className="min-w-0 flex-1 truncate text-lg font-black">{here?.[0] ?? "لوحة التحكم"}</p>
        <p className="flex items-center gap-3 text-base font-bold"><bdi className="max-sm:hidden">{user?.name}</bdi><span className="grid h-10 w-10 place-items-center rounded-full bg-brand-light font-black">{user?.name?.[0] ?? "A"}</span></p>
      </header>
      <main dir="rtl" className="min-w-0 px-4 py-6 md:px-8 md:py-8"><Outlet /></main>
    </div>
  );
}

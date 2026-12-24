import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CinematicLoader } from "../components/CinematicLoader";
import { ProductCard } from "../components/ProductCard";
import { apiFetch } from "../lib/api";

export function Watchlist() {
  const [saved, setSaved] = useState<any[] | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => { apiFetch("/api/auth/watchlist").then((all) => setSaved(all.map((p: any) => ({ ...p, genres: p.genres || [], image: p.image_main, images: { main: p.image_main, trailer: p.image_trailer || "", additional: [] }, isGallery: Boolean(p.is_gallery), isBoxOfficeHit: Boolean(p.is_box_office_hit), isComingSoon: Boolean(p.is_coming_soon) })))).catch(() => setFailed(true)); }, []);
  return (
    <div dir="rtl" className="space-y-8 py-6 text-right md:py-12">
      <h1 className="font-brand text-4xl font-black md:text-6xl">المحفوظات</h1>
      {failed ? <p role="alert" className="rounded-[2rem] bg-brand-card px-6 py-10 text-lg font-bold">المحفوظات ما ظهرتش. حدّث الصفحة وجرّب تاني</p>
        : !saved ? <div className="grid place-items-center py-20"><CinematicLoader size="lg" /></div>
        : saved.length ? <div className="store-wall grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">{saved.map((product, i) => <ProductCard key={product.id} product={product} priority={i < 4} />)}</div>
        : <div className="rounded-[2rem] bg-brand-card px-6 py-12 text-center"><p className="text-xl font-bold leading-relaxed">لسه ما حفظتش حاجة. دوس على القلب في صفحة أي منتج</p><Link to="/shop" className="film-button mt-6 justify-center bg-brand-primary text-white hover:bg-brand-dark">ادخل المتجر</Link></div>}
    </div>
  );
}

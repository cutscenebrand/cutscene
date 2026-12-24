import { Link } from "react-router-dom";
import { Heart, LayoutDashboard, LogOut } from "lucide-react";
import { OrderList } from "../../components/OrderList";
import { useAuth } from "../../context/AuthContext";

const LINK = "inline-flex h-12 items-center gap-2 rounded-full bg-brand-card px-6 text-base font-bold transition-colors hover:bg-brand-light";

export function Account() {
  const { user, logout } = useAuth();
  return (
    <div dir="rtl" className="mx-auto max-w-4xl space-y-10 py-6 text-right md:space-y-14 md:py-12">
      <div>
        <h1 className="font-brand text-4xl font-black leading-snug md:text-6xl md:leading-snug">أهلًا <bdi className="text-brand-primary">{user?.name}</bdi></h1>
        <p className="mt-3 text-lg font-medium text-brand-dark/85"><bdi dir="ltr">{user?.phone}</bdi>{Number(user?.points) > 0 && <>، معاك <b className="font-black tabular-nums text-ink-700">{user!.points}</b> نقطة</>}</p>
        <p className="mt-6 flex flex-wrap gap-2">{user?.role === "admin" && <Link to="/admin/stats" className={LINK}><LayoutDashboard className="h-5 w-5" /> لوحة التحكم</Link>}<Link to="/watchlist" className={LINK}><Heart className="h-5 w-5" /> المحفوظات</Link><button onClick={logout} className={LINK}><LogOut className="h-5 w-5" /> اخرج</button></p>
      </div>
      <section><h2 className="mb-5 font-brand text-3xl font-black">أوردراتك</h2><OrderList /></section>
    </div>
  );
}

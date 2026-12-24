import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import toast from "react-hot-toast";
import { apiFetch } from "../../lib/api";
import { cn } from "../../lib/utils";
import { Bars, Page, Panel, Waiting, btn, count, egp } from "./ui";

const weekday = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("ar-EG-u-nu-latn", { weekday: "short", day: "numeric" });
const list = (rows: any[] | undefined, name: string, value: string) => (rows ?? []).map((r) => ({ name: String(r[name] ?? ""), value: Number(r[value]) }));

export function AdminDashboard() {
  const [stats, setStats] = useState<any>(null), [busy, setBusy] = useState(false);
  const load = async () => { setBusy(true); try { setStats(await apiFetch("/api/admin/stats")); } catch (error: any) { toast.error(error.message); setStats((s: any) => s ?? {}); } finally { setBusy(false); } };
  useEffect(() => { load(); }, []);
  const reset = async () => {
    if (!window.confirm("تمسح كل بيانات الزيارات والمشاهدات؟ مش هترجع تاني. الأوردرات مش هتتأثر.")) return;
    try { await apiFetch("/api/admin/stats/reset", { method: "POST" }); toast.success("بيانات الزيارات اتمسحت"); load(); } catch (error: any) { toast.error(error.message); }
  };
  if (!stats) return <Waiting />;
  const week = stats.revenueByDay ?? [], weekTotal = week.reduce((n: number, d: any) => n + d.total, 0);
  const tiles = [["مشاهدات الصفحات", count(stats.totalVisitors)], ["مشاهدات آخر 5 دقايق", count(stats.activeVisitors)], ["أوردرات لكل مشاهدة", stats.conversionRate ?? "0%"], ["سابوا السلة", stats.cartAbandonmentRate ?? "0%"], ["منتجات قربت تخلص", count(stats.lowStockCount)]];

  return (
    <Page title="الإحصائيات" actions={<><button onClick={load} disabled={busy} className={btn.soft}><RefreshCw className={cn("h-4 w-4", busy && "animate-spin")} /> حدّث</button><button onClick={reset} className={btn.danger}>امسح بيانات الزيارات</button></>}>
      <Panel className="border-brand-light bg-brand-light">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div><p className="text-lg font-bold">مبيعات آخر 7 أيام</p><p className="mt-1 font-brand text-4xl font-black tabular-nums md:text-6xl">{egp(weekTotal)}</p></div>
          <p className="text-base font-bold">من أول المتجر <span className="block text-2xl font-black tabular-nums">{egp(stats.totalRevenue)}</span></p>
        </div>
        <div dir="ltr" className="mt-6 h-64 md:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={week} margin={{ left: 0, right: 32, top: 8 }}>
              <CartesianGrid vertical={false} stroke="#1b272d" strokeOpacity={0.12} />
              <XAxis dataKey="date" tickFormatter={weekday} axisLine={false} tickLine={false} tick={{ fontSize: 13, fontWeight: 700, fill: "#1b272d" }} />
              <YAxis width={56} axisLine={false} tickLine={false} tickFormatter={(n) => count(n)} tick={{ fontSize: 13, fontWeight: 700, fill: "#1b272d" }} />
              <Tooltip formatter={(n) => [egp(Number(n)), "مبيعات"]} labelFormatter={(d) => weekday(String(d))} contentStyle={{ borderRadius: 16, border: "none", fontWeight: 700 }} />
              <Area type="monotone" dataKey="total" stroke="#3a86ff" strokeWidth={4} fill="#3a86ff" fillOpacity={0.18} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-5">{tiles.map(([label, value]) => <div key={label} className="rounded-3xl bg-brand-card p-5"><dt className="text-base font-bold text-brand-dark/80">{label}</dt><dd className="mt-1 text-3xl font-black tabular-nums">{value}</dd></div>)}</dl>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Panel title="الأكتر مبيعًا"><Bars rows={list(stats.topSellingProducts, "title", "count")} unit={(n) => `${n} قطعة`} /></Panel>
        <Panel title="الأكتر مشاهدة"><Bars rows={list(stats.topViewedProducts, "title", "views").slice(0, 6)} /></Panel>
        <Panel title="الأكتر دخولًا السلة"><Bars rows={list(stats.mostAddedToCart, "title", "count")} /></Panel>
        <Panel title="أحسن العملاء"><Bars rows={list(stats.topCustomers, "name", "total_spend")} unit={egp} /></Panel>
        <Panel title="المحافظات"><Bars rows={list(stats.topGovernorates, "governorate", "count")} unit={(n) => `${n} أوردر`} /></Panel>
        <Panel title="الأقسام اللي بتتشاف"><Bars rows={list(stats.popularGenres, "genre", "views")} /></Panel>
      </div>
    </Page>
  );
}

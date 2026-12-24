import { useEffect, useState } from "react";
import { topicOf } from "../../constants/supportTopics";
import { ChevronDown, Loader2, MessageCircle, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { apiFetch } from "../../lib/api";
import { cn } from "../../lib/utils";
import { Bars, Nothing, Page, Panel, SearchBox, Tabs, Waiting, btn, count, day, field } from "./ui";

type State = "pending" | "in_progress" | "resolved";
interface Ticket { id: string; name: string; phone: string; type: string; message: string; image_url: string | null; status: State; ai_analysis: { sentiment?: string } | null; ai_suggested_solution: string | null; ai_priority: "high" | "medium" | "low" | null; ai_translated: string | null; created_at: string }
const STATES: Record<State, string> = { pending: "جديدة", in_progress: "بنتابعها", resolved: "اتحلت" };
const URGENCY = { high: "مستعجلة", medium: "متوسطة", low: "عادية" }, MOOD: Record<string, string> = { angry: "العميل متضايق", happy: "العميل مبسوط" };

function Message({ ticket: t, onState, onDelete }: { ticket: Ticket; onState: (state: State) => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false), phone = t.phone.replace(/\D/g, "").replace(/^0/, "20"), help = Boolean(t.ai_suggested_solution || t.ai_translated);
  return (
    <li className={cn("rounded-3xl border-2 bg-white p-4 md:p-6", t.status === "pending" ? "border-brand-primary" : "border-brand-card")}>
      <p className="text-sm font-bold text-brand-dark/75">{[topicOf(t.type), day(t.created_at, true), t.ai_priority === "high" && URGENCY.high, t.ai_analysis?.sentiment && MOOD[t.ai_analysis.sentiment]].filter(Boolean).join(" · ")}</p>
      <h2 className="mt-1 text-xl font-black"><bdi>{t.name}</bdi></h2>
      <p className="mt-3 max-w-[70ch] whitespace-pre-line text-lg font-medium leading-relaxed"><bdi>{t.message}</bdi></p>
      {t.image_url && <a href={t.image_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block"><img src={t.image_url} alt="صورة من العميل" referrerPolicy="no-referrer" className="max-h-56 rounded-2xl" /></a>}
      {open && <div className="mt-4 max-w-[70ch] space-y-3 rounded-2xl bg-brand-light p-4 text-base leading-relaxed">{t.ai_translated && <p><b className="block">الملخص</b>{t.ai_translated}</p>}{t.ai_suggested_solution && <p><b className="block">رد مقترح</b>{t.ai_suggested_solution}</p>}</div>}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <select value={t.status} onChange={(e) => onState(e.target.value as State)} aria-label="حالة الرسالة" className={cn(field, "w-auto min-w-40")}>{Object.entries(STATES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        <a href={`https://wa.me/${phone}${t.ai_suggested_solution ? `?text=${encodeURIComponent(t.ai_suggested_solution)}` : ""}`} target="_blank" rel="noopener noreferrer" className={cn(btn.soft, "h-12 bg-brand-dark text-white hover:bg-brand-primary")}><MessageCircle className="h-4 w-4" /> رد على واتساب</a>
        {help && <button onClick={() => setOpen(!open)} aria-expanded={open} className={cn(btn.soft, "h-12")}>ملخص ورد مقترح <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} /></button>}
        <button onClick={onDelete} aria-label={`امسح رسالة ${t.name}`} className={cn(btn.icon, "mr-auto hover:bg-red-50 hover:text-red-700")}><Trash2 className="h-5 w-5" /></button>
      </div>
    </li>
  );
}

export default function SupportTicketsManager() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null), [tab, setTab] = useState<State | "all" | "report">("all"), [words, setWords] = useState(""), [report, setReport] = useState<{ text: string; data: any } | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { apiFetch("/api/support/admin/tickets").then((d) => setTickets(d?.tickets ?? [])).catch(() => { toast.error("الرسايل ما اتحملتش"); setTickets([]); }); }, []);
  if (!tickets) return <Waiting />;
  const act = async (work: () => Promise<unknown>, then: (all: Ticket[]) => Ticket[], done: string) => { try { await work(); setTickets((all) => then(all ?? [])); toast.success(done); } catch { toast.error("ما اتحفظش، جرّب تاني"); } };
  const write = async () => { setBusy(true); try { const d = await apiFetch("/api/support/admin/insights"); if (!d.success) throw new Error(d.message); setReport({ text: d.report, data: d.data }); } catch (error: any) { toast.error(error.message || "التقرير ما اتعملش"); } finally { setBusy(false); } };
  const q = words.trim().toLowerCase(), shown = tickets.filter((t) => (tab === "all" || t.status === tab) && (!q || `${t.name} ${t.phone} ${t.message}`.toLowerCase().includes(q)));

  return (
    <Page title="رسايل العملاء" note={`${tickets.filter((t) => t.status === "pending").length} مستنيين رد`}>
      <div className="space-y-3">
        {tab !== "report" && <SearchBox value={words} set={setWords} hint="اسم، موبايل، أو كلمة من الرسالة" />}
        <Tabs<State | "all" | "report"> at={tab} set={setTab} tabs={[{ id: "all", label: "الكل", count: tickets.length }, ...(Object.keys(STATES) as State[]).map((id) => ({ id, label: STATES[id], count: tickets.filter((t) => t.status === id).length })), { id: "report", label: "تقرير المتجر" }]} />
      </div>
      {tab === "report" ? (
        <div className="space-y-6">
          <Panel className="border-brand-light bg-brand-light"><h2 className="text-2xl font-black">تقرير عن الزوار والرسايل</h2><p className="mt-2 max-w-[60ch] text-lg font-medium leading-relaxed">الذكاء الاصطناعي بيقرا المشاهدات والمفضلة والشكاوى، ويقولك الناس بتحب إيه وإيه اللي محتاج يتصلح.</p><button onClick={write} disabled={busy} className={cn(btn.main, "mt-5")}>{busy && <Loader2 className="h-5 w-5 animate-spin" />}{busy ? "بيقرا البيانات" : "اعمل التقرير"}</button></Panel>
          {report && <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]"><Panel title="التقرير"><p className="max-w-[70ch] whitespace-pre-wrap text-lg font-medium leading-loose">{report.text.replace(/[*#]+/g, "")}</p></Panel><Panel title="الأكتر مشاهدة"><p className="mb-5 text-base font-bold text-brand-dark/80">{count(report.data?.totalViews)} مشاهدة</p><Bars rows={(report.data?.viewedProducts ?? []).slice(0, 6).map((p: any) => ({ name: p.title, value: Number(p.views ?? p.count ?? 0) }))} /></Panel></div>}
        </div>
      ) : shown.length ? (
        <ul className="space-y-4">{shown.map((t) => <Message key={t.id} ticket={t}
          onState={(status) => act(() => apiFetch(`/api/support/admin/tickets/${t.id}`, { method: "PUT", body: { status } }), (all) => all.map((x) => (x.id === t.id ? { ...x, status } : x)), `بقت: ${STATES[status]}`)}
          onDelete={() => { if (window.confirm(`تمسح رسالة ${t.name} نهائي؟`)) act(() => apiFetch(`/api/support/admin/tickets/${t.id}`, { method: "DELETE" }), (all) => all.filter((x) => x.id !== t.id), "الرسالة اتمسحت"); }} />)}</ul>
      ) : <Nothing>{words || tab !== "all" ? "مفيش رسايل بالمواصفات دي" : "لسه مفيش رسايل"}</Nothing>}
    </Page>
  );
}

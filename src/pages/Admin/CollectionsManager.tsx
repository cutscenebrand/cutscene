import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { BOX_OFFICE } from "../../constants/boxOffice";
import { apiFetch } from "../../lib/api";
import { cn, getImageUrl } from "../../lib/utils";
import { Check, Label, Nothing, Page, PictureField, SearchBox, Sheet, Waiting, btn, field } from "./ui";

interface Film { id: string; name: string; poster_url: string; description: string; spotify_url?: string; status: "available" | "coming_soon"; has_sub_collections?: boolean; sub_collections?: string[]; category?: string }
type Draft = Omit<Film, "id"> & { id?: string; sub_collections: string[] };
const EMPTY: Draft = { name: "", poster_url: "", description: "", spotify_url: "", status: "available", has_sub_collections: false, sub_collections: [], category: "أفلام" };

export default function CollectionsManager() {
  const [films, setFilms] = useState<Film[] | null>(null), [words, setWords] = useState(""), [draft, setDraft] = useState<Draft | null>(null), [part, setPart] = useState(""), [busy, setBusy] = useState(false);
  const load = () => apiFetch("/api/collections").then(setFilms).catch((error) => { toast.error(error.message); setFilms((f) => f ?? []); });
  useEffect(() => { load(); }, []);
  const set = (to: Partial<Draft>) => setDraft((d) => d && { ...d, ...to });
  const addPart = () => { if (part.trim() && draft) { set({ sub_collections: [...draft.sub_collections, part.trim()] }); setPart(""); } };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    const { id, ...body } = draft;
    try { await apiFetch(id ? `/api/collections/${id}` : "/api/collections", { method: id ? "PUT" : "POST", body }); toast.success(id ? "التعديل اتحفظ" : `${body.name} اتضاف`); setDraft(null); load(); } catch (error: any) { toast.error(error.message); } finally { setBusy(false); }
  };
  const remove = async (film: Film) => {
    if (!window.confirm(`تمسح ${film.name}؟`)) return;
    try { await apiFetch(`/api/collections/${film.id}`, { method: "DELETE" }); toast.success("اتمسح"); load(); } catch (error: any) { toast.error(/assigned/.test(error.message) ? "الفيلم عليه منتجات. انقل المنتجات لفيلم تاني الأول" : error.message); }
  };
  if (!films) return <Waiting />;
  const shown = films.filter((f) => f.name.toLowerCase().includes(words.trim().toLowerCase()));

  return (
    <Page title="الأفلام والمجموعات" note={`${films.length} عالم في المتجر`} actions={<button onClick={() => setDraft(EMPTY)} className={btn.main}><Plus className="h-5 w-5" /> فيلم جديد</button>}>
      <SearchBox value={words} set={setWords} hint="اسم الفيلم أو المسلسل" />
      {shown.length ? (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {shown.map((film) => (
            <li key={film.id} className="overflow-hidden rounded-3xl bg-brand-card">
              <button onClick={() => { setPart(""); setDraft({ ...EMPTY, ...film, poster_url: film.poster_url ?? "", description: film.description ?? "", spotify_url: film.spotify_url ?? "", category: film.category ?? "أفلام", sub_collections: film.sub_collections ?? [] }); }} aria-label={`عدّل ${film.name}`} className="block aspect-[2/3] w-full bg-ink-100">{film.poster_url && <img src={getImageUrl(film.poster_url, "w600")} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />}</button>
              <div className="flex items-center gap-1 p-2 pr-4"><p className="min-w-0 flex-1"><bdi className="block truncate text-base font-black">{film.name}</bdi><span className="text-sm font-medium text-brand-dark/75">{film.status === "coming_soon" ? "قريبًا" : film.category || "أفلام"}</span></p><button onClick={() => remove(film)} aria-label={`امسح ${film.name}`} className={cn(btn.icon, "hover:bg-red-50 hover:text-red-700")}><Trash2 className="h-5 w-5" /></button></div>
            </li>
          ))}
        </ul>
      ) : <Nothing>مفيش فيلم بالاسم ده</Nothing>}

      {draft && (
        <Sheet title={draft.id ? `تعديل ${draft.name}` : "فيلم جديد"} onClose={() => setDraft(null)}>
          <form onSubmit={save} className="space-y-5">
            <Label text="الاسم"><input required dir="auto" value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="The Godfather" className={field} /></Label>
            <PictureField tall text="البوستر" value={draft.poster_url} set={(poster_url) => set({ poster_url })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Label text="القسم"><select value={draft.category} onChange={(e) => set({ category: e.target.value })} className={field}>{BOX_OFFICE.map((slot) => <option key={slot.id} value={slot.id}>{slot.subtitle}</option>)}</select></Label>
              <Label text="الحالة"><select value={draft.status} onChange={(e) => set({ status: e.target.value as Film["status"] })} className={field}><option value="available">موجود دلوقتي</option><option value="coming_soon">قريبًا</option></select></Label>
            </div>
            <Label text="موسيقى العالم" hint="لينك سبوتيفاي أو يوتيوب أو ساوندكلاود أو MP3"><input type="url" dir="ltr" value={draft.spotify_url} onChange={(e) => set({ spotify_url: e.target.value })} className={field} /></Label>
            <Label text="الوصف"><textarea rows={3} value={draft.description} onChange={(e) => set({ description: e.target.value })} className={field} /></Label>
            <Check text="ليه أجزاء أو مجموعات جواه" on={Boolean(draft.has_sub_collections)} set={(has_sub_collections) => set({ has_sub_collections })} />
            {draft.has_sub_collections && (
              <div className="space-y-3">
                <div className="flex gap-2"><input value={part} onChange={(e) => setPart(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addPart(); } }} aria-label="اسم الجزء" placeholder="اسم الجزء" className={field} /><button type="button" onClick={addPart} className={cn(btn.soft, "h-12")}>ضيف</button></div>
                <div className="flex flex-wrap gap-2">{draft.sub_collections.map((name, i) => <span key={name + i} className="inline-flex items-center gap-1 rounded-full bg-brand-light py-1 pl-1 pr-4 text-base font-bold"><bdi>{name}</bdi><button type="button" aria-label={`شيل ${name}`} onClick={() => set({ sub_collections: draft.sub_collections.filter((_, k) => k !== i) })} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white"><X className="h-4 w-4" /></button></span>)}</div>
              </div>
            )}
            <button disabled={busy} className={cn(btn.main, "w-full")}>{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Pencil className="h-4 w-4" />}احفظ</button>
          </form>
        </Sheet>
      )}
    </Page>
  );
}

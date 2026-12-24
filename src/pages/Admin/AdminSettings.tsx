import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Download, Loader2, Plus, RefreshCw, Send, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { BOX_OFFICE } from "../../constants/boxOffice";
import { useSettings } from "../../context/SettingsContext";
import { MOODS, type Advert, type Mood } from "../../film/adverts";
import { apiFetch } from "../../lib/api";
import { cn } from "../../lib/utils";
import { Label, Page, Panel, PictureField, Waiting, btn, field } from "./ui";

/** One switch with the words that say what changes in the shop. */
function Switch({ title, children, on, set }: { title: string; children: ReactNode; on: boolean; set: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-4 py-4">
      <span className="min-w-0 flex-1"><span className="block text-lg font-black">{title}</span><span className="mt-1 block text-base font-medium leading-relaxed text-brand-dark/80">{children}</span></span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className={cn("mt-1 flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-dark", on ? "justify-end bg-brand-primary" : "justify-start bg-brand-dark/25")}><span className="h-6 w-6 rounded-full bg-white" /></span>
    </label>
  );
}

export function AdminSettings() {
  const { settings, updateSettings, loading } = useSettings();
  const [form, setForm] = useState(settings), [bot, setBot] = useState({ token: "", chatId: "", saved: false }), [busy, setBusy] = useState(""), [video, setVideo] = useState("");
  useEffect(() => setForm(settings), [settings]);
  useEffect(() => { apiFetch("/api/settings/telegram").then((d) => setBot({ token: "", chatId: d.chatId || "", saved: Boolean(d.hasToken) })).catch(() => {}); }, []);
  if (loading) return <Waiting />;

  const set = (to: Partial<typeof form>) => setForm((was) => ({ ...was, ...to }));
  const act = async (id: string, work: () => Promise<unknown>, done?: string) => { setBusy(id); try { await work(); if (done) toast.success(done); } catch (error: any) { toast.error(error.message || "ما اتحفظش، جرّب تاني"); } finally { setBusy(""); } };
  const sections = [...(form.categories_config ?? [])].sort((a, b) => a.displayOrder - b.displayOrder);
  const place = (list: typeof sections) => set({ categories_config: list.map((s, i) => ({ ...s, displayOrder: i })) });
  const move = (from: number, to: number) => { const list = [...sections]; [list[from], list[to]] = [list[to], list[from]]; place(list); };
  const ads = form.cinema_ads ?? [], setAd = (at: number, to: Partial<Advert>) => set({ cinema_ads: ads.map((ad, i) => (i === at ? { ...ad, ...to } : ad)) });
  const save = (e: FormEvent) => { e.preventDefault(); act("save", async () => { await updateSettings({ ...form, telegram_config: { token: bot.token, chatId: bot.chatId } }); setBot((b) => ({ ...b, token: "", saved: b.saved || Boolean(b.token) })); }, "الإعدادات اتحفظت"); };
  const copyData = () => act("copy", async () => {
    const { data } = await apiFetch("/api/admin/export-db", { method: "POST" });
    if (!data) return;
    const link = document.createElement("a"), file = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    link.href = file; link.download = "static-data.json"; link.click(); URL.revokeObjectURL(file);
  }, "الملف نزل");

  return (
    <Page title="الإعدادات">
      <form onSubmit={save} className="max-w-5xl space-y-6">
        <Panel title="العروض">
          <div className="divide-y-2 divide-brand-card">
            <Switch title="بوستر هدية مع الأوردر" on={Boolean(form.free_poster_offer_enabled)} set={(on) => set({ free_poster_offer_enabled: on })}>العميل يختار بوستر مجاني من السلة، والبانر الكبير يعلن عنه</Switch>
            <Switch title="عرض النوت بوك" on={form.notebook_offer_enabled !== false} set={(on) => set({ notebook_offer_enabled: on })}>بانر العرض والعداد يظهروا، وسعر النوت بوك ينزل للسعر المخفض</Switch>
            <Switch title="لعبة العب واكسب" on={form.vcr_game_enabled !== false} set={(on) => set({ vcr_game_enabled: on })}>بانر اللعبة يظهر في الصفحة الرئيسية</Switch>
            <Switch title="عرض العيد" on={Boolean(form.eid_offer_enabled)} set={(on) => set({ eid_offer_enabled: on })}>كل المنتجات تبقى حجز مسبق، ومع كل أوردر بوستر هدية وعداد للعيد</Switch>
          </div>
        </Panel>

        <Panel title="شاشات دخلة الموقع">
          <p className="text-base font-medium leading-relaxed text-brand-dark/85">الشاشات بتعرض أحدث البوسترات من متجرك لوحدها. لو ضفت إعلان هنا هيظهر مكانها، وبيختفي لوحده بعد آخر يوم.</p>
          <ol className="divide-y-2 divide-brand-card">
            {ads.map((ad, i) => (
              <li key={i} className="space-y-4 py-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <Label text="اسم الفيلم"><input dir="ltr" required maxLength={40} value={ad.title} onChange={(e) => setAd(i, { title: e.target.value })} className={field} /></Label>
                  <Label text="الكلام اللي جنبه"><input maxLength={30} value={ad.note} onChange={(e) => setAd(i, { note: e.target.value })} placeholder="في السينما دلوقتي" className={field} /></Label>
                  <Label text="شكل الإعلان"><select value={ad.mood} onChange={(e) => setAd(i, { mood: e.target.value as Mood })} className={field}>{Object.entries(MOODS).map(([mood, name]) => <option key={mood} value={mood}>{name}</option>)}</select></Label>
                  <Label text="آخر يوم يظهر فيه"><input type="date" value={ad.until || ""} onChange={(e) => setAd(i, { until: e.target.value })} className={field} /></Label>
                  <Label text="لينك الإعلان" hint="سيبه فاضي والضغطة تفتح بحث يوتيوب عن الإعلان الرسمي"><input type="url" dir="ltr" pattern="https?://.*" value={ad.link || ""} onChange={(e) => setAd(i, { link: e.target.value.trim() })} className={field} /></Label>
                  <PictureField text="صورة بدل الرسمة (لو مسموحلك تستخدمها)" value={ad.image || ""} set={(image) => setAd(i, { image })} />
                </div>
                <button type="button" onClick={() => set({ cinema_ads: ads.filter((_, at) => at !== i) })} className={btn.soft}><Trash2 className="h-4 w-4" /> شيل الإعلان</button>
              </li>
            ))}
          </ol>
          {ads.length < 6 && <button type="button" onClick={() => set({ cinema_ads: [...ads, { title: "", note: "في السينما دلوقتي", mood: "city" }] })} className={btn.soft}><Plus className="h-4 w-4" /> ضيف إعلان</button>}
        </Panel>

        <Panel title="أقسام الصفحة الرئيسية">
          <ol className="divide-y-2 divide-brand-card">
            {sections.map((s, i) => (
              <li key={s.id} className="flex items-center gap-2 py-3">
                <span className="w-8 text-lg font-black tabular-nums text-ink-700">{i + 1}</span>
                <span className={cn("min-w-0 flex-1 text-lg font-black", !s.isVisible && "text-brand-dark/60")}>{s.titleAr}</span>
                <button type="button" aria-pressed={s.isVisible} onClick={() => place(sections.map((x) => (x.id === s.id ? { ...x, isVisible: !x.isVisible } : x)))} className={cn(btn.soft, s.isVisible && "bg-brand-light")}>{s.isVisible ? "ظاهر" : "مخفي"}</button>
                <button type="button" disabled={!i} onClick={() => move(i, i - 1)} aria-label={`طلّع ${s.titleAr}`} className={btn.icon}><ArrowUp className="h-5 w-5" /></button>
                <button type="button" disabled={i === sections.length - 1} onClick={() => move(i, i + 1)} aria-label={`نزّل ${s.titleAr}`} className={btn.icon}><ArrowDown className="h-5 w-5" /></button>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="الصور">
          <div className="grid gap-6 md:grid-cols-2">
            {BOX_OFFICE.map((slot) => <PictureField key={slot.id} text={`قسم ${slot.subtitle}`} value={form.categoryImages?.[slot.image] || ""} set={(link) => setForm((was) => ({ ...was, categoryImages: { ...was.categoryImages, [slot.image]: link } }))} />)}
            <PictureField text="خلفية بانر البندل" value={form.hero.imageUrl} set={(imageUrl) => setForm((was) => ({ ...was, hero: { ...was.hero, imageUrl } }))} />
          </div>
        </Panel>

        <Panel title="قناة اليوتيوب">
          <div className="grid gap-4 md:grid-cols-2">
            <Label text="اسم القناة"><input dir="ltr" value={form.youtube_channel_handle || ""} onChange={(e) => set({ youtube_channel_handle: e.target.value })} placeholder="@clacket01" className={field} /></Label>
            <Label text="فيديو ثابت" hint="رقم الفيديو. سيبها فاضية والموقع يجيب آخر فيديو لوحده"><input dir="ltr" value={form.youtube_featured_video_id || ""} onChange={(e) => set({ youtube_featured_video_id: e.target.value })} className={field} /></Label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4"><button type="button" disabled={busy === "video"} onClick={() => act("video", async () => { const d = await apiFetch("/api/youtube/latest?refresh=true"); if (!d?.videoId) throw new Error("ما لقيناش فيديو على القناة"); setVideo(d.title || d.videoId); })} className={btn.soft}><RefreshCw className={cn("h-4 w-4", busy === "video" && "animate-spin")} /> هات آخر فيديو</button>{video && <p className="text-base font-bold"><bdi>{video}</bdi></p>}</div>
        </Panel>

        <Panel title="إشعارات الأوردرات على تليجرام">
          <div className="grid gap-4 md:grid-cols-2">
            <Label text="كود البوت (Token)" hint="بتاخده من @BotFather"><input type="password" autoComplete="off" dir="ltr" value={bot.token} onChange={(e) => setBot({ ...bot, token: e.target.value })} placeholder={bot.saved ? "محفوظ. سيبها فاضية عشان يفضل" : ""} className={field} /></Label>
            <Label text="رقم المحادثة (Chat ID)" hint="بتاخده من @userinfobot"><input dir="ltr" value={bot.chatId} onChange={(e) => setBot({ ...bot, chatId: e.target.value })} className={field} /></Label>
          </div>
          <p className="mt-4 rounded-2xl bg-brand-light p-4 text-base font-bold">ابعت أي رسالة للبوت الأول قبل ما تجرّب، وإلا تليجرام هيرفض</p>
          <button type="button" disabled={busy === "bot" || !bot.chatId} onClick={() => act("bot", async () => { await apiFetch("/api/settings/test-telegram", { method: "POST", body: { token: bot.token, chatId: bot.chatId } }); setBot((b) => ({ ...b, token: "", saved: true })); }, "الرسالة وصلت على تليجرام")} className={cn(btn.soft, "mt-4")}>{busy === "bot" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} ابعت رسالة تجربة</button>
        </Panel>

        <Panel title="نسخة من بيانات المتجر">
          <p className="text-base font-medium leading-relaxed text-brand-dark/85">ملف فيه المنتجات والأفلام والإعدادات. بيتستخدم لما الموقع يتنشر من غير سيرفر.</p>
          <button type="button" disabled={busy === "copy"} onClick={copyData} className={cn(btn.soft, "mt-4")}>{busy === "copy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} نزّل الملف</button>
        </Panel>

        <div className="sticky bottom-0 z-10 -mx-4 bg-white/95 px-4 py-4 md:mx-0 md:px-0"><button disabled={busy === "save"} className={cn(btn.main, "w-full md:w-60")}>{busy === "save" && <Loader2 className="h-5 w-5 animate-spin" />}احفظ الإعدادات</button></div>
      </form>
    </Page>
  );
}

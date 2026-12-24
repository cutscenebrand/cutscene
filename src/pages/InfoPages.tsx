import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Camera, Loader2, MessageCircle, X } from "lucide-react";
import { API_BASE_URL } from "../config";
import { TOPICS } from "../constants/supportTopics";
import { picture } from "../film/cast";
import { apiFetch } from "../lib/api";
import { cn } from "../lib/utils";
import { Live, type LiveProps } from "../live/Live";
import { normalizeEgyptianPhone } from "../utils/phone";

const WHATSAPP = "https://wa.me/201018866315";
const MAIN = "film-button justify-center bg-brand-primary text-white hover:bg-brand-dark disabled:opacity-60";

/** Every page of words: the title and what it says on one side, one of the shop's own things on the other. */
function InfoPage({ title, live, children }: { title: ReactNode; live: Pick<LiveProps, "kind" | "pictures">; children: ReactNode }) {
  return (
    <div dir="rtl" data-live-area className="py-8 text-right md:py-14">
      <div className="grid items-start gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
        <div className="min-w-0"><h1 className="font-brand text-4xl font-black leading-snug md:text-6xl md:leading-snug">{title}</h1><div className="mt-6 space-y-5 text-lg font-medium leading-loose text-brand-dark/90 md:mt-8 md:text-xl md:leading-loose">{children}</div></div>
        <div data-live-clip className="overflow-hidden rounded-[2rem] bg-brand-light lg:sticky lg:top-28"><Live {...live} className="h-72 md:h-[30rem]" /></div>
      </div>
    </div>
  );
}
const Help = () => <p><a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className={cn(MAIN, "text-lg")}><MessageCircle className="h-5 w-5" /> كلمنا على واتساب</a></p>;

export const About = () => (
  <InfoPage title={<>الفيلم خلص، <span className="text-brand-primary">والحكاية لسه</span></>} live={{ kind: "cassette", pictures: [] }}>
    <p>Cutscene متجر مصري للناس اللي بتعيش الأفلام والمسلسلات والأنمي. بنعمل تيشيرتات وهوديز وبوسترات ونوت بوك واستيكرات، وكل تصميم طالع من عالم الحاجة اللي بتحبها.</p>
    <p>ادخل عالم فيلمك، واختار الحاجة اللي شبهك.</p>
    <p><Link to="/box-office" className={cn(MAIN, "text-lg")}>ادخل البوكس أوفيس</Link></p>
  </InfoPage>
);

const QUESTIONS: [string, ReactNode][] = [
  ["الأوردر بيوصل في قد إيه؟", "من 3 لـ 5 أيام عمل بعد ما نأكد معاك الأوردر."],
  ["بتوصلوا فين؟", "كل محافظات مصر. سعر الشحن بيظهرلك أول ما تختار محافظتك، قبل ما تأكد."],
  ["بدفع إزاي؟", "مقدم 150 جنيه بيثبّت الأوردر، والباقي وإنت بتستلم. بنكلمك على واتساب بتفاصيل الدفع."],
  ["أختار مقاسي إزاي؟", "في صفحة كل تيشيرت وهودي هتلاقي المقاسات. ولو محتار كلمنا وهنساعدك."],
  ["ينفع أرجّع الحاجة؟", <>أيوه، خلال 30 يوم. <Link to="/returns" className="font-bold text-ink-700 underline underline-offset-4">شروط الإرجاع</Link></>],
];
export const FAQ = () => (
  <InfoPage title="أسئلة بتتسأل كتير" live={{ kind: "box", pictures: [picture("poster-godfather"), picture("poster-inception"), picture("poster-fightclub")] }}>
    <div className="divide-y-2 divide-brand-card">
      {QUESTIONS.map(([question, answer], i) => <details key={question} open={!i} className="group py-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-xl font-black text-brand-dark md:text-2xl">{question}<span aria-hidden className="text-3xl font-black text-brand-primary transition-transform duration-200 group-open:rotate-45">+</span></summary><p className="mt-3">{answer}</p></details>)}
    </div>
    <Help />
  </InfoPage>
);

export const Terms = () => (
  <InfoPage title="الشروط والأحكام" live={{ kind: "poster", pictures: [picture("poster-inception")] }}>
    <p>استخدامك لموقع Cutscene معناه إنك موافق على الشروط دي.</p>
    <p>كل المحتوى والعلامات والبيانات الموجودة على الموقع ملك Cutscene.</p>
  </InfoPage>
);

export const Returns = () => (
  <InfoPage title="الإرجاع" live={{ kind: "garment", pictures: [picture("spider")] }}>
    <p>معاك 30 يوم من يوم الشراء ترجّع فيهم الحاجة.</p>
    <p>لازم تكون زي ما استلمتها: متلبستش، متغسلتش، والتيكت لسه عليها.</p>
    <Help />
  </InfoPage>
);

const EMPTY = { name: "", phone: "", type: TOPICS[0][0], message: "" };

export function Contact() {
  const [form, setForm] = useState(EMPTY), [image, setImage] = useState<{ file: File; look: string } | null>(null), [busy, setBusy] = useState(false), [wrong, setWrong] = useState<Record<string, string>>({}), [failed, setFailed] = useState(""), [sent, setSent] = useState<{ id: string } | null>(null);
  const set = (key: keyof typeof EMPTY, value: string) => { setForm({ ...form, [key]: value }); setWrong({ ...wrong, [key]: "" }); };
  const pick = (e: ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; if (file.size > 5 * 1024 * 1024) { setFailed("الصورة أكبر من 5 ميجا. اختار واحدة أصغر"); return; } setFailed(""); setImage({ file, look: URL.createObjectURL(file) }); };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const phone = normalizeEgyptianPhone(form.phone), errors = { name: form.name.trim() ? "" : "اكتب اسمك", phone: /^01[0125]\d{8}$/.test(phone) ? "" : "اكتب رقم موبايل مصري من 11 رقم", message: form.message.trim() ? "" : "اكتب رسالتك" };
    setWrong(errors); setFailed("");
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    try {
      let imageUrl = "";
      if (image) { const body = new FormData(); body.append("image", image.file); const up = await fetch(`${API_BASE_URL}/api/support/upload`, { method: "POST", body }); if (!up.ok) throw new Error("الصورة ما اترفعتش. جرّب من غيرها"); imageUrl = (await up.json()).url; }
      const res = await apiFetch("/api/support", { method: "POST", body: { ...form, phone, imageUrl } });
      if (!res.success) throw new Error(res.message);
      setSent({ id: String(res.ticketId ?? "").slice(-8).toUpperCase() }); setForm(EMPTY); setImage(null); window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error: any) { setFailed(error.message || "الرسالة ما وصلتش. جرّب تاني أو كلمنا على واتساب"); } finally { setBusy(false); }
  };
  const error = (key: string) => wrong[key] && <span role="alert" className="mt-2 block text-base font-bold text-red-700">{wrong[key]}</span>;

  return (
    <div dir="rtl" id="contact-portal" className="py-8 text-right md:py-14">
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.35fr] lg:gap-16">
        <div data-live-area className="lg:sticky lg:top-28">
          <h1 className="font-brand text-4xl font-black leading-snug md:text-6xl md:leading-snug">إحنا <span className="text-brand-primary">معاك</span></h1>
          <p className="mt-4 text-lg font-medium leading-loose text-brand-dark/90 md:text-xl">أسرع حاجة واتساب. ولو تحب تكتبلنا بالتفصيل، ابعت من هنا وهنرد عليك على رقمك.</p>
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className={cn(MAIN, "mt-6 text-lg max-sm:w-full")}><MessageCircle className="h-5 w-5" /><bdi dir="ltr">01018866315</bdi></a>
          <p className="mt-4 text-base font-bold text-brand-dark/80">كل يوم من 10 الصبح لـ 11 بالليل</p>
          <Live kind="cassette" pictures={[]} className="mt-8 hidden h-72 rounded-[2rem] bg-brand-light lg:block" />
        </div>
        {sent ? (
          <div role="status" className="rounded-[2rem] bg-brand-light p-6 md:p-10">
            <h2 className="font-brand text-3xl font-black md:text-4xl">رسالتك وصلت</h2>
            <p className="mt-4 text-lg font-medium leading-loose">هنكلمك على رقمك قريب.{sent.id && <> رقم الرسالة <bdi dir="ltr" className="font-black">#{sent.id}</bdi></>}</p>
            <button onClick={() => setSent(null)} className={cn(MAIN, "mt-6")}>ابعت رسالة تانية</button>
          </div>
        ) : (
          <form onSubmit={send} noValidate className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block"><span className="mb-2 block text-lg font-black">اسمك</span><input value={form.name} autoComplete="name" aria-invalid={Boolean(wrong.name)} onChange={(e) => set("name", e.target.value)} className="order-field" />{error("name")}</label>
              <label className="block"><span className="mb-2 block text-lg font-black">موبايلك</span><input type="tel" inputMode="numeric" dir="ltr" autoComplete="tel" placeholder="01xxxxxxxxx" value={form.phone} aria-invalid={Boolean(wrong.phone)} onChange={(e) => set("phone", e.target.value)} className="order-field text-right" />{error("phone")}</label>
            </div>
            <label className="block"><span className="mb-2 block text-lg font-black">الرسالة عن إيه؟</span><select value={form.type} onChange={(e) => set("type", e.target.value)} className="order-field">{TOPICS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
            <label className="block"><span className="mb-2 block text-lg font-black">احكيلنا</span><textarea rows={6} value={form.message} aria-invalid={Boolean(wrong.message)} onChange={(e) => set("message", e.target.value)} placeholder="لو عن أوردر، اكتب رقمه" className="order-field resize-none" />{error("message")}</label>
            {image
              ? <div className="relative inline-block"><img src={image.look} alt="الصورة اللي هتتبعت" className="max-h-44 rounded-2xl" /><button type="button" onClick={() => setImage(null)} aria-label="شيل الصورة" className="absolute left-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-white"><X className="h-5 w-5" /></button></div>
              : <label className="flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-brand-dark/25 px-5 text-base font-bold transition-colors hover:border-brand-primary"><Camera className="h-5 w-5" /> ضيف صورة لو هتوضح (اختياري)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" /></label>}
            {failed && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-base font-bold text-red-700">{failed}</p>}
            <button disabled={busy} className={cn(MAIN, "w-full text-lg")}>{busy && <Loader2 className="h-5 w-5 animate-spin" />}{busy ? "بتتبعت" : "ابعت الرسالة"}</button>
          </form>
        )}
      </div>
    </div>
  );
}

export const NotFound = () => (
  <InfoPage title={<>المشهد ده <span className="text-brand-primary">اتحذف</span></>} live={{ kind: "cassette", pictures: [] }}>
    <p>الصفحة اللي بتدور عليها مش موجودة، أو اللينك ناقص.</p>
    <p className="flex flex-wrap gap-3"><Link to="/shop" className={cn(MAIN, "text-lg")}>ادخل المتجر</Link><Link to="/" className="film-button bg-brand-card text-lg hover:bg-brand-light">الصفحة الرئيسية</Link></p>
  </InfoPage>
);

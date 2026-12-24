import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { Door, Password } from "../components/Door";
import { useAuth } from "../context/AuthContext";
import { cn } from "../lib/utils";
import { isValidEgyptianPhone, normalizeEgyptianPhone } from "../utils/phone";

/** Saved in English, the way older accounts have them. */
const TASTES: [string, string][] = [["Action", "أكشن"], ["Drama", "دراما"], ["Sci-Fi", "خيال علمي"], ["Horror", "رعب"], ["Comedy", "كوميدي"], ["Fantasy", "فانتازيا"], ["Cyberpunk", "سايبربانك"], ["Space", "فضاء"]];

export function Register() {
  const [form, setForm] = useState({ name: "", phone: "", password: "" }), [tastes, setTastes] = useState<string[]>([]), [busy, setBusy] = useState(false), [failed, setFailed] = useState("");
  const { register } = useAuth(), navigate = useNavigate();
  const join = async (e: FormEvent) => {
    e.preventDefault(); setFailed("");
    if (!form.name.trim()) { setFailed("اكتب اسمك"); return; }
    if (!isValidEgyptianPhone(form.phone)) { setFailed("اكتب رقم موبايل مصري من 11 رقم"); return; }
    if (form.password.length < 6) { setFailed("كلمة السر لازم 6 حروف أو أرقام على الأقل"); return; }
    setBusy(true);
    try { await register({ ...form, name: form.name.trim(), favoriteGenres: tastes }); toast.success("حسابك جاهز، أهلًا بيك"); navigate("/account", { replace: true }); }
    catch (error: any) { setFailed(/already registered/i.test(error.message) ? "الرقم ده عليه حساب قبل كده. ادخل بيه" : error.message || "الحساب ما اتعملش. جرّب تاني"); } finally { setBusy(false); }
  };
  return (
    <Door title="اعمل حساب" note="دقيقة واحدة، وأوردراتك تفضل معاك">
      <form noValidate onSubmit={join} className="space-y-5">
        <label className="block"><span className="mb-2 block text-lg font-black">اسمك</span><input required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="order-field" /></label>
        <label className="block"><span className="mb-2 block text-lg font-black">رقم الموبايل</span><input type="tel" inputMode="numeric" dir="ltr" required autoComplete="tel" placeholder="01xxxxxxxxx" value={form.phone} onChange={(e) => setForm({ ...form, phone: normalizeEgyptianPhone(e.target.value) })} className="order-field text-right" /></label>
        <Password fresh value={form.password} set={(password) => setForm({ ...form, password })} />
        <fieldset><legend className="mb-2 text-lg font-black">بتحب إيه؟ <span className="text-base font-medium text-brand-dark/80">اختياري</span></legend><div className="flex flex-wrap gap-2">{TASTES.map(([id, label]) => { const on = tastes.includes(id); return <button key={id} type="button" aria-pressed={on} onClick={() => setTastes(on ? tastes.filter((t) => t !== id) : [...tastes, id])} className={cn("h-11 rounded-full px-4 text-base font-bold transition-colors", on ? "bg-brand-primary text-white" : "bg-brand-card hover:bg-brand-light")}>{label}</button>; })}</div></fieldset>
        {failed && <p role="alert" className="text-base font-bold leading-relaxed text-red-700">{failed}</p>}
        <button disabled={busy} className="film-button w-full justify-center bg-brand-primary text-lg text-white hover:bg-brand-dark disabled:opacity-60">{busy && <Loader2 className="h-5 w-5 animate-spin" />}اعمل الحساب</button>
      </form>
      <p className="mt-6 text-lg font-medium">عندك حساب؟ <Link to="/login" className="font-black text-ink-700 underline underline-offset-4">ادخل من هنا</Link></p>
    </Door>
  );
}

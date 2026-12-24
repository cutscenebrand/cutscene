import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { Door, Password } from "../components/Door";
import { useAuth } from "../context/AuthContext";
import { latinDigits } from "../utils/phone";

export function Login() {
  const [phone, setPhone] = useState(""), [password, setPassword] = useState(""), [busy, setBusy] = useState(false), [failed, setFailed] = useState("");
  const { login } = useAuth(), navigate = useNavigate(), location = useLocation();
  const enter = async (e: FormEvent) => {
    e.preventDefault(); setFailed("");
    if (!phone.trim() || !password) { setFailed("اكتب رقمك وكلمة السر"); return; }
    setBusy(true);
    try { await login({ phone: phone.trim(), password }); toast.success("أهلًا بيك تاني"); navigate(location.state?.from?.pathname || "/", { replace: true }); }
    catch (error: any) { setFailed(error.message || "ما قدرناش ندخلك. راجع الرقم وكلمة السر"); } finally { setBusy(false); }
  };
  return (
    <Door title="ادخل حسابك" note="تابع أوردراتك وارجع للحاجات اللي حفظتها">
      <form noValidate onSubmit={enter} className="space-y-5">
        <label className="block"><span className="mb-2 block text-lg font-black">رقم الموبايل</span><input type="tel" inputMode="numeric" dir="ltr" required autoComplete="tel" placeholder="01xxxxxxxxx" value={phone} onChange={(e) => setPhone(latinDigits(e.target.value))} className="order-field text-right" /></label>
        <Password value={password} set={setPassword} />
        {failed && <p role="alert" className="text-base font-bold leading-relaxed text-red-700">{failed}</p>}
        <button disabled={busy} className="film-button w-full justify-center bg-brand-primary text-lg text-white hover:bg-brand-dark disabled:opacity-60">{busy && <Loader2 className="h-5 w-5 animate-spin" />}ادخل</button>
      </form>
      <p className="mt-6 text-lg font-medium">لسه معندكش حساب؟ <Link to="/register" className="font-black text-ink-700 underline underline-offset-4">اعمل حساب</Link></p>
    </Door>
  );
}

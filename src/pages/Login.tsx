import React, { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { motion } from "motion/react";
import { Ticket, Phone, Lock, UserPlus, Loader2 } from "lucide-react";
import toast from "react-hot-toast";

export function Login() {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || "/";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await login({ phone, password });
      toast.success("أهلاً بك! تم تسجيل الدخول بنجاح.");
      navigate(from, { replace: true });
    } catch (err: any) {
      toast.error(err.message || "فشل تسجيل الدخول. يرجى التأكد من البيانات.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12 bg-gray-50" dir="rtl">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-gray-200 bg-white p-8 shadow-2xl"
      >
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary">
            <Ticket className="h-8 w-8" />
          </div>
          <h1 className="font-brand text-3xl font-black uppercase tracking-tight text-gray-900 italic">
            تسجيل الدخول <span className="text-brand-primary">Box Office</span>
          </h1>
          <p className="mt-2 text-sm text-gray-600">أدخل رقم الهاتف وكلمة المرور للدخول إلى حسابك</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block">رقم الهاتف / Phone Number</label>
            <div className="relative">
              <Phone className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-white py-3 pr-11 pl-4 text-gray-900 placeholder:text-gray-400 focus:border-brand-primary focus:outline-none focus:ring-1 focus:ring-brand-primary transition-all text-left"
                placeholder="01234567890"
                dir="ltr"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block">كلمة المرور / Password</label>
            <div className="relative">
              <Lock className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-gray-300 bg-white py-3 pr-11 pl-4 text-gray-900 placeholder:text-gray-400 focus:border-brand-primary focus:outline-none focus:ring-1 focus:ring-brand-primary transition-all text-left"
                placeholder="••••••••"
                dir="ltr"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary py-3.5 text-sm font-bold text-white transition-all hover:bg-brand-primary/90 disabled:opacity-70 shadow-md active:scale-[0.99]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-white" />
                <span>جاري تسجيل الدخول...</span>
              </>
            ) : (
              "تسجيل الدخول"
            )}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-gray-100 text-center">
          <p className="text-sm text-gray-600">
            ليس لديك حساب بعد؟{" "}
            <Link to="/register" className="font-bold text-brand-primary hover:underline transition-all inline-flex items-center gap-1">
              <UserPlus className="w-4 h-4 inline" />
              أنشئ حساب جديد
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}

import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { picture } from "../film/cast";
import { Live } from "../live/Live";

const CROWD = [picture("poster-godfather"), picture("poster-inception"), picture("poster-fightclub")];

/** The way in: the form on one side, a box of the shop's things opening on the other. */
export function Door({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <div dir="rtl" className="py-6 text-right md:py-12">
      <div data-live-area className="mx-auto grid max-w-6xl overflow-hidden rounded-[2rem] bg-white ring-2 ring-brand-card lg:min-h-[38rem] lg:grid-cols-2 lg:rounded-[2.5rem]">
        <div className="flex flex-col justify-center px-6 py-9 md:px-14 md:py-14"><h1 className="font-brand text-4xl font-black leading-snug md:text-5xl">{title}</h1><p className="mt-3 text-lg font-medium leading-relaxed text-brand-dark/85">{note}</p><div className="mt-7">{children}</div></div>
        <Live kind="box" pictures={CROWD} className="order-first h-56 bg-brand-light lg:order-last lg:h-auto" />
      </div>
    </div>
  );
}

export function Password({ value, set, fresh }: { value: string; set: (words: string) => void; fresh?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <div><label htmlFor="password" className="mb-2 block text-lg font-black">كلمة السر</label>
      <span className="relative block"><input id="password" type={shown ? "text" : "password"} dir="ltr" required minLength={fresh ? 6 : undefined} autoComplete={fresh ? "new-password" : "current-password"} value={value} onChange={(e) => set(e.target.value)} className="order-field pl-14 text-right" /><button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "اخفي كلمة السر" : "أظهر كلمة السر"} className="absolute left-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-brand-dark/75 hover:text-brand-dark">{shown ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></span>
      {fresh && <span className="mt-2 block text-base font-medium text-brand-dark/80">6 حروف أو أرقام على الأقل</span>}
    </div>
  );
}

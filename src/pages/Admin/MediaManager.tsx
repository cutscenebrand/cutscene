import { useEffect, useState } from "react";
import { Copy } from "lucide-react";
import toast from "react-hot-toast";
import { apiFetch } from "../../lib/api";
import { getImageUrl } from "../../lib/utils";
import { Nothing, Page, SearchBox, Waiting, btn, count } from "./ui";

const STEP = 60;

export function MediaManager() {
  const [media, setMedia] = useState<{ url: string; title: string; second: boolean }[] | null>(null), [words, setWords] = useState(""), [most, setMost] = useState(STEP);
  useEffect(() => {
    apiFetch("/api/admin/products").then((products: any[]) => {
      const all = products.flatMap((p) => [{ url: p.images?.main, title: p.title, second: false }, { url: p.images?.trailer, title: p.title, second: true }]).filter((m) => m.url);
      setMedia([...new Map(all.map((m) => [m.url, m])).values()]);
    }).catch((error) => { toast.error(error.message); setMedia([]); });
  }, []);
  if (!media) return <Waiting />;
  const q = words.trim().toLowerCase(), found = media.filter((m) => m.title.toLowerCase().includes(q));
  const copy = (url: string) => navigator.clipboard.writeText(getImageUrl(url)).then(() => toast.success("اللينك اتنسخ"), () => toast.error("المتصفح منع النسخ"));
  return (
    <Page title="الصور" note={`${count(media.length)} صورة على المنتجات`}>
      <SearchBox value={words} set={(w) => { setWords(w); setMost(STEP); }} hint="اسم المنتج" />
      {found.length ? <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4 2xl:grid-cols-6">
        {found.slice(0, most).map((m) => (
          <li key={m.url} className="overflow-hidden rounded-2xl bg-brand-card">
            <a href={getImageUrl(m.url, "w2000")} target="_blank" rel="noopener noreferrer" className="block aspect-square p-3"><img src={getImageUrl(m.url, "w400")} alt={m.title} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain" /></a>
            <div className="flex items-center gap-1 pb-2 pr-4"><p className="min-w-0 flex-1 text-sm font-bold"><bdi className="block truncate">{m.title}</bdi><span className="font-medium text-brand-dark/75">{m.second ? "الصورة التانية" : "الصورة الأساسية"}</span></p><button onClick={() => copy(m.url)} aria-label={`انسخ لينك ${m.title}`} className={btn.icon}><Copy className="h-4 w-4" /></button></div>
          </li>
        ))}
      </ul> : <Nothing>مفيش صور بالاسم ده</Nothing>}
      {found.length > most && <button onClick={() => setMost(most + STEP)} className={btn.soft}>هات كمان</button>}
    </Page>
  );
}

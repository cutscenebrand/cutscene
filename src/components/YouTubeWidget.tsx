import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpLeft, Play } from "lucide-react";
import { apiFetch } from "../lib/api";
import { cn } from "../lib/utils";

interface Video { id: string; title: string; publishedAt: string; views: number; short?: boolean }
interface Channel { handle: string; url: string; videos: Video[] }

const CLACKET: Channel = { handle: "@clacket01", url: "https://www.youtube.com/@clacket01", videos: [] };

const ago = (date: string) => {
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 864e5);
  if (!Number.isFinite(days) || days < 0) return "";
  const say = new Intl.RelativeTimeFormat("ar-EG-u-nu-latn", { numeric: "auto" });
  return days < 14 ? say.format(-days, "day") : days < 60 ? say.format(-Math.round(days / 7), "week") : days < 365 ? say.format(-Math.round(days / 30), "month") : say.format(-Math.round(days / 365), "year");
};
const count = (n: number) => (n > 0 ? `${new Intl.NumberFormat("ar-EG-u-nu-latn", { notation: "compact", maximumFractionDigits: 1 }).format(n)} مشاهدة` : "");
const facts = (v: Video) => [ago(v.publishedAt), count(v.views)].filter(Boolean).join(" · ");

/** A video's own picture, upright for a Short. Not every size exists for every video; YouTube then answers with a tiny grey one. */
function Still({ id, short }: { id: string; short?: boolean }) {
  const sizes = [short ? "oardefault" : "maxresdefault", "hqdefault"], [at, setAt] = useState(0), next = () => setAt((n) => Math.min(n + 1, sizes.length - 1));
  return <img src={`https://i.ytimg.com/vi/${id}/${sizes[at]}.jpg`} alt="" loading="lazy" decoding="async" onError={next} onLoad={(e) => { if (e.currentTarget.naturalWidth < 200) next(); }} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />;
}

/** The brand's cinema channel: its newest videos in a row, each in its own shape. Nothing plays, and YouTube loads nothing but pictures, before a tap. */
export function YouTubeWidget() {
  const [channel, setChannel] = useState<Channel | null>(null), [playing, setPlaying] = useState("");
  const row = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let gone = false;
    apiFetch("/api/youtube/latest").then((data: any) => {
      if (gone) return;
      const feed: Video[] = Array.isArray(data?.videos) ? data.videos : [], first = feed.find((v) => v.id === data?.videoId) ?? (data?.videoId ? { id: data.videoId, title: data.title || "", publishedAt: data.publishedAt || "", views: 0 } : null);
      setChannel({ handle: data?.channelHandle || CLACKET.handle, url: data?.channelUrl || CLACKET.url, videos: first ? [first, ...feed.filter((v) => v.id !== first.id)].slice(0, 10) : [] });
    }).catch(() => !gone && setChannel(CLACKET));
    return () => { gone = true; };
  }, []);

  const { handle, url, videos } = channel ?? CLACKET, waiting = !channel;
  const move = (way: 1 | -1) => row.current?.scrollBy({ left: way * row.current.clientWidth * 0.7, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  // Every card in the row is equally tall; its width follows the video.
  const card = (short?: boolean) => cn("relative block overflow-hidden rounded-2xl bg-white/10 md:rounded-3xl", short ? "h-[22rem] w-[12.375rem] md:h-[29rem] md:w-[16.3125rem]" : "aspect-video w-[min(78vw,20rem)] md:h-[29rem] md:w-auto max-md:h-[22rem]");

  return (
    <section dir="rtl" aria-labelledby="clacket" className="overflow-hidden rounded-[1.75rem] bg-brand-dark text-white md:rounded-[2.5rem]">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 px-5 pb-6 pt-8 md:px-10 md:pb-8 md:pt-11">
        <div className="space-y-2">
          <h2 id="clacket" className="font-brand text-3xl font-black leading-tight md:text-5xl md:leading-tight">كلاكيت على يوتيوب</h2>
          <p className="max-w-xl text-sm font-medium leading-relaxed text-white/80 md:text-lg">حكايات ومراجعات الأفلام اللي بنلبسها. قناتنا: <bdi dir="ltr" className="font-bold text-white">{handle}</bdi></p>
        </div>
        <div className="flex items-center gap-3">
          <a href={`${url}?sub_confirmation=1`} target="_blank" rel="noopener noreferrer" className="film-button bg-brand-primary text-white hover:bg-white hover:text-brand-dark max-md:px-6 max-md:py-3 max-md:text-sm">اشترك في القناة <ArrowUpLeft className="h-5 w-5" /></a>
          {videos.length > 3 && <div className="hidden gap-3 md:flex">
            <button onClick={() => move(1)} aria-label="الفيديوهات الأحدث" className="stage-button"><ArrowRight className="h-5 w-5" /></button>
            <button onClick={() => move(-1)} aria-label="الفيديوهات الأقدم" className="stage-button"><ArrowLeft className="h-5 w-5" /></button>
          </div>}
        </div>
      </div>

      {(waiting || videos.length > 0) && (
        <ul ref={row} className="flex snap-x gap-4 overflow-x-auto px-5 pb-7 [scroll-padding-inline:1.25rem] [scrollbar-color:rgb(255_255_255/0.35)_transparent] [scrollbar-width:thin] md:gap-6 md:px-10 md:pb-9 md:[scroll-padding-inline:2.5rem]">
          {waiting ? Array.from({ length: 6 }, (_, i) => <li key={i} className="shrink-0"><span className={card(true)} /></li>)
            : videos.map((v) => (
              <li key={v.id} className="w-min shrink-0 snap-start">
                <div className={card(v.short)}>
                  {playing === v.id
                    ? <iframe className="absolute inset-0 h-full w-full" src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0&playsinline=1`} title={v.title || "فيديو من كلاكيت"} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                    : <button onClick={() => setPlaying(v.id)} aria-label={`شغّل: ${v.title}`} className="group absolute inset-0 h-full w-full focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-white">
                        <Still id={v.id} short={v.short} />
                        <span className="absolute bottom-3 right-3 grid h-12 w-12 place-items-center rounded-full bg-brand-primary text-white shadow-lg transition-colors duration-200 group-hover:bg-white group-hover:text-brand-dark md:bottom-4 md:right-4 md:h-14 md:w-14"><Play className="ml-0.5 h-5 w-5 fill-current md:h-6 md:w-6" /></span>
                      </button>}
                </div>
                <h3 className="mt-3 line-clamp-2 px-1 text-sm font-bold leading-relaxed md:text-base md:leading-relaxed"><bdi>{v.title}</bdi></h3>
                <p className="mt-1 px-1 text-sm font-medium text-white/75">{facts(v)}</p>
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}

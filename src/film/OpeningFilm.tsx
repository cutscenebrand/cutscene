import { lazy, useCallback, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Play, Volume2 } from "lucide-react";
import { newest } from "./adverts";
import { CHAPTERS, CUT, DOORS, FILM_END, NAME, picture, PORTAL, POSTERS, STOPS, WHITE } from "./cast";
import { frontStill } from "./front";
import { soundAt, speedAt } from "./timing";
import { isPhone } from "./phone";
import { sinceBoot, useBootOver } from "./boot";
import { FilmStage, priceText, productByPicture, type FilmSceneProps } from "./FilmStage";

const OpeningScene = lazy(() => import("./OpeningScene"));
/** Browsers keep the file for a week: raise the number when the sound changes. */
const [SOUND, SOUND_TALL] = ["sound", "sound-tall"].map((name) => ({ src: `${import.meta.env.BASE_URL}film/cinema/${name}.aac?v=4`, secondsAt: soundAt }));

/** 0 is the street, 1 the foyer, 2 the hall. A half means the walk between two of them. */
const sceneAt = (at: number) => (at < 0.5 ? 0 : at < DOORS ? 0.5 : at < PORTAL - 0.45 ? 1 : at < PORTAL + 0.2 ? 1.5 : at < CUT - 0.12 ? 2 : 2.5);

export function OpeningFilm({ products, onSkip }: { products: any[]; onSkip: () => void }) {
  const navigate = useNavigate(), [phone] = useState(() => isPhone(window.innerWidth, window.innerHeight)), [late] = useState(sinceBoot);
  useBootOver();
  const garments = useMemo(() => STOPS.map((stop) => productByPicture(products, stop.drive)), [products]);
  const posters = useMemo(() => POSTERS.map((poster) => productByPicture(products, poster.drive)), [products]);

  // The scene is built once; it reads whatever products have arrived by the time something is tapped.
  const signs = useMemo(() => newest(Array.isArray(products) ? products : []), [products]), found = useRef({ garments, posters, signs });
  found.current = { garments, posters, signs };
  const onSigns = useCallback(() => found.current.signs, []);
  const Scene = useCallback((props: FilmSceneProps) => {
    const label = (product: any): [string, string] | null => product && [product.title.trim(), priceText(product)];
    const open = (product: any, otherwise: string) => navigate(product ? `/product/${product.id}` : otherwise);
    return (
      <OpeningScene {...props} posters={onSigns} stopLabel={(i) => label(found.current.garments[i])} posterLabel={(i) => label(found.current.posters[i])}
        onOpenStop={(i) => open(found.current.garments[i], "/shop?category=tshirts")}
        onOpenPoster={(i) => open(found.current.posters[i], "/shop?category=portraits")} />
    );
  }, [navigate, onSigns]);

  return (
    <FilmStage
      label="عرض منتجات كت سين"
      className="bg-[#0a1626] text-white"
      length={FILM_END} whiteFrom={WHITE} chapters={CHAPTERS} sceneAt={sceneAt} speedAt={speedAt} stillFor={Math.max(1, 700 - late)} onSkip={onSkip}
      Scene={Scene} sound={phone ? SOUND_TALL : SOUND}
      still={<img src={picture(`cinema/first${phone ? "" : "-wide"}`)} alt="" fetchPriority="high" style={frontStill(phone)} />}
      intro={(play, listen) => (
        <>
          <div className="space-y-1.5 md:max-w-[23rem] lg:max-w-[31rem] md:space-y-3">
            <h1 className="film-word font-brand text-[min(2.05rem,8.4vw)] font-black leading-[1.15] md:text-[2.8rem] lg:text-[3.6rem] md:leading-[1.2]">البس <br className="md:hidden" />مشهدك المفضل</h1>
            <p className="film-word text-[min(0.8rem,3.25vw)] font-bold [--wait:0.12s] md:text-xl lg:whitespace-nowrap">تيشيرتات وهوديز وبوسترات من أفلامك ومسلسلاتك</p>
          </div>
          <div className="film-word pointer-events-auto flex gap-3 max-[359px]:gap-2 [--wait:0.24s]">
            {play && <button onClick={play} className="film-button max-[389px]:px-5 bg-brand-dark text-white hover:bg-white hover:text-brand-dark"><Play className="h-5 w-5 fill-current" /><span>ابدأ<span className="max-[389px]:sr-only md:max-lg:sr-only"> العرض</span></span></button>}
            <button onClick={onSkip} className="film-button bg-white text-brand-dark hover:bg-brand-dark hover:text-white">ادخل المتجر</button>
            {listen && !play && <button data-play onClick={listen} className="film-button film-enter md:order-first max-lg:px-5 max-[359px]:px-3.5 bg-brand-primary text-white hover:bg-white hover:text-brand-dark"><Volume2 className="h-5 w-5" /><span><span className="max-lg:sr-only">شغّل </span>بالصوت</span></button>}
          </div>
        </>
      )}
      caption={(scene) => {
        const [title, line, to, more] = scene === 1 ? ["المعروض دلوقتي", "دوس على أي قطعة تشوف تفاصيلها", "/shop", "كل المنتجات"] : scene === 2 ? ["كل فيلم وله عالم", "ادخل عالم فيلمك وشوف قطعه", "/box-office", "ادخل العوالم"] : [];
        return to && (
          <>
            <div className="film-enter pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-[#0a1420] via-[#0a1420]/55 to-transparent" />
            <div className="film-caption film-enter">
              <div className="space-y-1">
                <p className="font-brand text-2xl font-black leading-tight md:text-5xl">{title}</p>
                <p className="text-sm font-bold md:text-xl md:text-brand-light">{line}</p>
              </div>
              <Link to={to} className="film-button bg-brand-primary text-white hover:bg-white hover:text-brand-dark">{more} <ArrowLeft className="h-5 w-5" /></Link>
            </div>
          </>
        );
      }}
    />
  );
}

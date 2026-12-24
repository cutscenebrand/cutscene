import { X } from "lucide-react";
import { useMusic } from "../context/MusicContext";
import { playerFor } from "../lib/music";
import { MusicLink } from "./MusicLink";

export function GlobalMusicPlayer() {
  const { currentTrackUrl, setTrack } = useMusic();
  if (!playerFor(currentTrackUrl)) return null;
  return (
    <div className="fixed bottom-24 left-4 right-4 z-[9999] rounded-xl bg-black/80 shadow-2xl backdrop-blur-md transition duration-500 animate-in slide-in-from-bottom-10 md:bottom-4 md:left-auto md:right-4 md:w-96">
      <button onClick={() => setTrack(null)} aria-label="اقفل الموسيقى" title="اقفل الموسيقى" className="absolute -right-2 -top-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-brand-dark text-white shadow-lg transition-colors hover:bg-brand-primary">
        <X className="h-4 w-4" />
      </button>
      <MusicLink link={currentTrackUrl} auto className="rounded-xl" />
    </div>
  );
}

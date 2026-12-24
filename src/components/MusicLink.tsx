import { playerFor, playing } from "../lib/music";

/** Plays a music link pasted in the admin, in its own service's player. Draws nothing when the link is not one we know. */
export function MusicLink({ link, auto = false, className }: { link?: string | null; auto?: boolean; className?: string }) {
  const player = playerFor(link);
  if (!player) return null;
  if (player.kind === "audio") return <audio key={player.src} src={player.src} controls autoPlay={auto} loop={auto} className={`block w-full ${className ?? ""}`} />;
  return <iframe key={player.src} title="موسيقى الفيلم" src={auto ? playing(player.src) : player.src} width="100%" height={player.height} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" className={`block border-0 ${className ?? ""}`} />;
}

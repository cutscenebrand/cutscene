/** The player for a music link pasted in the admin: Spotify, YouTube, SoundCloud or an audio file. Null when it is none of them. */
export function playerFor(link?: string | null): { kind: "frame" | "audio"; src: string; height: number } | null {
  const text = String(link ?? "").trim();
  if (!text) return null;
  const spotify = text.match(/spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?(track|album|playlist|artist|episode|show)\/(\w+)/) ?? text.match(/^spotify:(track|album|playlist|artist|episode|show):(\w+)/);
  if (spotify || /^\w{22}$/.test(text)) return { kind: "frame", src: `https://open.spotify.com/embed/${spotify ? `${spotify[1]}/${spotify[2]}` : `track/${text}`}`, height: 80 };
  let url: URL;
  try { url = new URL(/^https?:\/\//.test(text) ? text : `https://${text}`); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = host === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v") ?? url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1];
    return id && /^[\w-]{6,20}$/.test(id) ? { kind: "frame", src: `https://www.youtube.com/embed/${id}?playsinline=1`, height: 200 } : null;
  }
  if (host === "soundcloud.com") return { kind: "frame", src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url.href)}&color=%233a86ff`, height: 120 };
  if (/\.(mp3|m4a|ogg|wav|aac)$/i.test(url.pathname)) return { kind: "audio", src: url.href, height: 54 };
  return null;
}

/** The same player, starting by itself where the browser allows it. */
export const playing = (src: string) => { const url = new URL(src); url.searchParams.set(url.hostname === "w.soundcloud.com" ? "auto_play" : "autoplay", url.hostname === "w.soundcloud.com" ? "true" : "1"); return url.toString(); };

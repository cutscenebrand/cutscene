import { Request, Response } from "express";
import { db } from "../db";

let memoryCache: {
  videoId: string;
  title: string;
  publishedAt: string;
  channelHandle: string;
  channelId: string;
  cachedAt: number;
  videos: Video[];
} | null = null;

export interface Video { id: string; title: string; publishedAt: string; views: number; short: boolean }

const plain = (s = "") => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
/** The channel's newest videos, from YouTube's public feed. */
const readFeed = (xml: string): Video[] => xml.split("<entry>").slice(1).flatMap((entry) => {
  const id = entry.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1];
  return id ? [{ id, title: plain(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1]), publishedAt: entry.match(/<published>(.*?)<\/published>/)?.[1] ?? "", views: Number(entry.match(/<media:statistics views="(\d+)"/)?.[1] ?? 0), short: /href="[^"]*\/shorts\//.test(entry) }] : [];
});
const loadFeed = async (channelId: string): Promise<Video[]> => {
  if (!/^UC[\w-]{22}$/.test(channelId)) return [];
  const answer = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, { signal: AbortSignal.timeout(8000) });
  return answer.ok ? readFeed(await answer.text()) : [];
};

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes cache

export async function getLatestVideo(req: Request, res: Response) {
  try {
    const forceRefresh = req.query.refresh === "true";

    // 1. Fetch settings from DB
    let channelHandle = "@clacket01";
    let channelId = "UC-70ruCfZAEdtg9EWSy5Kwg";
    let manualVideoId = "";

    try {
      const handleRes = await db.execute("SELECT value FROM settings WHERE key = 'youtube_channel_handle'");
      if (handleRes.rows.length > 0 && handleRes.rows[0].value) {
        channelHandle = String(handleRes.rows[0].value).trim();
      }

      const idRes = await db.execute("SELECT value FROM settings WHERE key = 'youtube_channel_id'");
      if (idRes.rows.length > 0 && idRes.rows[0].value) {
        channelId = String(idRes.rows[0].value).trim();
      }

      const overrideRes = await db.execute("SELECT value FROM settings WHERE key = 'youtube_featured_video_id'");
      if (overrideRes.rows.length > 0 && overrideRes.rows[0].value) {
        manualVideoId = String(overrideRes.rows[0].value).trim();
      }
    } catch (dbErr) {
      console.warn("Could not read youtube settings from DB, using defaults:", dbErr);
    }

    // 2. If manual override is set, return it directly
    if (manualVideoId) {
      const videos = await loadFeed(channelId).catch(() => [] as Video[]);
      return res.json({
        success: true,
        videos,
        videoId: manualVideoId,
        title: videos.find((v) => v.id === manualVideoId)?.title || "الفيديو المختار من القناة",
        channelHandle,
        channelUrl: `https://www.youtube.com/${channelHandle}`,
        embedUrl: `https://www.youtube.com/embed/${manualVideoId}`,
        thumbnail: `https://i.ytimg.com/vi/${manualVideoId}/hqdefault.jpg`,
        isOverride: true,
        cachedAt: new Date().toISOString()
      });
    }

    // 3. Return memory cache if fresh and not force-refreshed
    const now = Date.now();
    if (!forceRefresh && memoryCache && (now - memoryCache.cachedAt < CACHE_TTL_MS)) {
      return res.json({
        success: true,
        videoId: memoryCache.videoId,
        videos: memoryCache.videos,
        title: memoryCache.title,
        publishedAt: memoryCache.publishedAt,
        channelHandle: memoryCache.channelHandle,
        channelUrl: `https://www.youtube.com/${memoryCache.channelHandle}`,
        embedUrl: `https://www.youtube.com/embed/${memoryCache.videoId}`,
        thumbnail: `https://i.ytimg.com/vi/${memoryCache.videoId}/hqdefault.jpg`,
        isOverride: false,
        cachedAt: new Date(memoryCache.cachedAt).toISOString()
      });
    }

    // 4. Resolve channel ID if missing or changed
    if (!channelId && channelHandle) {
      try {
        const cleanHandle = channelHandle.startsWith("@") ? channelHandle : `@${channelHandle}`;
        const pageRes = await fetch(`https://www.youtube.com/${cleanHandle}`, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
        });
        if (pageRes.ok) {
          const html = await pageRes.text();
          const match = html.match(/\"channelId\":\"(UC[^\"]+)\"/) || 
                        html.match(/\"externalId\":\"(UC[^\"]+)\"/) || 
                        html.match(/\/channel\/(UC[a-zA-Z0-9_-]{22})/);
          if (match) {
            channelId = match[1];
          }
        }
      } catch (err) {
        console.warn("Failed resolving channel ID from handle:", err);
      }
    }

    // 5. Fetch YouTube RSS Feed
    let latestVideoId = "";
    let videoTitle = "";
    let publishedAt = "";

    let videos: Video[] = [];
    if (channelId) {
      videos = await loadFeed(channelId).catch((err) => { console.warn("YouTube RSS feed fetch error:", err); return []; });
      if (videos.length) { latestVideoId = videos[0].id; videoTitle = videos[0].title; publishedAt = videos[0].publishedAt; }
    }

    // Fallback scraping if RSS failed
    if (!latestVideoId && channelHandle) {
      try {
        const cleanHandle = channelHandle.startsWith("@") ? channelHandle : `@${channelHandle}`;
        const pageRes = await fetch(`https://www.youtube.com/${cleanHandle}`, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
        });
        if (pageRes.ok) {
          const html = await pageRes.text();
          const match = html.match(/\"videoId\":\"([a-zA-Z0-9_-]{11})\"/);
          if (match && match[1]) {
            latestVideoId = match[1];
          }
        }
      } catch (scrapeErr) {
        console.warn("YouTube handle scraping error:", scrapeErr);
      }
    }

    // Hard fallback if all network requests failed
    if (!latestVideoId) {
      latestVideoId = "z9GXZiffYGw"; // Default latest video ID from Clacket channel
      videoTitle = "أحدث فيديو على قناة Clacket";
    }

    // Save to memory cache
    memoryCache = {
      videoId: latestVideoId,
      title: videoTitle,
      publishedAt: publishedAt || new Date().toISOString(),
      channelHandle,
      channelId,
      cachedAt: now,
      videos
    };

    return res.json({
      success: true,
      videoId: latestVideoId,
      videos,
      title: videoTitle,
      publishedAt: publishedAt || new Date().toISOString(),
      channelHandle,
      channelUrl: `https://www.youtube.com/${channelHandle}`,
      embedUrl: `https://www.youtube.com/embed/${latestVideoId}`,
      thumbnail: `https://i.ytimg.com/vi/${latestVideoId}/hqdefault.jpg`,
      isOverride: false,
      cachedAt: new Date(now).toISOString()
    });
  } catch (error: any) {
    console.error("Error in getLatestVideo:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Failed to fetch latest video",
      videoId: "z9GXZiffYGw",
      embedUrl: "https://www.youtube.com/embed/z9GXZiffYGw"
    });
  }
}

import { Request, Response } from "express";
import { db } from "../db";

let memoryCache: {
  videoId: string;
  title: string;
  publishedAt: string;
  channelHandle: string;
  channelId: string;
  cachedAt: number;
} | null = null;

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
      return res.json({
        success: true,
        videoId: manualVideoId,
        title: "الفيديو المختار من القناة",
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

    if (channelId) {
      try {
        const rssRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
        });

        if (rssRes.ok) {
          const xml = await rssRes.text();
          const entries = xml.split("<entry>");
          if (entries.length > 1) {
            const firstEntry = entries[1];
            const vIdMatch = firstEntry.match(/<yt:videoId>(.*?)<\/yt:videoId>/);
            const titleMatch = firstEntry.match(/<title>(.*?)<\/title>/);
            const pubMatch = firstEntry.match(/<published>(.*?)<\/published>/);

            if (vIdMatch && vIdMatch[1]) {
              latestVideoId = vIdMatch[1].trim();
              videoTitle = titleMatch ? titleMatch[1]
                .replace(/&quot;/g, '"')
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>') : "";
              publishedAt = pubMatch ? pubMatch[1] : "";
            }
          }
        }
      } catch (rssErr) {
        console.warn("YouTube RSS feed fetch error:", rssErr);
      }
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
      cachedAt: now
    };

    return res.json({
      success: true,
      videoId: latestVideoId,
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

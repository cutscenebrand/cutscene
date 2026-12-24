import { useState, useEffect } from "react";
import { Youtube, Sparkles, ExternalLink, RefreshCw, Play } from "lucide-react";
import { apiFetch } from "../lib/api";

interface YouTubeWidgetProps {
  className?: string;
  showTitle?: boolean;
  compact?: boolean;
}

export function YouTubeWidget({ className = "", showTitle = true, compact = false }: YouTubeWidgetProps) {
  const [videoData, setVideoData] = useState<{
    videoId: string;
    title?: string;
    channelHandle?: string;
    channelUrl?: string;
    embedUrl?: string;
  }>({
    videoId: "z9GXZiffYGw", // Default fallback
    title: "",
    channelHandle: "@clacket01",
    channelUrl: "https://www.youtube.com/@clacket01",
    embedUrl: "https://www.youtube.com/embed/z9GXZiffYGw"
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadLatestVideo() {
      try {
        const data = await apiFetch("/api/youtube/latest");
        if (isMounted && data && data.videoId) {
          setVideoData({
            videoId: data.videoId,
            title: data.title || "",
            channelHandle: data.channelHandle || "@clacket01",
            channelUrl: data.channelUrl || "https://www.youtube.com/@clacket01",
            embedUrl: data.embedUrl || `https://www.youtube.com/embed/${data.videoId}`
          });
        }
      } catch (err) {
        console.warn("Could not fetch latest YouTube video, using fallback:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadLatestVideo();
    return () => { isMounted = false; };
  }, []);

  return (
    <div className={`w-full bg-gradient-to-b from-gray-950 to-black rounded-3xl overflow-hidden border border-white/10 shadow-2xl transition-all ${className}`}>
      {/* Header bar */}
      <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-white/5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="bg-red-600 p-2 rounded-xl shadow-lg shadow-red-600/30 flex items-center justify-center">
            <Youtube className="h-5 w-5 text-white" />
          </div>
          <div className="flex flex-col text-right">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black uppercase tracking-wider text-white">YOUTUBE CHANNEL</span>
              <span className="inline-flex items-center gap-1 bg-red-500/20 text-red-400 text-[9px] font-bold px-2 py-0.5 rounded-full border border-red-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span>
                أحدث فيديو
              </span>
            </div>
            <span className="text-[10px] text-white/50 font-mono font-bold">{videoData.channelHandle || "@clacket01"}</span>
          </div>
        </div>

        <a 
          href={`${videoData.channelUrl || "https://www.youtube.com/@clacket01"}?sub_confirmation=1`}
          target="_blank" 
          rel="noopener noreferrer"
          className="text-xs font-black bg-red-600 hover:bg-red-700 px-5 py-2.5 rounded-xl text-white transition-all shadow-lg shadow-red-600/25 hover:shadow-red-600/40 active:scale-95 flex items-center gap-1.5"
        >
          <span>SUBSCRIBE</span>
        </a>
      </div>

      {/* Video Title if available */}
      {showTitle && videoData.title && (
        <div className="px-5 py-3 bg-white/[0.02] border-b border-white/5 flex items-center justify-between text-right">
          <p className="text-xs sm:text-sm font-bold text-white/90 line-clamp-1 leading-relaxed">
            {videoData.title}
          </p>
          <a
            href={`https://www.youtube.com/watch?v=${videoData.videoId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] text-white/50 hover:text-white flex items-center gap-1 transition-colors shrink-0 mr-3"
            title="مشاهدة على يوتيوب"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* Embedded Player */}
      <div className="aspect-video relative bg-black group">
        <iframe 
          className="absolute inset-0 w-full h-full"
          src={`${videoData.embedUrl || `https://www.youtube.com/embed/${videoData.videoId}`}?rel=0`}
          title={videoData.title || "YouTube video player"} 
          frameBorder="0" 
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
          allowFullScreen
        ></iframe>
      </div>
    </div>
  );
}

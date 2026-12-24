import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { cn } from "../lib/utils";
import { Live, type LiveProps } from "../live/Live";
import { BOX_PICTURES } from "./HeroBanner";

interface LiveBannerProps {
  title: string;
  text: string;
  action: string;
  to: string;
  live: Pick<LiveProps, "kind" | "pictures"> | null;
  /** Two of them fit side by side. */
  compact?: boolean;
}

/** A dark band that leads to another page, with the thing itself standing in it. */
export function LiveBanner({ title, text, action, to, live, compact }: LiveBannerProps) {
  return (
    <div dir="rtl" data-live-area data-live-clip
      className={cn("relative grid items-center overflow-hidden rounded-[1.75rem] bg-brand-dark text-white md:rounded-[2.5rem]", live && (compact ? "grid-cols-[1fr_8.5rem] md:grid-cols-[1fr_15rem]" : "md:grid-cols-[1fr_24rem]"))}>
      {live && <Live {...live} className={compact ? "order-last h-full min-h-52 md:min-h-64" : "h-56 md:order-last md:h-80"} />}
      <div className={cn("relative z-30 space-y-4", compact ? "py-7 pr-5 md:py-8 md:pr-9" : "px-6 pb-8 md:py-10 md:pl-0 md:pr-12")}>
        <h3 className={cn("font-brand font-black leading-snug", compact ? "text-lg md:text-2xl md:leading-snug" : "text-2xl md:text-4xl md:leading-snug")}>{title}</h3>
        <p className={cn("max-w-[36rem] text-sm font-medium leading-relaxed text-white/80", !compact && "md:text-base")}>{text}</p>
        <Link to={to} className={cn("film-button bg-brand-primary text-white hover:bg-white hover:text-brand-dark", compact ? "px-5 py-3 text-sm" : "max-sm:w-full max-sm:justify-center max-sm:px-4 max-sm:text-sm")}>{action} <ArrowLeft className="h-5 w-5" /></Link>
      </div>
    </div>
  );
}

/** The way to the bundles page, with the box that opens. */
export const BundlesBanner = (props: Pick<LiveBannerProps, "title" | "text" | "action" | "compact">) => <LiveBanner {...props} to="/bundles" live={{ kind: "box", pictures: BOX_PICTURES }} />;

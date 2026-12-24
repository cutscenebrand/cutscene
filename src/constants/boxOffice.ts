import { Film, Sparkles, Tv, type LucideIcon } from "lucide-react";

export interface Slot {
  /** Kept with every film in the database: never change it once films use it. */
  id: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  /** The name of its picture in the admin settings. */
  image: string;
  fallback: string;
}

/** The big cards of the Box Office. A card added here also appears in the admin's film form and picture settings. */
export const BOX_OFFICE: Slot[] = [
  { id: "أفلام", title: "Movies", subtitle: "أفلام", icon: Film, image: "movies", fallback: "https://images.unsplash.com/photo-1542204165-65bf26472b9b?q=80&w=1000&auto=format&fit=crop" },
  { id: "مسلسلات", title: "TV Shows", subtitle: "مسلسلات", icon: Tv, image: "tvShows", fallback: "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?q=80&w=1000&auto=format&fit=crop" },
  { id: "انمي", title: "Anime", subtitle: "انمي", icon: Sparkles, image: "anime", fallback: "https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=1000&auto=format&fit=crop" },
];

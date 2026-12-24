import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch } from '../lib/api';

import { StickerSheetTemplate, DEFAULT_SHEET_TEMPLATES } from '../constants/sheetBuilder';

export interface Settings {
  free_poster_offer_enabled?: boolean;
  eid_offer_enabled?: boolean;
  notebook_offer_enabled?: boolean;
  vcr_game_enabled?: boolean;
  stickerSheetTemplate?: StickerSheetTemplate;
  stickerSheetTemplates?: StickerSheetTemplate[];
  announcement: {
    isVisible: boolean;
    text: string;
    highlightText: string;
    code: string;
  };
  hero: {
    title: string;
    highlightTitle: string;
    subtitle: string;
    description: string;
    imageUrl: string;
    buttonText: string;
    buttonLink: string;
  };
  telegram_config?: {
    token: string;
    chatId: string;
  };
  youtube_channel_handle?: string;
  youtube_channel_id?: string;
  youtube_featured_video_id?: string;
  categoryImages: {
    movies: string;
    tvShows: string;
    anime: string;
  };
  categories_config?: {
    id: string;
    titleAr: string;
    titleEn: string;
    descAr: string;
    descEn: string;
    isVisible: boolean;
    displayOrder: number;
    badgeAr?: string;
    badgeEn?: string;
  }[];
}

const defaultSettings: Settings = {
  free_poster_offer_enabled: false,
  eid_offer_enabled: false,
  categories_config: [
    {
      id: "tshirts",
      titleAr: "تيشيرتات وهوديز",
      titleEn: "T-Shirts & Hoodies",
      descAr: "ملابس قطنية فاخرة بتصاميم سينمائية أصلية وقصّات مريحة وجبارة",
      descEn: "Premium original fit cinematic wear & oversized hoodies",
      isVisible: true,
      displayOrder: 0,
      badgeAr: "ملابس فاخرة",
      badgeEn: "Premium Wear"
    },
    {
      id: "stickers",
      titleAr: "متجر الاستيكرات",
      titleEn: "Stickers Store",
      descAr: "استيكرات لاصقة عالية الجودة، مقاومة للماء لشخصياتك المفضلة",
      descEn: "Collectible premium die-cut individual stickers for your gear",
      isVisible: true,
      displayOrder: 1,
      badgeAr: "مقتنيات",
      badgeEn: "Collectible"
    },
    {
      id: "notebooks",
      titleAr: "النوتبوك",
      titleEn: "Notebooks",
      descAr: "دفاتر ونوت بوكس مميزة بجودة جبارة وتصاميم سينمائية أصلية",
      descEn: "Premium cinematic notebooks and sketchbooks with amazing designs",
      isVisible: true,
      displayOrder: 2,
      badgeAr: "مفكرة متميزة",
      badgeEn: "Premium Notebook"
    },
    {
      id: "create-your-sheet",
      titleAr: "اصنع شيتك بنفسك ✂️",
      titleEn: "Make Your Sheet",
      descAr: "صمم شيت الاستيكرات الخاص بك بنفسك مع التوزيع التلقائي الذكي على الورقة",
      descEn: "Build & customize your custom sticker sheet with smart auto-fill",
      isVisible: true,
      displayOrder: 3,
      badgeAr: "مساحة الابتكار",
      badgeEn: "Creator Space"
    },
    {
      id: "posters",
      titleAr: "البوسترات الفنية",
      titleEn: "The Gallery (Posters)",
      descAr: "بوسترات حائط فنية بجودة جبارة تمنح غرفتك لمسة سينمائية فريدة",
      descEn: "Limited edition cinematic wall posters to elevate your space",
      isVisible: true,
      displayOrder: 4,
      badgeAr: "فن السينما",
      badgeEn: "Cinema Art"
    }
  ],
  vcr_game_enabled: true,
  stickerSheetTemplates: DEFAULT_SHEET_TEMPLATES,
  stickerSheetTemplate: DEFAULT_SHEET_TEMPLATES[0],
  announcement: {
    isVisible: true,
    text: "Free shipping on all orders over",
    highlightText: "$50",
    code: "GAMER20"
  },
  hero: {
    title: "Wear Your",
    highlightTitle: "Favorite",
    subtitle: "Movies",
    description: "Premium apparel and collectibles inspired by the greatest stories ever told on screen.",
    imageUrl: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?q=80&w=2070&auto=format&fit=crop",
    buttonText: "Shop Now",
    buttonLink: "#products-section"
  },
  telegram_config: {
    token: "7719448492:AAGqzuFAFrGJHcqYA7BVYTALgU6le4ua_YQ",
    chatId: ""
  },
  categoryImages: {
    movies: "https://images.unsplash.com/photo-1542204165-65bf26472b9b?q=80&w=1000&auto=format&fit=crop", // Camera/film
    tvShows: "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?q=80&w=1000&auto=format&fit=crop", // Home theater/TV
    anime: "https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=1000&auto=format&fit=crop" // Anime figures
  }
};

interface SettingsContextType {
  settings: Settings;
  updateSettings: (newSettings: Partial<Settings>) => Promise<void>;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [loading, setLoading] = useState(true);

  const fetchSettings = async () => {
    try {
      const data = await apiFetch('/api/settings');
      
      let stickerSheetTemplates: StickerSheetTemplate[] = [];
      if (data.stickerSheetTemplates) {
        if (typeof data.stickerSheetTemplates === 'string') {
          try { stickerSheetTemplates = JSON.parse(data.stickerSheetTemplates); } catch (e) {}
        } else if (Array.isArray(data.stickerSheetTemplates)) {
          stickerSheetTemplates = data.stickerSheetTemplates;
        }
      }

      if (!stickerSheetTemplates || stickerSheetTemplates.length === 0) {
        let single = data.stickerSheetTemplate;
        if (typeof single === 'string') {
          try { single = JSON.parse(single); } catch (e) {}
        }
        if (single) {
          stickerSheetTemplates = [{
            id: single.id || 'template-custom-1',
            name: single.name || 'شيت A5 قياسي',
            widthMm: single.widthMm || 148,
            heightMm: single.heightMm || 210,
            imageUrl: single.imageUrl || "",
            safeArea: single.safeArea || { x: 10, y: 10, width: 128, height: 190 },
            pricePerSheet: single.pricePerSheet || 100,
            isDefault: true
          }];
        } else {
          stickerSheetTemplates = DEFAULT_SHEET_TEMPLATES;
        }
      }

      const activeSingleTemplate = stickerSheetTemplates.find(t => t.isDefault) || stickerSheetTemplates[0];

      setSettings({
        free_poster_offer_enabled: data.free_poster_offer_enabled ?? defaultSettings.free_poster_offer_enabled,
        eid_offer_enabled: data.eid_offer_enabled ?? defaultSettings.eid_offer_enabled,
        notebook_offer_enabled: data.notebook_offer_enabled !== undefined ? Boolean(data.notebook_offer_enabled) : defaultSettings.notebook_offer_enabled,
        vcr_game_enabled: data.vcr_game_enabled ?? defaultSettings.vcr_game_enabled,
        categories_config: data.categories_config || defaultSettings.categories_config,
        stickerSheetTemplates,
        stickerSheetTemplate: activeSingleTemplate,
        announcement: { ...defaultSettings.announcement, ...data.announcement },
        hero: { ...defaultSettings.hero, ...data.hero },
        telegram_config: { ...defaultSettings.telegram_config, ...data.telegram_config },
        youtube_channel_handle: data.youtube_channel_handle || "@clacket01",
        youtube_channel_id: data.youtube_channel_id || "UC-70ruCfZAEdtg9EWSy5Kwg",
        youtube_featured_video_id: data.youtube_featured_video_id || "",
        categoryImages: { ...defaultSettings.categoryImages, ...data.categoryImages }
      });
    } catch (error) {
      console.error("Failed to fetch settings:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const updateSettings = async (newSettings: Partial<Settings>) => {
    try {
      const data = await apiFetch('/api/settings', {
        method: 'PUT',
        body: newSettings
      });
      setSettings(prev => {
        const updated = { ...prev };
        if (newSettings.free_poster_offer_enabled !== undefined) {
          updated.free_poster_offer_enabled = newSettings.free_poster_offer_enabled;
        }
        if (newSettings.eid_offer_enabled !== undefined) {
          updated.eid_offer_enabled = newSettings.eid_offer_enabled;
        }
        if (newSettings.notebook_offer_enabled !== undefined) {
          updated.notebook_offer_enabled = newSettings.notebook_offer_enabled;
        }
        if (newSettings.vcr_game_enabled !== undefined) {
          updated.vcr_game_enabled = newSettings.vcr_game_enabled;
        }
        if (newSettings.categories_config !== undefined) {
          updated.categories_config = newSettings.categories_config;
        }
        if (newSettings.stickerSheetTemplates !== undefined) {
          updated.stickerSheetTemplates = newSettings.stickerSheetTemplates;
          if (newSettings.stickerSheetTemplates.length > 0) {
            updated.stickerSheetTemplate = newSettings.stickerSheetTemplates.find(t => t.isDefault) || newSettings.stickerSheetTemplates[0];
          }
        }
        if (newSettings.stickerSheetTemplate !== undefined) {
          updated.stickerSheetTemplate = newSettings.stickerSheetTemplate;
        }
        if (newSettings.announcement) {
          updated.announcement = { ...prev.announcement, ...newSettings.announcement };
        }
        if (newSettings.hero) {
          updated.hero = { ...prev.hero, ...newSettings.hero };
        }
        if (newSettings.telegram_config) {
          updated.telegram_config = { ...prev.telegram_config, ...newSettings.telegram_config };
        }
        if (newSettings.youtube_channel_handle !== undefined) {
          updated.youtube_channel_handle = newSettings.youtube_channel_handle;
        }
        if (newSettings.youtube_channel_id !== undefined) {
          updated.youtube_channel_id = newSettings.youtube_channel_id;
        }
        if (newSettings.youtube_featured_video_id !== undefined) {
          updated.youtube_featured_video_id = newSettings.youtube_featured_video_id;
        }
        if (newSettings.categoryImages) {
          updated.categoryImages = { ...prev.categoryImages, ...newSettings.categoryImages };
        }
        return updated;
      });
    } catch (error) {
      console.error("Failed to update settings:", error);
      throw error;
    }
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, loading }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}


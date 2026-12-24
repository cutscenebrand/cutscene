import { useState, useCallback } from 'react';

interface BehaviorState {
  genres: Record<string, number>;
  categories: Record<string, number>;
  searches: string[];
  viewedIds: string[];
  viewCounts: Record<string, number>;
  cartProductIds: string[];
  cartCategories: Record<string, number>;
}

const STORAGE_KEY = 'cutscene_user_behavior';

export function useUserBehavior() {
  const [behavior, setBehavior] = useState<BehaviorState>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          genres: parsed.genres || {},
          categories: parsed.categories || {},
          searches: parsed.searches || [],
          viewedIds: parsed.viewedIds || [],
          viewCounts: parsed.viewCounts || {},
          cartProductIds: parsed.cartProductIds || [],
          cartCategories: parsed.cartCategories || {}
        };
      }
    } catch (e) {
      console.error('Failed to parse behavior from storage', e);
    }
    return {
      genres: {},
      categories: {},
      searches: [],
      viewedIds: [],
      viewCounts: {},
      cartProductIds: [],
      cartCategories: {}
    };
  });

  const trackProductView = useCallback((product: any) => {
    if (!product || !product.id) return;
    
    setBehavior(prev => {
      const newState = { ...prev };
      
      // Track ID
      if (!newState.viewedIds.includes(product.id)) {
        newState.viewedIds = [product.id, ...newState.viewedIds].slice(0, 30);
      }
      
      // Track View Counts (frequency of interest)
      newState.viewCounts[product.id] = (newState.viewCounts[product.id] || 0) + 1;

      // Track Categories
      const cat = product.category || (product.isGallery ? 'portraits' : 'stickers');
      if (cat) {
        newState.categories[cat] = (newState.categories[cat] || 0) + 1;
      }

      // Track Genres
      if (Array.isArray(product.genres)) {
        product.genres.forEach((g: string) => {
          newState.genres[g] = (newState.genres[g] || 0) + 1;
        });
      }

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
      } catch (e) {
        // storage fallback
      }
      return newState;
    });
  }, []);

  const trackAddToCart = useCallback((product: any) => {
    if (!product || !product.id) return;

    setBehavior(prev => {
      const newState = { ...prev };
      if (!newState.cartProductIds.includes(product.id)) {
        newState.cartProductIds = [product.id, ...newState.cartProductIds];
      }
      const cat = product.category || (product.isGallery ? 'portraits' : 'stickers');
      if (cat) {
        newState.cartCategories[cat] = (newState.cartCategories[cat] || 0) + 1;
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
      } catch (e) {}
      return newState;
    });
  }, []);

  const trackSearch = useCallback((term: string) => {
    if (!term || !term.trim()) return;
    setBehavior(prev => {
      const newState = { ...prev };
      const cleanTerm = term.trim().toLowerCase();
      newState.searches = [cleanTerm, ...newState.searches.filter(t => t !== cleanTerm)].slice(0, 10);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
      } catch (e) {}
      return newState;
    });
  }, []);

  return { behavior, trackProductView, trackAddToCart, trackSearch };
}


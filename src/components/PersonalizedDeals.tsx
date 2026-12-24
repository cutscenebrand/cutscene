import { useState, useEffect, useMemo, useRef } from 'react';
import { ProductCard, type Product } from './ProductCard';
import { apiFetch } from '../lib/api';
import { useUserBehavior } from '../hooks/useUserBehavior';
import { Sparkles, TrendingUp, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';

/** The first twelve, with no more than two from one film. */
const spread = (list: Product[]) => {
  const seen = new Map<string, number>();
  return list.filter((p) => { const film = p.franchise || p.id, n = seen.get(film) ?? 0; seen.set(film, n + 1); return n < 2; }).slice(0, 12);
};

export function PersonalizedDeals() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const { behavior } = useUserBehavior();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch('/api/products')
      .then((data) => {
        if (Array.isArray(data)) {
          setProducts(data);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
      const hasOverflow = scrollWidth > clientWidth + 10;
      if (!hasOverflow) {
        setCanScrollLeft(false);
        setCanScrollRight(false);
        return;
      }
      const maxScroll = scrollWidth - clientWidth;
      const absLeft = Math.abs(scrollLeft);
      
      // In RTL, scrollLeft can be 0 (at right start) going negative or positive to maxScroll
      setCanScrollLeft(absLeft > 10 || scrollLeft > 10 || (scrollLeft < 0 && Math.abs(scrollLeft) < maxScroll - 10));
      setCanScrollRight(absLeft < maxScroll - 10 || scrollLeft < maxScroll - 10 || (scrollLeft < 0 && Math.abs(scrollLeft) > 10));
    }
  };

  useEffect(() => {
    handleScroll();
    window.addEventListener('resize', handleScroll);
    return () => window.removeEventListener('resize', handleScroll);
  }, [products]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = scrollContainerRef.current.clientWidth * 0.75;
      scrollContainerRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  const hasBehavior = 
    Object.keys(behavior.genres || {}).length > 0 || 
    Object.keys(behavior.categories || {}).length > 0 ||
    (behavior.searches && behavior.searches.length > 0) ||
    (behavior.viewedIds && behavior.viewedIds.length > 0);
  
  const [activeTab, setActiveTab] = useState<'trending' | 'for_you'>(hasBehavior ? 'for_you' : 'trending');

  // Switch to for_you automatically once user starts browsing products
  useEffect(() => {
    if (hasBehavior) {
      setActiveTab('for_you');
    }
  }, [hasBehavior]);

  // Personalized Recommendation Algorithm for the user
  const forYouProducts = useMemo(() => {
    if (!products.length) return [];

    const availableProducts = products.filter(p => !p.isComingSoon);

    const scored = availableProducts.map(p => {
      let score = 0;
      
      // Category Affinity (from views & cart actions)
      const cat = p.category || (p.isGallery ? 'portraits' : 'stickers');
      if (cat && behavior.categories?.[cat]) {
        score += behavior.categories[cat] * 6;
      }
      if (cat && behavior.cartCategories?.[cat]) {
        score += behavior.cartCategories[cat] * 12;
      }

      // Genre Affinity
      if (Array.isArray(p.genres)) {
        p.genres.forEach(g => {
          if (behavior.genres?.[g]) {
            score += behavior.genres[g] * 4;
          }
        });
      }

      // Search term relevance
      if (behavior.searches && behavior.searches.length > 0) {
        behavior.searches.forEach(term => {
          const lowerTitle = p.title.toLowerCase();
          if (lowerTitle.includes(term)) {
            score += 8;
          }
        });
      }

      // Retargeting & View frequency (Product lingering interest)
      const viewCount = behavior.viewCounts?.[p.id] || 0;
      if (viewCount > 0) {
        score += Math.min(viewCount * 7, 25); // User viewed it before, bring it up for quick conversion
      }

      // Popularity baseline boost
      if (p.isBoxOfficeHit) score += 4;
      if (p.rating) score += p.rating * 0.5;

      // Dynamic freshness jitter to keep feeds vibrant
      score += Math.random() * 0.8;

      return { ...p, score };
    });

    // Sort by recommendation score descending
    scored.sort((a, b) => b.score - a.score);
    return spread(scored);
  }, [products, behavior]);

  // Overall Trending / Bestsellers across all visitors
  const trendingProducts = useMemo(() => {
    if (!products.length) return [];
    
    const available = products.filter(p => !p.isComingSoon);
    return spread([...available].sort((a, b) => {
      // Primary: Box Office Hit
      if (a.isBoxOfficeHit && !b.isBoxOfficeHit) return -1;
      if (!a.isBoxOfficeHit && b.isBoxOfficeHit) return 1;
      // Secondary: Rating
      const ratingDiff = (b.rating || 0) - (a.rating || 0);
      if (ratingDiff !== 0) return ratingDiff;
      // Tertiary: Shuffled freshness
      return 0;
    }));
  }, [products]);

  const displayedProducts = activeTab === 'for_you' ? forYouProducts : trendingProducts;

  if (loading) {
    return (
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-brand text-2xl sm:text-3xl font-black tracking-tight text-brand-dark">مختارات ليك</h2>
        </div>
        <div className="flex overflow-x-auto gap-3 sm:gap-4 pb-8 snap-x no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="snap-start w-[170px] sm:w-[220px] md:w-[260px] lg:w-[280px] shrink-0">
              <div className="animate-pulse bg-gray-200 h-[300px] sm:h-[380px] rounded-2xl"></div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (displayedProducts.length === 0) {
    return null;
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3">
        {/* Main Header with Arabic/English blend */}
        <div className="flex items-center justify-between" dir="rtl">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-brand text-2xl sm:text-3xl font-black tracking-tight text-brand-dark">
                مختارات ليك
              </h2>
            </div>
            <p className="mt-1 text-sm font-medium text-brand-dark/70">
              {hasBehavior 
                ? "على حسب اللي بتتفرج عليه" 
                : "من كل فيلم حاجة"}
            </p>
          </div>
        </div>
        
        {/* Navigation Tabs */}
        <div className="flex items-center gap-4 sm:gap-6 border-b border-gray-100 pb-1" dir="rtl">
          <button 
            onClick={() => setActiveTab('trending')}
            className={cn(
              "pb-3 min-h-11 text-base font-black transition flex items-center gap-1.5 relative",
              activeTab === 'trending' ? "text-brand-primary font-bold" : "text-brand-dark/60 hover:text-brand-dark"
            )}
          >
            <TrendingUp className="h-4 w-4" />
            <span>من كل فيلم</span>
            {activeTab === 'trending' && (
              <motion.div layoutId="goodDealsTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-primary" />
            )}
          </button>
          
          <button 
            onClick={() => setActiveTab('for_you')}
            className={cn(
              "pb-3 min-h-11 text-base font-black transition relative flex items-center gap-1.5",
              activeTab === 'for_you' ? "text-brand-primary font-bold" : "text-brand-dark/60 hover:text-brand-dark"
            )}
          >
            <Sparkles className={cn("h-4 w-4", activeTab === 'for_you' ? "text-brand-primary" : "text-gray-400")} />
            <span>على ذوقك</span>
            {activeTab === 'for_you' && (
              <motion.div layoutId="goodDealsTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-primary" />
            )}
          </button>
        </div>
      </div>
      
      {/* Product Slider */}
      <div data-live-clip className="store-wall relative">
        {canScrollLeft && (
          <button 
            onClick={() => scroll('left')}
            className="absolute left-3 top-[34%] z-30 grid h-12 w-12 place-items-center rounded-full bg-brand-dark text-white transition-colors duration-200 hover:bg-brand-primary"
            title="السابق"
            aria-label="السابق"
          >
            <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6 text-white stroke-[3]" />
          </button>
        )}
        
        <div 
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex snap-x overflow-x-auto scroll-smooth no-scrollbar"
        >
          {displayedProducts.map((product) => (
            <div key={product.id} className="w-[46vw] shrink-0 snap-start sm:w-[230px] md:w-[290px]">
              <ProductCard product={product} />
            </div>
          ))}
        </div>

        {canScrollRight && (
          <button 
            onClick={() => scroll('right')}
            className="absolute right-3 top-[34%] z-30 grid h-12 w-12 place-items-center rounded-full bg-brand-dark text-white transition-colors duration-200 hover:bg-brand-primary"
            title="التالي"
            aria-label="التالي"
          >
            <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 text-white stroke-[3]" />
          </button>
        )}
      </div>
    </section>
  );
}


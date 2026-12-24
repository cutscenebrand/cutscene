/**
 * Notebook Special 1-Week Promotion Configuration & Helper Utilities
 * 
 * Offer Details:
 * - Minimum Quantity: 2 Notebooks (أقل عدد لتفعيل العرض هو 2 نوت بوك)
 * - 25 Sheets Notebook: Was 50 EGP -> Now 35 EGP (Save 15 EGP each)
 * - 50 Sheets Notebook: Was 70 EGP -> Now 45 EGP (Save 25 EGP each)
 * - Duration: 1 Week Countdown
 */

export const MIN_NOTEBOOK_OFFER_QTY = 2;

// Target expiration date: 7 days from launch (August 30, 2026 23:59:59)
const DEFAULT_EXPIRY_DATE = "2026-08-30T23:59:59.000Z";

export const getNotebookOfferExpiryTimestamp = (): number => {
  try {
    const fixedTarget = new Date(DEFAULT_EXPIRY_DATE).getTime();
    const now = Date.now();
    
    // If the fixed target is in the future, use it
    if (fixedTarget > now) {
      return fixedTarget;
    }

    // Fallback dynamic 7-day window stored in localStorage if beyond fixed target
    const stored = localStorage.getItem("cutscene_notebook_offer_expiry");
    if (stored) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed) && parsed > now) {
        return parsed;
      }
    }

    const newTarget = now + 7 * 24 * 60 * 60 * 1000;
    localStorage.setItem("cutscene_notebook_offer_expiry", newTarget.toString());
    return newTarget;
  } catch (e) {
    return Date.now() + 7 * 24 * 60 * 60 * 1000;
  }
};

export interface NotebookOfferState {
  isActive: boolean;
  isExpired: boolean;
  minQuantity: number;
  timeLeft: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  };
  prices: {
    sheets25: {
      promo: number;
      original: number;
      savings: number;
    };
    sheets50: {
      promo: number;
      original: number;
      savings: number;
    };
  };
}

export const getNotebookOfferStatus = (isEnabled: boolean = true): NotebookOfferState => {
  if (isEnabled === false) {
    return {
      isActive: false,
      isExpired: true,
      minQuantity: MIN_NOTEBOOK_OFFER_QTY,
      timeLeft: { days: 0, hours: 0, minutes: 0, seconds: 0 },
      prices: {
        sheets25: {
          promo: 35,
          original: 50,
          savings: 15,
        },
        sheets50: {
          promo: 45,
          original: 70,
          savings: 25,
        },
      },
    };
  }

  const target = getNotebookOfferExpiryTimestamp();
  const now = Date.now();
  const diff = target - now;
  const isExpired = diff <= 0;
  const isActive = !isExpired;

  const days = isExpired ? 0 : Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = isExpired ? 0 : Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = isExpired ? 0 : Math.floor((diff / 1000 / 60) % 60);
  const seconds = isExpired ? 0 : Math.floor((diff / 1000) % 60);

  return {
    isActive,
    isExpired,
    minQuantity: MIN_NOTEBOOK_OFFER_QTY,
    timeLeft: { days, hours, minutes, seconds },
    prices: {
      sheets25: {
        promo: 35,
        original: 50,
        savings: 15,
      },
      sheets50: {
        promo: 45,
        original: 70,
        savings: 25,
      },
    },
  };
};

/**
 * Promotional discounted price (per unit when offer condition is met)
 */
export const getPromotionalNotebookPrice = (sheets: string = "25 ورقة"): number => {
  const is50 = String(sheets).includes("50");
  return is50 ? 45 : 35;
};

/**
 * Standard original price
 */
export const getOriginalNotebookPrice = (sheets: string = "25 ورقة"): number => {
  const is50 = String(sheets).includes("50");
  return is50 ? 70 : 50;
};

/**
 * Returns effective notebook price. If total quantity in order/cart >= 2, returns promotional price.
 */
export const getEffectiveNotebookPrice = (sheets: string = "25 ورقة", totalNotebookCount: number = 2, isEnabled: boolean = true): number => {
  const { isActive } = getNotebookOfferStatus(isEnabled);
  const is50 = String(sheets).includes("50");
  if (isActive && totalNotebookCount >= MIN_NOTEBOOK_OFFER_QTY) {
    return is50 ? 45 : 35;
  }
  return is50 ? 70 : 50;
};

/**
 * Returns savings amount in EGP per notebook
 */
export const getNotebookSavings = (sheets: string = "25 ورقة", isEnabled: boolean = true): number => {
  const { isActive } = getNotebookOfferStatus(isEnabled);
  if (!isActive) return 0;
  const is50 = String(sheets).includes("50");
  return is50 ? 25 : 15;
};

/**
 * Check if a product or cart item is a notebook
 */
export const isNotebookProduct = (product: any): boolean => {
  if (!product) return false;
  const category = String(product.category || product.collection_category || product.collection?.category || "").toLowerCase();
  if (category.includes("notebook") || category.includes("نوت بوك") || category.includes("دفتر")) return true;
  
  const size = String(product.size || "").toLowerCase();
  if (size.includes("ورقة") || size.includes("sheet")) return true;

  const genresArr = Array.isArray(product.genres) ? product.genres : (product.genres ? [product.genres] : []);
  const hasNotebookGenre = genresArr.some((g: any) => {
    const str = String(g || "").toLowerCase();
    return str.includes("notebook") || str.includes("نوت بوك") || str.includes("دفتر");
  });
  if (hasNotebookGenre) return true;

  const title = String(product.title || "").toLowerCase();
  return title.includes("notebook") || title.includes("نوت بوك") || title.includes("دفتر");
};

/**
 * Count total number of notebook items in cart
 */
export const countNotebooksInCart = (items: Array<{ title?: string; size?: string; productId?: string; category?: string; quantity: number }>): number => {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => {
    if (isNotebookProduct(item)) {
      return sum + (item.quantity || 1);
    }
    return sum;
  }, 0);
};

/**
 * Calculate total discount saved across notebooks in cart if offer condition (>= 2) is met
 */
export const getNotebookCartDiscount = (items: Array<{ title?: string; size?: string; price: number; quantity: number }>): number => {
  const { isActive } = getNotebookOfferStatus();
  if (!isActive) return 0;

  const notebookCount = countNotebooksInCart(items as any);
  if (notebookCount < MIN_NOTEBOOK_OFFER_QTY) return 0;

  let totalDiscount = 0;
  for (const item of items) {
    if (isNotebookProduct(item)) {
      const origPrice = getOriginalNotebookPrice(item.size || "25 ورقة");
      const promoPrice = getPromotionalNotebookPrice(item.size || "25 ورقة");
      const unitSaving = Math.max(0, origPrice - promoPrice);
      
      // If the item price stored in cart is the original price, subtract the saving
      // If item price is already promo, difference is already in totalPrice.
      // To be safe and clean, we handle this consistently.
      totalDiscount += unitSaving * (item.quantity || 1);
    }
  }

  return totalDiscount;
};

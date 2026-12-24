import { createContext, useContext, useState, useEffect, ReactNode, useMemo } from "react";
import { trackEvent } from "../lib/analytics";
import { useSettings } from "./SettingsContext";
import { 
  getNotebookOfferStatus, 
  countNotebooksInCart, 
  isNotebookProduct, 
  getPromotionalNotebookPrice, 
  getOriginalNotebookPrice,
  MIN_NOTEBOOK_OFFER_QTY 
} from "../utils/notebookOffer";

export interface CartItem {
  productId: string;
  title: string;
  price: number;
  size: string;
  color?: string;
  quantity: number;
  image: string;
  customText?: string;
}

export interface Coupon {
  code: string;
  discountType: 'percentage' | 'fixed' | 'free_shipping' | 'b2g1';
  discountValue: number;
}

export interface NotebookOfferCartInfo {
  isActive: boolean;
  notebookCount: number;
  minRequired: number;
  isApplied: boolean;
  neededCount: number;
  totalSavings: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (productId: string, size: string, color?: string, customText?: string) => void;
  updateQuantity: (productId: string, size: string, color: string | undefined, quantity: number, customText?: string) => void;
  clearCart: () => void;
  /** Takes the server's prices, one per cart line. */
  syncPrices: (prices: (number | null)[]) => void;
  applyCoupon: (coupon: Coupon | null) => void;
  appliedCoupon: Coupon | null;
  selectedFreePoster: any | null;
  setSelectedFreePoster: (poster: any | null) => void;
  totalItems: number;
  totalPrice: number;
  discountAmount: number;
  isFreeShipping: boolean;
  finalPrice: number;
  isTrilogyBundleApplied: boolean;
  notebookOfferInfo: NotebookOfferCartInfo;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const isNotebookOfferActive = settings?.notebook_offer_enabled !== false;

  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem("cutscene_cart");
      return saved && saved !== "undefined" ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse cart from localStorage:", e);
      return [];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(() => {
    try {
      const saved = localStorage.getItem("cutscene_coupon");
      return saved && saved !== "undefined" ? JSON.parse(saved) : null;
    } catch (e) {
      console.error("Failed to parse coupon from localStorage:", e);
      return null;
    }
  });

  const [selectedFreePoster, setSelectedFreePoster] = useState<any | null>(() => {
    try {
      const saved = localStorage.getItem("cutscene_free_poster");
      return saved && saved !== "undefined" ? JSON.parse(saved) : null;
    } catch (e) {
      console.error("Failed to parse free poster from localStorage:", e);
      return null;
    }
  });

  // Dynamic price adjustment for Notebooks based on the 1-week offer & >= 2 items rule
  useEffect(() => {
    const offer = getNotebookOfferStatus(isNotebookOfferActive);
    if (items.length > 0) {
      const notebookCount = countNotebooksInCart(items);
      const shouldApplyPromo = offer.isActive && notebookCount >= MIN_NOTEBOOK_OFFER_QTY;
      
      let hasPriceChanged = false;
      const normalizedItems = items.map((item) => {
        if (isNotebookProduct(item)) {
          const targetPrice = shouldApplyPromo
            ? getPromotionalNotebookPrice(item.size)
            : getOriginalNotebookPrice(item.size);

          if (item.price !== targetPrice) {
            hasPriceChanged = true;
            return { ...item, price: targetPrice };
          }
        }
        return item;
      });

      if (hasPriceChanged) {
        setItems(normalizedItems);
      }
    }
  }, [items, isNotebookOfferActive]);

  useEffect(() => {
    localStorage.setItem("cutscene_cart", JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    localStorage.setItem("cutscene_coupon", JSON.stringify(appliedCoupon));
  }, [appliedCoupon]);

  const addToCart = (newItem: CartItem) => {
    trackEvent('add_to_cart', newItem.productId, undefined, {
      item: {
        id: newItem.productId,
        title: newItem.title,
        price: newItem.price,
        quantity: newItem.quantity,
        category: 'Apparel'
      }
    });

    setItems((prev) => {
      const existing = prev.find((i) => 
        i.productId === newItem.productId && 
        i.size === newItem.size && 
        i.color === newItem.color &&
        i.customText === newItem.customText
      );
      if (existing) {
        return prev.map((i) =>
          i.productId === newItem.productId && 
          i.size === newItem.size && 
          i.color === newItem.color &&
          i.customText === newItem.customText
            ? { ...i, quantity: i.quantity + newItem.quantity }
            : i
        );
      }
      return [...prev, newItem];
    });
  };

  const removeFromCart = (productId: string, size: string, color?: string, customText?: string) => {
    setItems((prev) => prev.filter((i) => !(i.productId === productId && i.size === size && i.color === color && i.customText === customText)));
  };

  const updateQuantity = (productId: string, size: string, color: string | undefined, quantity: number, customText?: string) => {
    if (quantity < 1) return;
    setItems((prev) =>
      prev.map((i) => (i.productId === productId && i.size === size && i.color === color && i.customText === customText ? { ...i, quantity } : i))
    );
  };

  const syncPrices = (prices: (number | null)[]) => {
    setItems((prev) => prev.map((item, index) => (typeof prices[index] === "number" ? { ...item, price: prices[index] as number } : item)));
  };

  const clearCart = () => {
    setItems([]);
    setAppliedCoupon(null);
    setSelectedFreePoster(null);
  };

  useEffect(() => {
    if (selectedFreePoster) {
      localStorage.setItem("cutscene_free_poster", JSON.stringify(selectedFreePoster));
    } else {
      localStorage.removeItem("cutscene_free_poster");
    }
  }, [selectedFreePoster]);

  const applyCoupon = (coupon: Coupon | null) => {
    setAppliedCoupon(coupon);
  };

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  
  // Calculate discount based on coupon type
  let discountAmount = 0;
  let isFreeShipping = false;

  if (appliedCoupon) {
    switch (appliedCoupon.discountType) {
      case 'percentage':
        discountAmount = (totalPrice * appliedCoupon.discountValue) / 100;
        break;
      case 'fixed':
        discountAmount = appliedCoupon.discountValue;
        break;
      case 'free_shipping':
        isFreeShipping = true;
        break;
      case 'b2g1':
        // Buy 2 Get 1 Free logic:
        const flatItems = items.flatMap(item => Array(item.quantity).fill(item.price));
        flatItems.sort((a, b) => a - b);
        const freeItemsCount = Math.floor(flatItems.length / 3);
        discountAmount = flatItems.slice(0, freeItemsCount).reduce((sum, price) => sum + price, 0);
        break;
    }
  }

  const finalPrice = Math.max(0, totalPrice - discountAmount);

  // Compute notebook offer statistics
  const notebookOfferInfo = useMemo<NotebookOfferCartInfo>(() => {
    const offer = getNotebookOfferStatus(isNotebookOfferActive);
    const count = countNotebooksInCart(items);
    const isApplied = offer.isActive && count >= MIN_NOTEBOOK_OFFER_QTY;
    const neededCount = Math.max(0, MIN_NOTEBOOK_OFFER_QTY - count);

    let totalSavings = 0;
    if (isApplied) {
      for (const item of items) {
        if (isNotebookProduct(item)) {
          const orig = getOriginalNotebookPrice(item.size);
          const promo = getPromotionalNotebookPrice(item.size);
          totalSavings += (orig - promo) * (item.quantity || 1);
        }
      }
    }

    return {
      isActive: offer.isActive,
      notebookCount: count,
      minRequired: MIN_NOTEBOOK_OFFER_QTY,
      isApplied,
      neededCount,
      totalSavings,
    };
  }, [items, isNotebookOfferActive]);

  return (
    <CartContext.Provider value={{ 
      items, 
      addToCart, 
      removeFromCart, 
      updateQuantity, 
      clearCart, 
      syncPrices,
      applyCoupon,
      appliedCoupon,
      selectedFreePoster,
      setSelectedFreePoster,
      totalItems, 
      totalPrice,
      discountAmount,
      isFreeShipping,
      finalPrice,
      isTrilogyBundleApplied: false,
      notebookOfferInfo,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}

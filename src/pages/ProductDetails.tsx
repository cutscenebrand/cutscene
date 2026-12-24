
import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { ShoppingCart, ArrowLeft, Loader2, Share2, Heart, Trash2, Grid, X, Plus, Minus, Instagram, Ruler, Scissors } from "lucide-react";
import toast from "react-hot-toast";
import { useCart } from "../context/CartContext";
import { ProductRecommendations } from "../components/ProductRecommendations";
import { SizeGuide } from "../components/SizeGuide";
import { apiFetch } from "../lib/api";
import { cn, getImageUrl } from "../lib/utils";
import { useBleed } from "../film/bleed";
import { ProductStage } from "../film/ProductStage";
import { Cut } from "../live/Cut";
import { playerFor } from "../lib/music";
import { MusicLink } from "../components/MusicLink";
import { kindOf, worldOf } from "../worlds/worlds";
import { keepSize, mySize, sortSizes } from "../lib/choices";
import { announce } from "../lib/toCart";
import { CuttingTable } from "../components/CuttingTable";
import { useAuth } from "../context/AuthContext";
import { trackEvent } from "../lib/analytics";
import { useMusic } from "../context/MusicContext";
import { useUserBehavior } from "../hooks/useUserBehavior";
import { CinematicLoader } from "../components/CinematicLoader";
import { useSettings } from "../context/SettingsContext";
import { EidCountdown } from "../components/EidCountdown";
import { NotebookCountdownTimer } from "../components/NotebookCountdownTimer";
import { useNotebookOffer } from "../hooks/useNotebookOffer";
import { getEffectiveNotebookPrice, getOriginalNotebookPrice, getNotebookSavings, getNotebookOfferStatus } from "../utils/notebookOffer";

export function ProductDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addToCart, totalItems } = useCart();
  const { user, token } = useAuth();
  const { setTrack, currentTrackUrl } = useMusic();
  const { trackProductView } = useUserBehavior();
  const { settings } = useSettings();
  
  const [product, setProduct] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSize, setSelectedSize] = useState<string>("M");
  const [posterSize, setPosterSize] = useState<string>("20*30");
  const [notebookSheets, setNotebookSheets] = useState<string>("25 ورقة");
  const [selectedColor, setSelectedColor] = useState<any | null>(null);
  const [activeImage, setActiveImage] = useState<string>("");
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [customText, setCustomText] = useState("");
  const [emailForWaitlist, setEmailForWaitlist] = useState("");
  const [isJoiningWaitlist, setIsJoiningWaitlist] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  
  const sizeGuideRef = useRef<{ open: () => void }>(null);
  const mainImageRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLElement>(null);
  const addRef = useRef<HTMLDivElement>(null);
  const bleed = useBleed(pageRef, !loading && Boolean(product));
  /** The buy button has left the screen, so a small one follows on phones. */
  const [addAway, setAddAway] = useState(false);

  useEffect(() => {
    const checkWatchlist = async () => {
      if (!user || !token || !id) return;
      try {
        const data = await apiFetch("/api/auth/watchlist");
        setIsInWatchlist(data.some((p: any) => p.id === id));
      } catch (error) {
        console.error("Error checking watchlist", error);
      }
    };
    checkWatchlist();
  }, [id, user, token]);

  const handleAction = async (actionId: string) => {
    switch (actionId) {
      case "SizeGuide":
        sizeGuideRef.current?.open();
        break;

      case "MakeSheet":
        navigate("/create-your-sheet");
        break;
      
      case "Remove":
        if (!user) {
          toast.error("ادخل حسابك الأول عشان تحفظ المنتج");
          navigate("/login");
          return;
        }
        try {
          const data = await apiFetch("/api/auth/watchlist/toggle", {
            method: "POST",
            body: { productId: id }
          });
          setIsInWatchlist(data.added);
          if (data.added) {
            trackEvent('add_to_watchlist', id as string, user?.id);
          }
          toast.success(data.added ? "اتحفظ في قايمتك" : "اتشال من قايمتك");
        } catch (error) {
          toast.error("ما قدرناش نحفظه. جرّب تاني");
        }
        break;

      case "Catalog":
        navigate("/box-office");
        break;

      case "Share":
        if (navigator.share) {
          try {
            await navigator.share({
              title: product.title,
              text: `شوف ده من Cutscene: ${product.title}`,
              url: window.location.href,
            });
          } catch (err) {
            console.log("Share failed", err);
          }
        } else {
          navigator.clipboard.writeText(window.location.href);
          toast.success("اللينك اتنسخ");
        }
        break;
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!lightboxZoom) return;
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;
    setMousePos({ x, y });
  };

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const data = await apiFetch(`/api/products/${id}`);
        setProduct(data);
        setActiveImage(data.images?.main || data.image);
        if (data.hasColorVariants && data.colors && data.colors.length > 0) {
          setSelectedColor(data.colors[0]);
          setActiveImage(data.colors[0].image);
        }
        if (data.availableSizes && data.availableSizes.length > 0) {
          const sizes = sortSizes(data.availableSizes), mine = mySize();
          setSelectedSize(mine && sizes.includes(mine) ? mine : sizes[0]);
        }
        // Stop global player when entering product page
        setTrack(null);
        // Track user behavior
        trackProductView(data);
        trackEvent('product_view', data.id, user?.id, {
          item: {
            id: data.id,
            title: data.title,
            price: data.price,
            category: data.category || 'Apparel'
          }
        });
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchProduct();
    }
  }, [id, user?.id]);

  const handleAddToCart = (e?: React.MouseEvent) => {
    if (product) {
      if (product.isComingSoon) {
        toast.error("المنتج ده لسه ما نزلش");
        return;
      }

      const activePrice = product.isGallery 
        ? (posterSize === "20*30" ? 150 : 250)
        : isNotebook
        ? getEffectiveNotebookPrice(notebookSheets)
        : product.price;

      const finalImage = selectedColor?.image || product.images?.main || product.image;

      const item = {
        productId: product.id,
        title: product.title,
        price: activePrice,
        size: product.isGallery ? posterSize : isNotebook ? notebookSheets : selectedSize,
        color: selectedColor?.name,
        quantity: quantity,
        image: finalImage,
        customText: customText.trim() || undefined,
      };
      addToCart(item);
      const kind = kindOf(product), at = mainImageRef.current?.getBoundingClientRect();
      if (kind === "garment" && product.availableSizes?.length) keepSize(selectedSize);
      // The big picture may have scrolled away on a phone; then it starts from the button.
      announce({ item, kind, picture: finalImage, from: at && at.bottom > 60 ? at : e?.currentTarget.getBoundingClientRect() });
      trackEvent('add_to_cart', product.id, user?.id, {
        item: {
          id: product.id,
          title: product.title,
          price: activePrice,
          category: product.category || 'Apparel',
          quantity: quantity
        }
      });
    }
  };

  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailForWaitlist) return;
    setIsJoiningWaitlist(true);
    try {
      const data = await apiFetch(`/api/products/${id}/waitlist`, {
        method: "POST",
        body: { email: emailForWaitlist }
      });
      toast.success(data.message);
      setEmailForWaitlist("");
    } catch (err: any) {
      toast.error(err.message || "Failed to join waitlist");
    } finally {
      setIsJoiningWaitlist(false);
    }
  };

  useEffect(() => {
    if (!addRef.current) return;
    const watch = new IntersectionObserver(([entry]) => setAddAway(!entry.isIntersecting), { rootMargin: "100000px 0px -84px 0px" });
    watch.observe(addRef.current);
    return () => watch.disconnect();
  }, [loading, product]);

  if (loading) {
    return (
      <div className="flex min-h-[80vh] items-center justify-center">
        <CinematicLoader size="lg" label="Preparing Premiere" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="flex min-h-[80vh] flex-col items-center justify-center gap-4">
        <p className="text-xl text-brand-dark/50">{error || "Product not found"}</p>
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-brand-primary hover:text-brand-dark"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </button>
      </div>
    );
  }

  const allImages = [
    product.images?.main || product.image,
    product.images?.trailer,
    ...(Array.isArray(product.images?.additional) ? product.images.additional : []),
    ...(Array.isArray(product.colors) ? product.colors.flatMap((c: any) => [c.image, c.secondaryImage]) : [])
  ].filter(Boolean);


  const isNoSizeProduct = (prod: any) => {
    if (!prod) return false;
    if (prod.isGallery) return true;
    const genresArr = Array.isArray(prod.genres) ? prod.genres : [prod.genres];
    const noSizeList = ["stickers", "mugs", "water bottles", "wristbands", "posters", "notebooks", "notebook", "استيكرات", "مجات", "بوسترات", "نوت بوك"];
    return genresArr.some((g: any) => {
      const str = String(g || '').toLowerCase();
      return noSizeList.some(n => str.includes(n));
    });
  };

  const isStickerProduct = (prod: any) => {
    if (!prod) return false;
    const genresArr = Array.isArray(prod.genres) ? prod.genres : [prod.genres];
    return genresArr.some((g: any) => {
      const str = String(g || '').toLowerCase();
      return str.includes("sticker") || str.includes("استيكر");
    });
  };

  const actions = [
    ...(isStickerProduct(product)
      ? [{ id: "MakeSheet", icon: Scissors, label: "اعمل الشيت بتاعك" }]
      : !isNoSizeProduct(product) && !product.availableSizes?.some((s: string) => /\d\s*\*/.test(s))
        ? [{ id: "SizeGuide", icon: Ruler, label: "دليل المقاسات" }]
        : []
    ),
    { id: "Remove", icon: isInWatchlist ? Trash2 : Heart, label: isInWatchlist ? "شيلها من المحفوظات" : "احفظها" },
    { id: "Catalog", icon: Grid, label: "كل الأفلام" },
    { id: "Share", icon: Share2, label: "ابعتها لحد" },
  ];

  const genresArr = Array.isArray(product?.genres) ? product.genres : [product?.genres || ""];
  const isNotebook = product?.category === "notebooks" || product?.category === "notebook" || genresArr.some((g: any) => {
    const str = String(g || '').toLowerCase();
    return str.includes("notebook") || str.includes("نوت بوك");
  }) || String(product?.title || '').toLowerCase().includes("notebook") || String(product?.title || '').toLowerCase().includes("نوت بوك");

  // Some posters are filed as garments; their sizes are in centimetres.
  const paper = product.isGallery || (product.availableSizes?.length > 0 && product.availableSizes.every((s: string) => /^\d+\s*[*x×]\s*\d+$/i.test(s)));
  const paperSize = product.isGallery ? posterSize : selectedSize;
  const world = worldOf(product);
  const kind = kindOf(product);
  // The product's own picture hangs as a solid thing. Other photos of it stay photos.
  const solid = [product.images?.main || product.image, ...(product.colors ?? []).map((c: any) => c.image)].includes(activeImage);
  const hangs = solid ? activeImage : selectedColor?.image || product.images?.main || product.image;
  const pictures = [...new Set<string>(allImages)];
  const price = product.isGallery ? (posterSize === "20*30" ? 150 : 250) : isNotebook ? getEffectiveNotebookPrice(notebookSheets) : Number(product.price);
  const savings = isNotebook ? getNotebookSavings(notebookSheets) : 0;
  const notebookOffer = getNotebookOfferStatus(settings?.notebook_offer_enabled !== false).isActive;
  const addLabel = settings?.eid_offer_enabled ? "احجزها دلوقتي" : "أضف للسلة";
  const choice = (on: boolean) => cn("choice", on ? "bg-brand-primary text-white" : "bg-brand-card text-brand-dark hover:bg-brand-light");

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {createPortal(<AnimatePresence>
        {isZoomed && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-brand-dark p-4 sm:p-8"
            onClick={() => { setIsZoomed(false); setLightboxZoom(false); }}
          >
            <button
              onClick={(e) => { e.stopPropagation(); setIsZoomed(false); setLightboxZoom(false); }}
              className="stage-button absolute right-4 top-4 z-[110] sm:right-6 sm:top-6"
              aria-label="اقفل الصورة"
            >
              <X className="h-6 w-6" />
            </button>
            <p dir="rtl" className="pointer-events-none absolute bottom-6 left-1/2 z-[105] -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-5 py-2.5 text-sm font-bold text-brand-dark">
              {lightboxZoom ? "دوس تاني ترجع لحجمها" : "دوس على الصورة تكبر"}
            </p>
            <div
              className="relative flex h-full w-full cursor-default items-center justify-center"
              onClick={() => { setIsZoomed(false); setLightboxZoom(false); }}
              onMouseMove={handleMouseMove}
            >
              <motion.img
                key={activeImage}
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{
                  scale: lightboxZoom ? (window.innerWidth < 768 ? 1.5 : 2.5) : 1,
                  opacity: 1,
                  transformOrigin: lightboxZoom ? `${mousePos.x}% ${mousePos.y}%` : "center center",
                }}
                exit={{ scale: 0.94, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                src={getImageUrl(activeImage, "w1000")}
                alt={product.title}
                className={cn("max-h-[75vh] max-w-[85vw] rounded-xl bg-brand-card object-contain sm:max-h-[90vh] sm:max-w-[90vw]", lightboxZoom ? "cursor-zoom-out" : "cursor-zoom-in")}
                onClick={(e) => { e.stopPropagation(); setLightboxZoom(!lightboxZoom); }}
                referrerPolicy="no-referrer"
                onError={(e) => { e.currentTarget.src = "/placeholder-product.svg"; }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}

      <section ref={pageRef} className="relative bg-brand-light" style={bleed}>
        <div className="relative h-[68svh] min-h-[27rem] lg:sticky lg:top-0 lg:h-[100svh] lg:min-h-[36rem]">
          <ProductStage kind={paper ? "poster" : kind} picture={hangs} photo={solid ? undefined : activeImage} title={product.title}
            size={paper ? (Math.max(...paperSize.split(/\D+/).map(Number)) <= 30 ? 0.86 : 1.2) : 1} onZoom={() => setIsZoomed(true)}>
            <div ref={mainImageRef} className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-60 -translate-x-1/2 -translate-y-1/2 lg:left-[30%]" />
            <div dir="rtl" className="absolute left-4 top-24 z-10 flex items-center gap-2 md:left-8 md:top-32">
              {world && <Link to={`/world/${world.id}`} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 whitespace-nowrap text-sm font-bold text-brand-dark transition-colors duration-200 hover:bg-brand-primary hover:text-white"><span className="max-[380px]:hidden">ادخل </span>عالم <bdi>{world.name}</bdi></Link>}
              <button onClick={() => navigate(-1)} aria-label="ارجع" className="stage-button"><ArrowLeft className="h-5 w-5" /></button>
            </div>
          </ProductStage>
        </div>

        <div className="pointer-events-none relative z-20 -mt-7 lg:-mt-[100svh] lg:flex lg:min-h-[100svh] lg:items-center lg:justify-end lg:px-10 lg:py-28">
          <div dir="rtl" className="pointer-events-auto rounded-t-[2rem] bg-white px-5 pb-8 pt-7 text-brand-dark lg:w-[min(42vw-2.5rem,30rem)] lg:rounded-[2rem] lg:p-8">
            <h1 dir="auto" className="text-right font-brand text-3xl font-black leading-tight lg:text-4xl">{product.title}</h1>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-3xl font-black tabular-nums text-brand-primary">{price.toLocaleString("en-US")} <span className="text-lg">ج.م</span></p>
              {savings > 0 && <s className="text-lg font-medium tabular-nums text-brand-dark/60">{getOriginalNotebookPrice(notebookSheets)}</s>}
              {savings > 0 && <p className="text-sm font-bold text-brand-dark/75">سعر العرض عند طلب 2 أو أكتر</p>}
            </div>

            {pictures.length > 1 && (
              <div className="mt-6 flex flex-wrap gap-2.5" role="group" aria-label="صور المنتج">
                {pictures.map((img, i) => (
                  <button key={img} onClick={() => { setActiveImage(img); const color = product.colors?.find((c: any) => c.image === img); if (color) setSelectedColor(color); }} aria-label={`صورة ${i + 1}`} aria-pressed={activeImage === img}
                    className={cn("h-16 w-16 rounded-2xl bg-brand-card p-1.5 outline-2 outline-offset-2 transition-colors duration-200", activeImage === img ? "outline-brand-primary" : "outline-transparent hover:bg-brand-light focus-visible:outline-brand-dark")}>
                    {i ? <img src={getImageUrl(img, "w200")} alt="" className="h-full w-full object-contain" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.src = "/placeholder-product.svg"; }} /> : <Cut kind={paper ? "poster" : kind} picture={img} className="bg-transparent p-0" />}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-7 flex flex-col gap-6">
              {isNotebook ? (
                <div className="space-y-4">
                  <NotebookCountdownTimer variant="compact" />
                  <div>
                    <h3 className="mb-3 text-sm font-bold text-brand-dark/75">عدد الورق</h3>
                    <div className="flex flex-wrap gap-2.5">
                      {[{ sheets: "25 ورقة", original: 50, promo: 35 }, { sheets: "50 ورقة", original: 70, promo: 45 }].map((opt) => {
                        const on = notebookSheets === opt.sheets;
                        return (
                          <button key={opt.sheets} onClick={() => setNotebookSheets(opt.sheets)} aria-pressed={on} className={cn(choice(on), "h-14 gap-2.5")}>
                            {opt.sheets}
                            <span className="flex items-baseline gap-1.5 tabular-nums"><span>{notebookOffer ? opt.promo : opt.original} ج.م</span>{notebookOffer && <s className="font-medium opacity-70">{opt.original}</s>}</span>
                          </button>
                        );
                      })}
                    </div>
                    {notebookOffer && <p className="mt-3 text-sm font-medium leading-relaxed text-brand-dark/75">اطلب 2 نوت بوك أو أكتر، من نفس التصميم أو تصميمات مختلفة، وسعر العرض هيتحسب لوحده في السلة.</p>}
                  </div>
                </div>
              ) : product.isGallery ? (
                <div>
                  <h3 className="mb-3 text-sm font-bold text-brand-dark/75">مقاس البوستر</h3>
                  <div className="flex flex-wrap gap-2.5">
                    {["20*30", "40*60"].map((size) => (
                      <button key={size} onClick={() => setPosterSize(size)} aria-pressed={posterSize === size} className={choice(posterSize === size)}><bdi dir="ltr" className="tabular-nums">{size.replace("*", " × ")}</bdi>&nbsp;سم</button>
                    ))}
                  </div>
                </div>
              ) : product.availableSizes && product.availableSizes.length > 0 && !isNoSizeProduct(product) ? (
                <div>
                  <h3 className="mb-3 text-sm font-bold text-brand-dark/75">المقاس</h3>
                  <SizeGuide ref={sizeGuideRef} />
                  <div className="flex flex-wrap gap-2.5">
                    {sortSizes(product.availableSizes).map((size) => (
                      <button key={size} onClick={() => setSelectedSize(size)} aria-pressed={selectedSize === size} className={choice(selectedSize === size)}><bdi dir="ltr">{size.replace("*", " × ")}</bdi></button>
                    ))}
                  </div>
                </div>
              ) : null}

              {product.colors && product.colors.length > 0 && (
                <div>
                  <h3 className="mb-3 text-sm font-bold text-brand-dark/75">اللون</h3>
                  <div className="flex flex-wrap gap-3">
                    {product.colors.map((color: any, index: number) => (
                      <button key={index} onClick={() => { setSelectedColor(color); setActiveImage(color.image); }} aria-pressed={selectedColor?.name === color.name} className="flex flex-col items-center gap-2 text-xs font-bold">
                        <img src={getImageUrl(color.image, "w200")} alt="" referrerPolicy="no-referrer" className={cn("h-13 w-13 rounded-full bg-brand-card object-cover outline-2 outline-offset-2", selectedColor?.name === color.name ? "outline-brand-primary" : "outline-transparent")} />
                        {color.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {settings?.eid_offer_enabled && <EidCountdown size="lg" />}

              <div ref={addRef}>
                {product.isComingSoon ? (
                  <form onSubmit={handleJoinWaitlist} className="space-y-3">
                    <p className="font-bold">لسه منزلتش. سيب إيميلك نقولك أول ما تنزل.</p>
                    <div className="flex gap-2">
                      <input type="email" dir="ltr" value={emailForWaitlist} onChange={(e) => setEmailForWaitlist(e.target.value)} placeholder="you@email.com" aria-label="الإيميل" required
                        className="h-14 min-w-0 flex-1 rounded-full bg-brand-card px-5 text-base focus:outline-2 focus:outline-brand-primary" />
                      <button type="submit" disabled={isJoiningWaitlist} className="inline-flex h-14 items-center justify-center rounded-full bg-brand-dark px-6 font-bold text-white transition-colors duration-200 hover:bg-brand-primary disabled:opacity-50">
                        {isJoiningWaitlist ? <Loader2 className="h-5 w-5 animate-spin" /> : "بلّغني"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    <div className="flex h-14 items-center gap-1 rounded-full bg-brand-card p-1.5" role="group" aria-label="الكمية">
                      <button onClick={() => setQuantity(quantity + 1)} aria-label="زوّد واحدة" className="grid h-11 w-11 place-items-center rounded-full transition-colors duration-200 hover:bg-white"><Plus className="h-4 w-4" /></button>
                      <span className="w-7 text-center text-lg font-bold tabular-nums" aria-live="polite">{quantity}</span>
                      <button onClick={() => setQuantity(Math.max(1, quantity - 1))} aria-label="قلّل واحدة" className="grid h-11 w-11 place-items-center rounded-full transition-colors duration-200 hover:bg-white"><Minus className="h-4 w-4" /></button>
                    </div>
                    <button onClick={handleAddToCart} className="inline-flex h-14 min-w-[11rem] flex-1 items-center justify-center gap-2.5 rounded-full bg-brand-primary px-6 text-lg font-bold text-white transition-colors duration-200 hover:bg-brand-dark"><ShoppingCart className="h-5 w-5" /> {addLabel}</button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {actions.map((action) => (
                <button key={action.id} onClick={() => handleAction(action.id)} className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-card px-4 text-sm font-bold transition-colors duration-200 hover:bg-brand-light"><action.icon className="h-4 w-4" /> {action.label}</button>
              ))}
            </div>

            {isStickerProduct(product) && (
              <div className="mt-6 rounded-3xl bg-brand-light p-5">
                <p className="font-black">عايز تجمع كذا استيكر في شيت واحد؟</p>
                <p className="mt-1 text-sm font-medium text-brand-dark/80">رتب استيكراتك المفضلة بنفسك واعمل الشيت بتاعك.</p>
              </div>
            )}

            {playerFor(product.spotifyUrl || product.spotify_url) && currentTrackUrl !== (product.spotifyUrl || product.spotify_url) && (
              <div className="mt-7">
                <h3 className="mb-3 text-sm font-bold text-brand-dark/75">موسيقى الفيلم</h3>
                <MusicLink link={product.spotifyUrl || product.spotify_url} className="rounded-2xl" />
              </div>
            )}

            {!product.isComingSoon && (
              <div className="mt-7 rounded-3xl bg-brand-card p-5">
                <h3 className="font-black">اسمك في تتر النهاية</h3>
                <p className="mt-1.5 text-sm font-medium leading-relaxed text-brand-dark/80">عايز اسمك أو جملة قصيرة تتطبع زي أسامي الأفلام؟ اعمل الأوردر الأول، وبعدها ابعتلنا على إنستجرام رقم الأوردر واللي عايز تكتبه.</p>
                <a href="https://ig.me/m/cutscenebrand" target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-brand-dark px-5 text-sm font-bold text-white transition-colors duration-200 hover:bg-brand-primary"><Instagram className="h-5 w-5" /> كلمنا على إنستجرام</a>
              </div>
            )}
          </div>
        </div>
      </section>

      {(isNotebook || isStickerProduct(product)) && <CuttingTable products={[product]} />}

      <div className="mt-14 space-y-14">
        {product.btsContent && (product.btsContent.title || product.btsContent.imageUrl) && (
          <div className="relative overflow-hidden rounded-[2rem] bg-brand-dark p-8 text-white md:p-12">
            {product.btsContent.imageUrl && <img src={getImageUrl(product.btsContent.imageUrl, "w1000")} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" referrerPolicy="no-referrer" />}
            <div className="relative max-w-xl">
              <p className="font-bold text-brand-light">Behind the scenes</p>
              <h3 className="mt-2 font-brand text-3xl font-black">{product.btsContent.title || "Production notes"}</h3>
              <p className="mt-4 whitespace-pre-line leading-relaxed">{product.btsContent.description}</p>
            </div>
          </div>
        )}
        <ProductRecommendations key={product.id} product={product} />
      </div>

      {/* The bar at the foot of a phone: buy without scrolling back, and the way to the cart. */}
      {(totalItems > 0 || (addAway && !product.isComingSoon)) && <div dir="rtl" className="fixed inset-x-3 bottom-3 z-50 flex items-center gap-2 rounded-full bg-brand-dark p-2 text-white shadow-2xl md:hidden">
        <Link to="/cart" aria-label={`السلة، فيها ${totalItems}`} className="global-cart-icon relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/15">
          <ShoppingCart className="h-5 w-5" />
          {totalItems > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-primary px-1 text-xs font-bold tabular-nums">{totalItems}</span>}
        </Link>
        <p className="min-w-0 flex-1 truncate px-1 text-lg font-black tabular-nums">{price.toLocaleString("en-US")} ج.م</p>
        {!product.isComingSoon && (addAway
          ? <button onClick={handleAddToCart} className="h-12 rounded-full bg-brand-primary px-6 font-bold">{addLabel}</button>
          : totalItems > 0 && <Link to="/cart" className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 font-bold text-brand-dark">للسلة <ArrowLeft className="h-4 w-4" /></Link>)}
      </div>}
    </motion.div>
  );
}

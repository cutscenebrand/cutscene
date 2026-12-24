import React, { useState, useEffect } from "react";
import { Film, CheckCircle2, Loader2, Save, Trash2, X, Plus, Sparkles, Zap } from "lucide-react";
import { cn, getDirectDriveLink } from "../../lib/utils";
import { apiFetch } from "../../lib/api";
import toast from "react-hot-toast";

interface FetchedItem {
  url: string;
  title: string;
  error?: boolean;
}

interface ProcessedItem {
  title: string;
  image: string;
  widthCm?: string | number;
  heightCm?: string | number;
}

interface Collection {
  id: string;
  name: string;
  has_sub_collections?: boolean;
  sub_collections?: string[];
}

export function AutomationManager() {
  const [urlsInput, setUrlsInput] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const [fetchedItems, setFetchedItems] = useState<FetchedItem[]>([]);
  const [processedItems, setProcessedItems] = useState<ProcessedItem[]>([]);
  
  // Batch Properties
  const [productType, setProductType] = useState<"stickers" | "posters" | "other" | string>("stickers");
  const [price, setPrice] = useState(25); // default to 25 for stickers
  const [season, setSeason] = useState("all-season");
  const [collectionId, setCollectionId] = useState("");
  const [franchise, setFranchise] = useState("");
  const [subCollection, setSubCollection] = useState("");
  const [stickerWidthCm, setStickerWidthCm] = useState<string>("5");
  const [stickerHeightCm, setStickerHeightCm] = useState<string>("5");
  
  const [collections, setCollections] = useState<Collection[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const handleProductTypeChange = (type: string) => {
    setProductType(type);
    if (type === "stickers") {
      setPrice(25);
    } else if (type === "posters") {
      setPrice(499);
    } else {
      setPrice(499);
    }
  };

  useEffect(() => {
    fetchCollections();
  }, []);

  const fetchCollections = async () => {
    try {
      const data = await apiFetch("/api/collections");
      setCollections(data);
    } catch (err: any) {
      toast.error("Error fetching collections");
    }
  };

  const handleFetch = async () => {
    // Extract all Google Drive URLs using Regex to handle varying separators (commas, newlines, spaces)
    const urlRegex = /https:\/\/drive\.google\.com\/[^\s,"]+/g;
    const matched = urlsInput.match(urlRegex);
    const urls = matched ? Array.from(new Set(matched)) : [];

    if (urls.length === 0) {
      return toast.error("Please enter at least one valid Google Drive URL");
    }

    setIsFetching(true);
    setFetchedItems([]);
    setProcessedItems([]);
    try {
      const data = await apiFetch("/api/admin/automation/fetch-titles", {
        method: "POST",
        body: { urls }
      });
      
      setFetchedItems(data.results);
      
      // Auto-process titles
      const initialProcessed = data.results.filter((r: any) => !r.error).map((r: any) => {
        // Simple clean up for drive titles: Remove " - Google Drive", ".png", ".jpg"
        let cleanTitle = r.title.replace(" - Google Drive", "").replace(/\.(png|jpg|jpeg)$/i, "").trim();
        return {
          title: cleanTitle,
          image: getDirectDriveLink(r.url) || r.url,
          widthCm: stickerWidthCm,
          heightCm: stickerHeightCm
        };
      });
      setProcessedItems(initialProcessed);
      if(data.results.some((r: any) => r.error)) {
        toast.error("Some URLs failed to fetch.");
      } else {
        toast.success("All URLs fetched successfully!");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to fetch titles");
    } finally {
      setIsFetching(false);
    }
  };

  const applyGlobalSizeToAll = () => {
    const newItems = processedItems.map(item => ({
      ...item,
      widthCm: stickerWidthCm,
      heightCm: stickerHeightCm
    }));
    setProcessedItems(newItems);
    toast.success(`تم تطبيق المقاس (${stickerWidthCm}×${stickerHeightCm} سم) على جميع الاستيكرات بالأسفل!`);
  };

  const handleSaveBulk = async () => {
    if (processedItems.length === 0) return toast.error("لا توجد منتجات لحفظها");
    
    setIsSaving(true);
    let successCount = 0;
    let failCount = 0;
    const errors: string[] = [];
    
    const loadingToast = toast.loading(`جاري حفظ المنتجات... (نجاح: 0, فشل: 0, إجمالي: ${processedItems.length})`);
    
    const isSticker = productType === "stickers";
    const isPosters = productType === "posters";

    for (let i = 0; i < processedItems.length; i++) {
      const item = processedItems[i];
      const payload = {
        title: item.title,
        description: isSticker ? "استيكر مميز عالي الجودة ومقاوم للقطع والماء" : "",
        price: Number(price) || 0,
        genres: isSticker ? ["Stickers"] : (isPosters ? ["لوحة"] : ["أنمي"]), // Stickers vs Posters vs Others
        images: { main: item.image, trailer: "", additional: [] },
        hasColorVariants: false,
        colors: [],
        inventory: { S: 100, M: 100, L: 100 },
        availableSizes: isSticker ? [] : ["S", "M", "L", "XL", "XXL"],
        isBoxOfficeHit: false,
        isGallery: isPosters,
        franchise: franchise || null,
        collectionId: collectionId || null,
        subCollection: subCollection || null,
        season: season || "all-season",
        isDirectorsCut: false,
        isComingSoon: false,
        isHidden: false,
        btsContent: { title: "", description: "", imageUrl: "" },
        isSheetBuilderProduct: false,
        stickerWidthCm: isSticker ? parseFloat(String(item.widthCm || stickerWidthCm)) || 5 : null,
        stickerHeightCm: isSticker ? parseFloat(String(item.heightCm || stickerHeightCm)) || 5 : null,
      };

      try {
        await apiFetch("/api/admin/products", {
          method: "POST",
          body: payload
        });
        successCount++;
      } catch (err: any) {
        console.error(`Failed to save ${item.title}:`, err);
        failCount++;
        errors.push(`${item.title}: ${err.message || err}`);
      }

      // Update toast to show progress on each iteration (regardless of success/failure)
      toast.loading(
        `جاري حفظ المنتجات... (نجاح: ${successCount}, فشل: ${failCount}, إجمالي: ${processedItems.length})`,
        { id: loadingToast }
      );
    }
    
    if (successCount === processedItems.length) {
      toast.success(`تم حفظ جميع المنتجات بنجاح! (${successCount} منتج)`, { id: loadingToast });
      setProcessedItems([]);
      setFetchedItems([]);
      setUrlsInput("");
    } else if (successCount > 0) {
      toast.error(`تم حفظ ${successCount} منتج، وفشل حفظ ${failCount} منتج.`, { id: loadingToast });
    } else {
      toast.error(`فشل حفظ جميع المنتجات. تم اكتشاف ${failCount} خطأ.`, { id: loadingToast });
    }
    
    if (errors.length > 0) {
      // Show the first error in a separate toast so the user knows what went wrong
      toast.error(`أول خطأ: ${errors[0]}`, { duration: 6000 });
    }

    setIsSaving(false);
  };

  const updateItemTitle = (index: number, newTitle: string) => {
    const newItems = [...processedItems];
    newItems[index].title = newTitle;
    setProcessedItems(newItems);
  };

  const updateItemWidth = (index: number, val: string | number) => {
    const newItems = [...processedItems];
    newItems[index].widthCm = val;
    setProcessedItems(newItems);
  };

  const updateItemHeight = (index: number, val: string | number) => {
    const newItems = [...processedItems];
    newItems[index].heightCm = val;
    setProcessedItems(newItems);
  };

  const removeItem = (index: number) => {
    setProcessedItems(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-8 pb-20">
      <div>
        <h1 className="text-3xl font-black uppercase tracking-tighter text-brand-dark font-brand italic flex items-center gap-3">
          Automation Hub
        </h1>
        <p className="text-xs text-brand-dark/60 uppercase tracking-[0.2em] mt-1">Batch import from Google Drive links</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-gray-50 rounded-3xl p-6 border border-gray-200">
            <h2 className="text-sm font-black uppercase tracking-widest text-brand-dark mb-4">1. Drive Links</h2>
            <textarea
              value={urlsInput}
              onChange={e => setUrlsInput(e.target.value)}
              placeholder="Paste Google Drive links here (one per line)..."
              className="w-full h-48 rounded-2xl border border-gray-200 bg-white p-4 text-xs font-mono text-brand-dark focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 focus:outline-none transition-all resize-none shadow-sm"
            />
            <button
              onClick={handleFetch}
              disabled={isFetching || urlsInput.trim() === ""}
              className="mt-4 w-full flex items-center justify-center gap-2 rounded-2xl bg-brand-primary py-3 text-xs font-black uppercase tracking-widest text-white shadow-sm hover:bg-brand-primary/90 transition-all disabled:opacity-50"
            >
              {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Fetch Data
            </button>
          </div>

          <div className="bg-gray-50 rounded-3xl p-6 border border-gray-200 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-widest text-brand-dark mb-4">2. Batch Settings</h2>
            
            {/* Product Type Selector */}
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-dark/60">Product Type / نوع المنتج</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleProductTypeChange("stickers")}
                  className={cn(
                    "py-2.5 px-2 rounded-xl text-xs font-bold transition-all border flex flex-col items-center gap-1 justify-center",
                    productType === "stickers"
                      ? "bg-brand-primary text-white border-brand-primary shadow-sm"
                      : "bg-white text-brand-dark/70 border-gray-200 hover:bg-gray-100"
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5 animate-pulse text-yellow-300" />
                  <span>Sticker / استيكر</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleProductTypeChange("posters")}
                  className={cn(
                    "py-2.5 px-2 rounded-xl text-xs font-bold transition-all border flex flex-col items-center gap-1 justify-center",
                    productType === "posters"
                      ? "bg-brand-primary text-white border-brand-primary shadow-sm"
                      : "bg-white text-brand-dark/70 border-gray-200 hover:bg-gray-100"
                  )}
                >
                  <Film className="h-3.5 w-3.5" />
                  <span>Poster / بوستر</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleProductTypeChange("other")}
                  className={cn(
                    "py-2.5 px-2 rounded-xl text-xs font-bold transition-all border flex flex-col items-center gap-1 justify-center",
                    productType === "other"
                      ? "bg-brand-primary text-white border-brand-primary shadow-sm"
                      : "bg-white text-brand-dark/70 border-gray-200 hover:bg-gray-100"
                  )}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Other / أخرى</span>
                </button>
              </div>
            </div>

            {/* Sticker Dimensions */}
            {productType === "stickers" && (
              <div className="space-y-3 p-3 bg-brand-primary/5 rounded-2xl border border-brand-primary/10">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider text-brand-dark/60">Width (cm) / العرض</label>
                    <input
                      type="text"
                      value={stickerWidthCm}
                      onChange={e => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        const parts = val.split('.');
                        if (parts.length > 2) return;
                        setStickerWidthCm(val);
                      }}
                      className="w-full rounded-xl border border-gray-200 bg-white p-2.5 text-xs text-center font-bold focus:border-brand-primary focus:outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-wider text-brand-dark/60">Height (cm) / الطول</label>
                    <input
                      type="text"
                      value={stickerHeightCm}
                      onChange={e => {
                        const val = e.target.value.replace(/[^0-9.]/g, '');
                        const parts = val.split('.');
                        if (parts.length > 2) return;
                        setStickerHeightCm(val);
                      }}
                      className="w-full rounded-xl border border-gray-200 bg-white p-2.5 text-xs text-center font-bold focus:border-brand-primary focus:outline-none transition-all"
                    />
                  </div>
                </div>
                {processedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={applyGlobalSizeToAll}
                    className="w-full py-2 bg-brand-primary text-white hover:bg-brand-primary/90 font-black rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center justify-center gap-1 shadow-sm"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    تطبيق المقاس الحالي على جميع الاستيكرات بالأسفل
                  </button>
                )}
              </div>
            )}

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-dark/60">Price (EGP)</label>
              <input
                type="number" value={price} onChange={e => setPrice(Number(e.target.value))}
                className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 focus:outline-none transition-all"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-dark/60">Season</label>
              <select
                value={season} onChange={e => setSeason(e.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 focus:outline-none transition-all"
              >
                <option value="all-season">All Season (كل الفصول)</option>
                <option value="summer">Summer (صيفي)</option>
                <option value="winter">Winter (شتوي)</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-dark/60">Collection / Franchise</label>
              <select
                value={collectionId}
                onChange={e => {
                  const id = e.target.value;
                  const col = collections.find(c => c.id === id);
                  setCollectionId(id);
                  setFranchise(col ? col.name : "");
                  setSubCollection("");
                }}
                className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 focus:outline-none transition-all"
              >
                <option value="">None</option>
                {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            {collectionId && collections.find(c => c.id === collectionId)?.has_sub_collections && (
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-dark/60">Sub-Collection</label>
                <select
                  value={subCollection} onChange={e => setSubCollection(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 focus:outline-none transition-all"
                >
                  <option value="">None</option>
                  {collections.find(c => c.id === collectionId)?.sub_collections?.map(sub => (
                    <option key={sub} value={sub}>{sub}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          {processedItems.length > 0 ? (
            <div className="bg-gray-50 rounded-3xl border border-gray-200 p-6 sm:p-8 overflow-hidden flex flex-col h-full">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200">
                <h2 className="text-sm font-black uppercase tracking-widest text-brand-dark">3. Review & Edit ({processedItems.length})</h2>
                <button
                  onClick={handleSaveBulk}
                  disabled={isSaving}
                  className="flex items-center gap-2 rounded-full bg-brand-dark px-6 py-2.5 text-xs font-black uppercase tracking-widest text-white hover:bg-brand-dark/90 transition-all disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save All to DB
                </button>
              </div>

              <div className="space-y-4 overflow-y-auto max-h-[600px] pr-2 custom-scrollbar">
                {processedItems.map((item, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl bg-white border border-gray-100 group relative shadow-sm">
                    <img src={item.image} alt={item.title} className="w-20 h-24 object-cover rounded-xl bg-gray-100 mx-auto sm:mx-0" referrerPolicy="no-referrer" />
                    <div className="flex-1 space-y-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-dark/60">Product Title / اسم المنتج</label>
                        <input
                          type="text"
                          value={item.title}
                          onChange={e => updateItemTitle(idx, e.target.value)}
                          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-brand-dark font-bold focus:border-brand-primary focus:ring-1 focus:ring-brand-primary/20 focus:outline-none transition-all"
                        />
                      </div>
                      
                      {productType === "stickers" && (
                        <div className="flex gap-4 items-center">
                          <div className="flex-1 space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-brand-dark/60">Width (cm) / العرض</label>
                            <input
                              type="text"
                              value={item.widthCm ?? stickerWidthCm}
                              onChange={e => {
                                const val = e.target.value.replace(/[^0-9.]/g, '');
                                const parts = val.split('.');
                                if (parts.length > 2) return;
                                updateItemWidth(idx, val);
                              }}
                              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs text-center font-bold focus:border-brand-primary focus:outline-none transition-all"
                            />
                          </div>
                          <div className="flex-1 space-y-1">
                            <label className="text-[10px] font-black uppercase tracking-wider text-brand-dark/60">Height (cm) / الطول</label>
                            <input
                              type="text"
                              value={item.heightCm ?? stickerHeightCm}
                              onChange={e => {
                                const val = e.target.value.replace(/[^0-9.]/g, '');
                                const parts = val.split('.');
                                if (parts.length > 2) return;
                                updateItemHeight(idx, val);
                              }}
                              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs text-center font-bold focus:border-brand-primary focus:outline-none transition-all"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => removeItem(idx)}
                      className="absolute top-4 right-4 p-2 text-red-500 hover:bg-red-50 rounded-xl sm:opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-12 text-center bg-gray-50 rounded-3xl border border-dashed border-gray-300">
              <Film className="h-12 w-12 text-brand-dark/20 mb-4" />
              <h3 className="text-lg font-black italic tracking-tighter text-brand-dark font-brand mb-2">No Items Yet</h3>
              <p className="text-sm text-brand-dark/60 max-w-md">Fetch links from the left panel to begin reviewing and editing product titles.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

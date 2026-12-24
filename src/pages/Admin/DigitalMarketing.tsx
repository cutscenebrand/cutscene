import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { 
  Megaphone, 
  Bot, 
  Send, 
  Image as ImageIcon, 
  Sparkles, 
  Layers, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  Plus, 
  Copy, 
  CheckCircle2, 
  Loader2, 
  Tag, 
  ShoppingBag, 
  Trash2, 
  RefreshCw, 
  Eye, 
  Download, 
  FileText, 
  Share2,
  ListFilter
} from "lucide-react";
import { apiFetch } from "../../lib/api";
import toast from "react-hot-toast";
import { motion, AnimatePresence } from "motion/react";

interface Product {
  id: string;
  title: string;
  price: number;
  image_main?: string;
  franchise?: string;
  genres?: string | string[];
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  attachedProducts?: Product[];
}

interface CarouselSlide {
  slideNumber: number;
  slideTitle: string;
  headline: string;
  subhead: string;
  productId?: string;
  productTitle?: string;
  imageUrl?: string;
  visualStyleGuide?: string;
  caption: string;
  imagePrompt?: string;
  isGeneratingImage?: boolean;
}

interface CarouselSequence {
  title: string;
  campaignTheme: string;
  hashtags: string[];
  mainCaption: string;
  slides: CarouselSlide[];
}

export function DigitalMarketing() {
  const { user } = useAuth();

  // Active Tab: "chat" | "carousel" | "campaigns"
  const [activeTab, setActiveTab] = useState<"chat" | "carousel" | "campaigns">("chat");

  // Global Products State
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);

  // --- TAB 1: AI Marketing Chat State ---
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "msg-welcome",
      role: "assistant",
      content: "أهلاً بك يا مدير التسويق! 🚀 أنا مستشارك الذكي للتسويق الرقمي بمتجر **Cutscene**. يمكنني مساعدتك في صياغة إعلانات جذابة، خطط حملات تسويقية، سيناريوهات ريلز، واختيار المنتجات المناسبة للترويج. اختر منتجات من القائمة أو اسألني مباشرة!",
      timestamp: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })
    }
  ]);
  const [inputMessage, setInputMessage] = useState("");
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [selectedChatProducts, setSelectedChatProducts] = useState<Product[]>([]);
  const [isProductPickerOpen, setIsProductPickerOpen] = useState(false);

  // --- TAB 2: Carousel Sequence Builder State ---
  const [campaignTheme, setCampaignTheme] = useState("إطلاق تشكيلة الهوديز والبوسترات السينمائية الأكثر طلباً 🎬💥");
  const [targetPlatform, setTargetPlatform] = useState("Instagram Carousel");
  const [slideCount, setSlideCount] = useState(5);
  const [selectedCarouselProducts, setSelectedCarouselProducts] = useState<Product[]>([]);
  const [isGeneratingCarousel, setIsGeneratingCarousel] = useState(false);
  const [generatedCarousel, setGeneratedCarousel] = useState<CarouselSequence | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  // --- TAB 3: Saved Campaigns / Posts Backlog ---
  const [savedCampaigns, setSavedCampaigns] = useState<any[]>([]);

  // --- TAB 4: Visual Customizer / Studio State ---
  const [slideStyles, setSlideStyles] = useState<{
    [slideNum: number]: {
      filter: "none" | "cinematic" | "noir" | "warm" | "neon" | "poster";
      background: "bg-gray-950" | "bg-slate-900" | "bg-red-950" | "bg-indigo-950" | "bg-amber-950" | "bg-zinc-900";
      layout: "overlay" | "split" | "overlay-top" | "compact";
      textAlignment: "right" | "center" | "left";
      showProduct: boolean;
      productScale: number;
      brightness: number;
      contrast: number;
      customImageUrl?: string;
    }
  }>({});

  // Automatically initialize styles when a new carousel is generated
  useEffect(() => {
    if (generatedCarousel) {
      const initialStyles: typeof slideStyles = {};
      generatedCarousel.slides.forEach((slide) => {
        const matchedProd = selectedCarouselProducts[(slide.slideNumber - 1) % selectedCarouselProducts.length];
        initialStyles[slide.slideNumber] = {
          filter: "cinematic",
          background: "bg-gray-950",
          layout: "overlay",
          textAlignment: "center",
          showProduct: true,
          productScale: 1.0,
          brightness: 90,
          contrast: 110,
          customImageUrl: slide.imageUrl || matchedProd?.image_main || matchedProd?.image_main || ""
        };
      });
      setSlideStyles(initialStyles);
    }
  }, [generatedCarousel, selectedCarouselProducts]);

  // Helper to apply preset unified styles across all slides
  function applyPresetToAll(presetType: 'cinematic' | 'cyberpunk' | 'retro' | 'classic') {
    if (!generatedCarousel) return;
    const updated = { ...slideStyles };
    generatedCarousel.slides.forEach((slide) => {
      const current = updated[slide.slideNumber] || {
        filter: "cinematic",
        background: "bg-gray-950",
        layout: "overlay",
        textAlignment: "center",
        showProduct: true,
        productScale: 1.0,
        brightness: 90,
        contrast: 110
      };

      if (presetType === 'cinematic') {
        updated[slide.slideNumber] = {
          ...current,
          filter: "cinematic",
          background: "bg-slate-900",
          layout: "overlay",
          textAlignment: "center",
          brightness: 90,
          contrast: 110,
        };
      } else if (presetType === 'cyberpunk') {
        updated[slide.slideNumber] = {
          ...current,
          filter: "neon",
          background: "bg-indigo-950",
          layout: "split",
          textAlignment: "right",
          brightness: 110,
          contrast: 120,
        };
      } else if (presetType === 'retro') {
        updated[slide.slideNumber] = {
          ...current,
          filter: "warm",
          background: "bg-zinc-900",
          layout: "compact",
          textAlignment: "center",
          brightness: 100,
          contrast: 100,
        };
      } else if (presetType === 'classic') {
        updated[slide.slideNumber] = {
          ...current,
          filter: "noir",
          background: "bg-gray-950",
          layout: "overlay-top",
          textAlignment: "left",
          brightness: 80,
          contrast: 130,
        };
      }
    });
    setSlideStyles(updated);
    toast.success("تم تطبيق السمة الموحدة المتناسقة على كافة الشرائح! 🎨");
  }

  // Load products on mount
  useEffect(() => {
    async function fetchProducts() {
      setIsLoadingProducts(true);
      try {
        const data = await apiFetch("/api/products");
        if (Array.isArray(data)) {
          setProducts(data);
        } else if (data && Array.isArray(data.products)) {
          setProducts(data.products);
        }
      } catch (err) {
        console.error("Failed to fetch products:", err);
      } finally {
        setIsLoadingProducts(false);
      }
    }
    fetchProducts();
  }, []);

  // --- AI Chat Handlers ---
  async function handleSendChatMessage(customText?: string) {
    const textToSend = customText || inputMessage;
    if (!textToSend.trim() && selectedChatProducts.length === 0) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: textToSend,
      timestamp: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }),
      attachedProducts: [...selectedChatProducts]
    };

    setChatMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setIsSendingChat(true);

    try {
      const response = await apiFetch("/api/ai/marketing-chat", {
        method: "POST",
        body: JSON.stringify({
          messages: [...chatMessages, userMsg].map((m) => ({
            role: m.role,
            content: m.content
          })),
          selectedProducts: selectedChatProducts
        })
      });

      const aiReply: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: response.reply || "تم تحليل طلبك بنجاح.",
        timestamp: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })
      };

      setChatMessages((prev) => [...prev, aiReply]);
      // Clear product attachments after sending query
      setSelectedChatProducts([]);
    } catch (err: any) {
      toast.error(err.message || "فشل الاتصال بمساعد التسويق الذكي");
    } finally {
      setIsSendingChat(false);
    }
  }

  // --- Carousel Sequence Handlers ---
  async function handleGenerateCarousel() {
    if (selectedCarouselProducts.length === 0) {
      toast.error("برجاء تحديد منتج واحد على الأقل من المتجر لاستخدامه في الصور والسلسلة");
      return;
    }

    setIsGeneratingCarousel(true);
    try {
      const data = await apiFetch("/api/ai/generate-carousel", {
        method: "POST",
        body: JSON.stringify({
          theme: campaignTheme,
          slideCount,
          products: selectedCarouselProducts,
          targetPlatform
        })
      });

      // Ensure images are assigned if present in selected products
      if (data && data.slides && Array.isArray(data.slides)) {
        data.slides = data.slides.map((slide: CarouselSlide, idx: number) => {
          const matchedProd = selectedCarouselProducts[idx % selectedCarouselProducts.length];
          return {
            ...slide,
            imageUrl: slide.imageUrl || matchedProd?.image_main || matchedProd?.image_main || "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=800&auto=format&fit=crop&q=80",
            productTitle: slide.productTitle || matchedProd?.title || "منتج Cutscene"
          };
        });
      }

      setGeneratedCarousel(data);
      setActiveSlideIndex(0);
      toast.success("تم إنشاء السلسلة التسويقية والمتناسقة ببراعة! 🎉");
    } catch (err: any) {
      toast.error(err.message || "حدث خطأ أثناء توليد السلسلة");
    } finally {
      setIsGeneratingCarousel(false);
    }
  }

  // Generate AI mockup image for a specific slide
  async function handleGenerateSlideImage(slideIndex: number) {
    if (!generatedCarousel || !generatedCarousel.slides[slideIndex]) return;

    const targetSlide = generatedCarousel.slides[slideIndex];
    const promptToUse = targetSlide.imagePrompt || `${targetSlide.headline} - ${targetSlide.visualStyleGuide || "Cinematic merchandise photoshoot"}`;

    // Mark loading state
    const updatedSlides = [...generatedCarousel.slides];
    updatedSlides[slideIndex].isGeneratingImage = true;
    setGeneratedCarousel({ ...generatedCarousel, slides: updatedSlides });

    try {
      toast.loading("جاري توليد الصورة بالذكاء الاصطناعي...", { id: "gen-img" });
      const res = await apiFetch("/api/ai/generate-social-image", {
        method: "POST",
        body: JSON.stringify({ prompt: promptToUse })
      });

      toast.dismiss("gen-img");
      if (res && res.imageUrl) {
        updatedSlides[slideIndex].imageUrl = res.imageUrl;
        
        // Sync custom image in visual customizer state
        const slideNum = targetSlide.slideNumber;
        setSlideStyles(prev => ({
          ...prev,
          [slideNum]: {
            ...prev[slideNum],
            customImageUrl: res.imageUrl
          }
        }));

        if (res.isFallback) {
          toast("تم تنشيط خلفية سينمائية ذكية ومميزة لضمان استمرارية التصميم وتجاوز حدود الحصة المجانية المؤقتة لـ Gemini! 🎬✨", {
            icon: "💡",
            duration: 6000
          });
        } else {
          toast.success("تم توليد صورة السلايد بنجاح! 🖼️✨");
        }
      }
    } catch (err: any) {
      toast.dismiss("gen-img");
      toast.error(err.message || "فشل توليد صورة الذكاء الاصطناعي");
    } finally {
      updatedSlides[slideIndex].isGeneratingImage = false;
      setGeneratedCarousel({ ...generatedCarousel, slides: updatedSlides });
    }
  }

  // Save current carousel to saved campaigns
  async function handleSaveCampaign() {
    if (!generatedCarousel) return;
    try {
      const postData = {
        title: generatedCarousel.title,
        platform: targetPlatform,
        plan_date: new Date().toISOString().split("T")[0],
        caption: generatedCarousel.mainCaption,
        prompt: JSON.stringify(generatedCarousel),
        image_url: generatedCarousel.slides[0]?.imageUrl || "",
        status: "scheduled"
      };

      await apiFetch("/api/ai/social-posts", {
        method: "POST",
        body: JSON.stringify(postData)
      });

      toast.success("تم حفظ الحملة التسويقية بنجاح إلى أرشيف الحملات! 📁");
      setSavedCampaigns((prev) => [postData, ...prev]);
    } catch (err: any) {
      toast.error("تعذر حفظ الحملة");
    }
  }

  return (
    <div className="space-y-8 font-sans dir-rtl text-right" dir="rtl">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-brand-dark via-gray-900 to-brand-dark rounded-3xl p-8 text-white shadow-xl relative overflow-hidden border border-gray-800">
        <div className="absolute -left-10 -bottom-10 w-64 h-64 bg-brand-primary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-primary/20 border border-brand-primary/30 text-brand-primary text-xs font-bold uppercase tracking-widest">
              <Sparkles className="w-4 h-4 text-brand-primary" />
              <span>مركز الذكاء الاصطناعي والتسويق الرقمي</span>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white font-brand italic">
              التسويق الرقمي & صانع المحتوى البصري
            </h1>
            <p className="text-gray-300 text-sm max-w-2xl leading-relaxed">
              تحدث مباشرة مع مساعد التسويق الذكي، واستخدم صور منتجات المتجر لخلق سلاسل بوستات وكاروسيل مترابطة ومتناسقة بصرية وروائية لزيادة المبيعات والانتشار.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md p-2 rounded-2xl border border-white/10">
            <button
              onClick={() => setActiveTab("chat")}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-xs uppercase transition-all ${
                activeTab === "chat"
                  ? "bg-brand-primary text-white shadow-lg shadow-brand-primary/30"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>مساعد التسويق</span>
            </button>

            <button
              onClick={() => setActiveTab("carousel")}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-xs uppercase transition-all ${
                activeTab === "carousel"
                  ? "bg-brand-primary text-white shadow-lg shadow-brand-primary/30"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>صانع السلاسل والمتناسقات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === "chat" && (
          <motion.div
            key="chat"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-4 gap-8"
          >
            {/* Products Selector Sidebar */}
            <div className="lg:col-span-1 bg-gray-50 border border-gray-200 rounded-3xl p-5 space-y-4 shadow-sm flex flex-col h-[650px]">
              <div className="flex items-center justify-between pb-3 border-b border-gray-200">
                <h3 className="font-bold text-brand-dark text-sm flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-brand-primary" />
                  <span>منتجات متوفرة للاستشارة ({products.length})</span>
                </h3>
              </div>

              <p className="text-xs text-gray-500 leading-relaxed">
                حدد منتجات من المتجر لإرفاقها في المحادثة حتى يحللها الذكاء الاصطناعي ويكتب إعلانات مخصصة لها.
              </p>

              <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar pr-1">
                {isLoadingProducts ? (
                  <div className="flex items-center justify-center py-12 text-gray-400">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                ) : (
                  products.map((p) => {
                    const isSelected = selectedChatProducts.some((item) => item.id === p.id);
                    return (
                      <div
                        key={p.id}
                        onClick={() => {
                          if (isSelected) {
                            setSelectedChatProducts((prev) => prev.filter((item) => item.id !== p.id));
                          } else {
                            setSelectedChatProducts((prev) => [...prev, p]);
                          }
                        }}
                        className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                          isSelected
                            ? "bg-brand-primary/10 border-brand-primary text-brand-dark font-bold shadow-sm"
                            : "bg-white border-gray-200 hover:border-gray-300 text-gray-700"
                        }`}
                      >
                        <img
                          src={p.image_main || "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=100&q=80"}
                          alt={p.title}
                          className="w-12 h-12 rounded-xl object-cover bg-gray-100 flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate">{p.title}</p>
                          <p className="text-[11px] text-gray-500">{p.price} ج.م</p>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                            isSelected ? "bg-brand-primary border-brand-primary text-white" : "border-gray-300"
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {selectedChatProducts.length > 0 && (
                <div className="pt-3 border-t border-gray-200 flex items-center justify-between text-xs text-brand-primary font-bold">
                  <span>تم تحديد {selectedChatProducts.length} منتجات</span>
                  <button
                    onClick={() => setSelectedChatProducts([])}
                    className="text-red-500 hover:underline text-[11px]"
                  >
                    إلغاء التحديد
                  </button>
                </div>
              )}
            </div>

            {/* Chat Messages & Input Area */}
            <div className="lg:col-span-3 bg-white border border-gray-200 rounded-3xl p-6 shadow-sm flex flex-col h-[650px]">
              {/* Quick Action Chips */}
              <div className="flex items-center gap-2 overflow-x-auto pb-4 border-b border-gray-100 custom-scrollbar text-xs">
                <span className="text-gray-400 font-bold whitespace-nowrap">مقترحات سريعة:</span>
                <button
                  onClick={() => handleSendChatMessage("اكتب لي إعلان فيسبوك وانستجرام جذاب جداً ومحفز للشراء للمنتجات المختارة مع Hook قوي وهاشتاجات.")}
                  className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-brand-primary hover:text-white transition-all text-gray-700 whitespace-nowrap font-medium"
                >
                  🚀 صياغة إعلان متكامل
                </button>
                <button
                  onClick={() => handleSendChatMessage("اقترح علي استراتيجية حملة تخفيضات سينمائية لفترة محدودة وزيادة قيمة السلة AOV.")}
                  className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-brand-primary hover:text-white transition-all text-gray-700 whitespace-nowrap font-medium"
                >
                  🏷️ خطة عرض لفترة محدودة
                </button>
                <button
                  onClick={() => handleSendChatMessage("اعطني سيناريو فيديو ريلز / تيك توك مدته 15 ثانية يعرض جودة المنتج والطابع السينمائي بشكل تشويقي.")}
                  className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-brand-primary hover:text-white transition-all text-gray-700 whitespace-nowrap font-medium"
                >
                  🎥 سيناريو فيديو تيك توك / ريلز
                </button>
              </div>

              {/* Chat Thread */}
              <div className="flex-1 overflow-y-auto py-6 space-y-4 custom-scrollbar">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-3 max-w-[85%] ${
                      msg.role === "user" ? "mr-auto flex-row-reverse" : "ml-auto"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-sm ${
                        msg.role === "user"
                          ? "bg-brand-primary text-white"
                          : "bg-gray-900 text-brand-primary border border-gray-800"
                      }`}
                    >
                      {msg.role === "user" ? user?.name?.[0] || "U" : <Bot className="w-5 h-5" />}
                    </div>

                    <div className="space-y-2">
                      <div
                        className={`p-4 rounded-3xl text-xs leading-relaxed whitespace-pre-wrap ${
                          msg.role === "user"
                            ? "bg-brand-primary text-white rounded-tl-none shadow-md"
                            : "bg-gray-50 border border-gray-200 text-gray-800 rounded-tr-none shadow-sm"
                        }`}
                      >
                        {msg.content}
                      </div>

                      {/* Attached products preview if any */}
                      {msg.attachedProducts && msg.attachedProducts.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {msg.attachedProducts.map((p) => (
                            <div key={p.id} className="flex items-center gap-1.5 bg-gray-100 border border-gray-200 px-2.5 py-1 rounded-xl text-[11px] text-gray-700">
                              <img src={p.image_main || ''} className="w-4 h-4 rounded object-cover" />
                              <span>{p.title}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <span className="text-[10px] text-gray-400 block text-left px-1">
                        {msg.timestamp}
                      </span>
                    </div>
                  </div>
                ))}

                {isSendingChat && (
                  <div className="flex items-center gap-3 text-xs text-gray-500 bg-gray-50 p-4 rounded-2xl border border-gray-200 w-fit">
                    <Loader2 className="w-4 h-4 animate-spin text-brand-primary" />
                    <span>يقوم مساعد التسويق بتحليل الطلب وصياغة الاستراتيجية...</span>
                  </div>
                )}
              </div>

              {/* Chat Input Bar */}
              <div className="pt-4 border-t border-gray-200 space-y-2">
                {selectedChatProducts.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
                    <span className="text-gray-500 font-bold">مرفق بالاستشارة:</span>
                    {selectedChatProducts.map((p) => (
                      <span key={p.id} className="bg-brand-primary/10 text-brand-primary px-2.5 py-1 rounded-xl font-bold flex items-center gap-1">
                        {p.title}
                        <button onClick={() => setSelectedChatProducts((prev) => prev.filter((i) => i.id !== p.id))} className="hover:text-red-500">×</button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage()}
                    placeholder="اسأل الذكاء الاصطناعي عن خطة تسويق، أو كتابة إعلان لمحتوى المتجر..."
                    className="flex-1 bg-gray-50 border border-gray-200 rounded-2xl px-5 py-3.5 text-xs text-brand-dark focus:outline-none focus:border-brand-primary transition-all"
                  />
                  <button
                    onClick={() => handleSendChatMessage()}
                    disabled={isSendingChat}
                    className="bg-brand-primary text-white hover:bg-brand-primary/90 px-6 py-3.5 rounded-2xl font-bold text-xs flex items-center gap-2 transition-all shadow-md shadow-brand-primary/30 disabled:opacity-50"
                  >
                    <span>إرسال</span>
                    <Send className="w-4 h-4 rotate-180" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "carousel" && (
          <motion.div
            key="carousel"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Carousel Controls & Product Picker Sidebar */}
            <div className="lg:col-span-5 bg-white border border-gray-200 rounded-3xl p-6 space-y-6 shadow-sm">
              <div className="space-y-2 pb-4 border-b border-gray-100">
                <h2 className="text-lg font-black text-brand-dark flex items-center gap-2">
                  <Layers className="w-5 h-5 text-brand-primary" />
                  <span>إعداد السلسلة البصرية المترابطة</span>
                </h2>
                <p className="text-xs text-gray-500 leading-relaxed">
                  اختر صور المنتجات من المتجر وسيقوم الذكاء الاصطناعي بربطها في ترتيب تسلسلي متناسق بصرياً مع صياغة عناوين وتكست لكل سلايد.
                </p>
              </div>

              {/* Form Inputs */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    موضوع الحملة / العنوان العام
                  </label>
                  <input
                    type="text"
                    value={campaignTheme}
                    onChange={(e) => setCampaignTheme(e.target.value)}
                    className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-xs text-brand-dark focus:outline-none focus:border-brand-primary transition-all"
                    placeholder="مثال: خصومات عيد الفطر على تشكيلة الهوديز"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      المنصة المستهدفة
                    </label>
                    <select
                      value={targetPlatform}
                      onChange={(e) => setTargetPlatform(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-xs text-brand-dark focus:outline-none focus:border-brand-primary transition-all"
                    >
                      <option value="Instagram Carousel">Instagram Carousel</option>
                      <option value="Facebook Multi-Photo">Facebook Multi-Photo</option>
                      <option value="Story Sequence">Story Sequence</option>
                      <option value="TikTok Slideshow">TikTok Slideshow</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      عدد السلايدز المترابطة
                    </label>
                    <select
                      value={slideCount}
                      onChange={(e) => setSlideCount(Number(e.target.value))}
                      className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-xs text-brand-dark focus:outline-none focus:border-brand-primary transition-all"
                    >
                      <option value={3}>3 سلايدز</option>
                      <option value={5}>5 سلايدز</option>
                      <option value={7}>7 سلايدز</option>
                    </select>
                  </div>
                </div>

                {/* Product Catalog Picker Grid */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-xs font-bold text-brand-dark">
                    <span>اختر صور المنتجات المطلوبة بالسلسلة ({selectedCarouselProducts.length})</span>
                    <span className="text-gray-400 font-normal">انقر لتحديد المنتج</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 max-h-56 overflow-y-auto p-1 custom-scrollbar">
                    {products.map((p) => {
                      const isSelected = selectedCarouselProducts.some((item) => item.id === p.id);
                      return (
                        <div
                          key={p.id}
                          onClick={() => {
                            if (isSelected) {
                              setSelectedCarouselProducts((prev) => prev.filter((item) => item.id !== p.id));
                            } else {
                              setSelectedCarouselProducts((prev) => [...prev, p]);
                            }
                          }}
                          className={`relative rounded-2xl overflow-hidden border-2 transition-all cursor-pointer aspect-square bg-gray-100 group ${
                            isSelected ? "border-brand-primary shadow-md ring-2 ring-brand-primary/20" : "border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          <img
                            src={p.image_main || "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=200&q=80"}
                            alt={p.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-2 flex flex-col justify-end">
                            <p className="text-[10px] text-white font-bold truncate">{p.title}</p>
                          </div>
                          {isSelected && (
                            <div className="absolute top-2 left-2 bg-brand-primary text-white w-5 h-5 rounded-full flex items-center justify-center shadow">
                              <Check className="w-3 h-3" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Generate Button */}
                <button
                  onClick={handleGenerateCarousel}
                  disabled={isGeneratingCarousel}
                  className="w-full bg-brand-primary text-white hover:bg-brand-primary/90 py-4 rounded-2xl font-bold text-xs uppercase flex items-center justify-center gap-2 transition-all shadow-lg shadow-brand-primary/30 disabled:opacity-50"
                >
                  {isGeneratingCarousel ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري ترتيب وتوليد السلسلة المترابطة...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>إنشاء السلسلة التسويقية والمتناسقة الآن</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Interactive Preview Studio (Carousel View) */}
            <div className="lg:col-span-7 bg-gray-900 border border-gray-800 rounded-3xl p-6 text-white space-y-6 shadow-xl flex flex-col justify-between min-h-[600px]">
              {generatedCarousel ? (
                <>
                  {/* Top Bar info */}
                  <div className="flex items-center justify-between border-b border-gray-800 pb-4">
                    <div>
                      <span className="text-[10px] font-bold text-brand-primary uppercase tracking-widest block">
                        معاينة السلسلة التفاعلية • {targetPlatform}
                      </span>
                      <h3 className="text-lg font-black text-white">{generatedCarousel.title}</h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleSaveCampaign}
                        className="bg-brand-primary/20 hover:bg-brand-primary text-brand-primary hover:text-white px-4 py-2 rounded-xl text-xs font-bold transition-all border border-brand-primary/30 flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>حفظ للحملات</span>
                      </button>
                    </div>
                  </div>

                  {/* Active Slide Display with Product Visual Studio */}
                  {generatedCarousel.slides[activeSlideIndex] && (() => {
                    const currentSlide = generatedCarousel.slides[activeSlideIndex];
                    const currentStyle = slideStyles[currentSlide.slideNumber] || {
                      filter: "cinematic",
                      background: "bg-gray-950",
                      layout: "overlay",
                      textAlignment: "center",
                      showProduct: true,
                      productScale: 1.0,
                      brightness: 90,
                      contrast: 110,
                      customImageUrl: currentSlide.imageUrl || ""
                    };

                    const getFilterClass = (filterName: string) => {
                      switch (filterName) {
                        case "none": return "";
                        case "cinematic": return "brightness-[90%] contrast-[110%] saturate-[105%]";
                        case "noir": return "grayscale brightness-[85%] contrast-[120%]";
                        case "warm": return "sepia-[30%] saturate-[140%] contrast-[105%]";
                        case "neon": return "saturate-[180%] hue-rotate-[15deg] contrast-[115%]";
                        case "poster": return "contrast-[135%] saturate-[125%] brightness-[95%]";
                        default: return "";
                      }
                    };

                    // Function to update current slide style state safely
                    const updateCurrentStyle = (updates: Partial<typeof currentStyle>) => {
                      setSlideStyles(prev => ({
                        ...prev,
                        [currentSlide.slideNumber]: {
                          ...prev[currentSlide.slideNumber],
                          ...updates
                        }
                      }));
                    };

                    return (
                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start flex-1 py-4">
                        {/* Column 1: Image Studio & Mockup (Col span 6) */}
                        <div className="xl:col-span-6 space-y-4">
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                            🎨 استوديو التصميم البصري للمنتجات
                          </span>

                          <div className={`relative rounded-3xl overflow-hidden ${currentStyle.background} border border-gray-800 aspect-square shadow-2xl group flex flex-col justify-between transition-all duration-300`}>
                            {currentStyle.layout === "overlay" && (
                              <>
                                {currentStyle.showProduct && (
                                  <img
                                    src={currentStyle.customImageUrl || currentSlide.imageUrl}
                                    alt="Slide Visual"
                                    referrerPolicy="no-referrer"
                                    className={`absolute inset-0 w-full h-full object-cover transition-transform duration-300 ${getFilterClass(currentStyle.filter)}`}
                                    style={{ transform: `scale(${currentStyle.productScale})` }}
                                  />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-6 flex flex-col justify-between pointer-events-none">
                                  <div className="flex items-center justify-between">
                                    <span className="bg-brand-primary/90 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
                                      الشريحة {activeSlideIndex + 1} من {generatedCarousel.slides.length}
                                    </span>
                                    <span className="text-[11px] font-black text-white/80 uppercase tracking-widest">
                                      CUTSCENE
                                    </span>
                                  </div>

                                  <div className={`space-y-1.5 text-${currentStyle.textAlignment === 'center' ? 'center' : currentStyle.textAlignment === 'left' ? 'left' : 'right'}`}>
                                    <h4 className="text-xl font-black text-white drop-shadow-md leading-tight">
                                      {currentSlide.headline}
                                    </h4>
                                    <p className="text-xs text-gray-300 drop-shadow">
                                      {currentSlide.subhead}
                                    </p>
                                  </div>
                                </div>
                              </>
                            )}

                            {currentStyle.layout === "overlay-top" && (
                              <>
                                {currentStyle.showProduct && (
                                  <img
                                    src={currentStyle.customImageUrl || currentSlide.imageUrl}
                                    alt="Slide Visual"
                                    referrerPolicy="no-referrer"
                                    className={`absolute inset-0 w-full h-full object-cover transition-transform duration-300 ${getFilterClass(currentStyle.filter)}`}
                                    style={{ transform: `scale(${currentStyle.productScale})` }}
                                  />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-b from-black/95 via-black/45 to-transparent p-6 flex flex-col justify-between pointer-events-none">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="bg-brand-primary/90 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
                                      الشريحة {activeSlideIndex + 1} من {generatedCarousel.slides.length}
                                    </span>
                                    <span className="text-[11px] font-black text-white/80 uppercase tracking-widest">
                                      CUTSCENE
                                    </span>
                                  </div>

                                  <div className={`space-y-1.5 text-${currentStyle.textAlignment === 'center' ? 'center' : currentStyle.textAlignment === 'left' ? 'left' : 'right'}`}>
                                    <h4 className="text-xl font-black text-white drop-shadow-md leading-tight">
                                      {currentSlide.headline}
                                    </h4>
                                    <p className="text-xs text-gray-300 drop-shadow">
                                      {currentSlide.subhead}
                                    </p>
                                  </div>
                                </div>
                              </>
                            )}

                            {currentStyle.layout === "split" && (
                              <div className="flex h-full w-full">
                                {/* Text Half */}
                                <div className="w-1/2 p-5 flex flex-col justify-between z-10 bg-black/30 backdrop-blur-sm">
                                  <div className="flex items-center justify-between">
                                    <span className="bg-brand-primary/90 text-white text-[9px] font-black px-2 py-0.5 rounded-full uppercase">
                                      {activeSlideIndex + 1} / {generatedCarousel.slides.length}
                                    </span>
                                    <span className="text-[10px] font-black text-white/60">
                                      CUTSCENE
                                    </span>
                                  </div>
                                  <div className={`space-y-1.5 my-auto text-${currentStyle.textAlignment}`}>
                                    <h4 className="text-base font-black text-white leading-tight">
                                      {currentSlide.headline}
                                    </h4>
                                    <p className="text-[11px] text-gray-300">
                                      {currentSlide.subhead}
                                    </p>
                                  </div>
                                </div>

                                {/* Image Half */}
                                <div className="w-1/2 h-full relative overflow-hidden bg-black/40 border-r border-gray-800">
                                  {currentStyle.showProduct && (
                                    <img
                                      src={currentStyle.customImageUrl || currentSlide.imageUrl}
                                      alt="Slide Visual"
                                      referrerPolicy="no-referrer"
                                      className={`w-full h-full object-cover ${getFilterClass(currentStyle.filter)}`}
                                      style={{ transform: `scale(${currentStyle.productScale})` }}
                                    />
                                  )}
                                </div>
                              </div>
                            )}

                            {currentStyle.layout === "compact" && (
                              <div className="p-6 h-full w-full flex flex-col justify-between items-center text-center">
                                <div className="w-full flex items-center justify-between">
                                  <span className="bg-brand-primary/90 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider">
                                    الشريحة {activeSlideIndex + 1} من {generatedCarousel.slides.length}
                                  </span>
                                  <span className="text-[11px] font-black text-white/80 uppercase tracking-widest">
                                    CUTSCENE
                                  </span>
                                </div>

                                <div className="flex flex-col items-center gap-3 my-auto w-full">
                                  {currentStyle.showProduct && (
                                    <div className="w-32 h-32 rounded-2xl overflow-hidden border-2 border-brand-primary/40 shadow-xl bg-black/20">
                                      <img
                                        src={currentStyle.customImageUrl || currentSlide.imageUrl}
                                        alt="Slide Visual"
                                        referrerPolicy="no-referrer"
                                        className={`w-full h-full object-cover ${getFilterClass(currentStyle.filter)}`}
                                        style={{ transform: `scale(${currentStyle.productScale})` }}
                                      />
                                    </div>
                                  )}
                                  <div className="space-y-1">
                                    <h4 className="text-lg font-black text-white leading-tight">
                                      {currentSlide.headline}
                                    </h4>
                                    <p className="text-xs text-gray-300">
                                      {currentSlide.subhead}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Regenerate AI Image Button / Overlaid Control */}
                            <button
                              onClick={() => handleGenerateSlideImage(activeSlideIndex)}
                              disabled={currentSlide.isGeneratingImage}
                              className="absolute top-4 left-4 bg-black/70 hover:bg-brand-primary text-white p-2 rounded-2xl backdrop-blur-md border border-white/10 transition-all opacity-0 group-hover:opacity-100 flex items-center gap-1.5 text-[10px] font-bold"
                            >
                              {currentSlide.isGeneratingImage ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <>
                                  <Sparkles className="w-3.5 h-3.5 text-brand-primary group-hover:text-white" />
                                  <span>توليد ذكي بديل</span>
                                </>
                              )}
                            </button>
                          </div>

                          {/* Quick Customize Slate Under Mockup */}
                          <div className="bg-gray-800/50 p-4 rounded-2xl border border-gray-700/40 space-y-3">
                            {/* Line 1: Background & Filter */}
                            <div className="grid grid-cols-2 gap-3 text-xs">
                              <div>
                                <label className="block text-gray-400 font-bold mb-1">الخلفية السينمائية</label>
                                <select
                                  value={currentStyle.background}
                                  onChange={(e) => updateCurrentStyle({ background: e.target.value as any })}
                                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-2.5 py-1.5 text-white text-[11px] focus:outline-none focus:border-brand-primary"
                                >
                                  <option value="bg-gray-950">أسود فحم 🖤</option>
                                  <option value="bg-slate-900">رمادي سينما 🎬</option>
                                  <option value="bg-red-950">أحمر داكن 🧛</option>
                                  <option value="bg-indigo-950">أزرق ليلي 🌌</option>
                                  <option value="bg-amber-950">ذهبي دافئ 🌅</option>
                                  <option value="bg-zinc-900">فولاذي كلاسيك 🎞️</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-gray-400 font-bold mb-1">الفلتر الفني</label>
                                <select
                                  value={currentStyle.filter}
                                  onChange={(e) => updateCurrentStyle({ filter: e.target.value as any })}
                                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-2.5 py-1.5 text-white text-[11px] focus:outline-none focus:border-brand-primary"
                                >
                                  <option value="none">بدون فلتر ⚪</option>
                                  <option value="cinematic">سينمائي ناعم 🎬</option>
                                  <option value="noir">أبيض وأسود كلاسيك 🎞️</option>
                                  <option value="warm">ألوان دافئة غنية 🌅</option>
                                  <option value="neon">نيون متوهج 🌌</option>
                                  <option value="poster">بوستر عالي التباين 🔥</option>
                                </select>
                              </div>
                            </div>

                            {/* Line 2: Layout & Alignment */}
                            <div className="grid grid-cols-2 gap-3 text-xs">
                              <div>
                                <label className="block text-gray-400 font-bold mb-1">صيغة التخطيط</label>
                                <select
                                  value={currentStyle.layout}
                                  onChange={(e) => updateCurrentStyle({ layout: e.target.value as any })}
                                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-2.5 py-1.5 text-white text-[11px] focus:outline-none focus:border-brand-primary"
                                >
                                  <option value="overlay">نص بالأسفل (كامل) 🔽</option>
                                  <option value="overlay-top">نص بالأعلى (كامل) 🔼</option>
                                  <option value="split">شاشة منقسمة (نصفين) 🌓</option>
                                  <option value="compact">منتج عائم بالوسط 🎯</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-gray-400 font-bold mb-1">محاذاة النص</label>
                                <div className="flex gap-1">
                                  {(["right", "center", "left"] as const).map((align) => (
                                    <button
                                      key={align}
                                      onClick={() => updateCurrentStyle({ textAlignment: align })}
                                      className={`flex-1 py-1 px-2 rounded-lg border text-[10px] font-bold transition-all ${
                                        currentStyle.textAlignment === align
                                          ? "bg-brand-primary border-brand-primary text-white"
                                          : "bg-gray-900 border-gray-700 text-gray-300 hover:bg-gray-800"
                                      }`}
                                    >
                                      {align === "right" ? "يمين" : align === "center" ? "وسط" : "يسار"}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {/* Slider: Product Scale & Visibility Toggle */}
                            <div className="flex items-center justify-between pt-1 border-t border-gray-700/50 text-[11px]">
                              <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={currentStyle.showProduct}
                                  onChange={(e) => updateCurrentStyle({ showProduct: e.target.checked })}
                                  className="rounded border-gray-700 bg-gray-900 text-brand-primary focus:ring-brand-primary h-3.5 w-3.5"
                                />
                                <span>إظهار صورة المنتج بالشريحة</span>
                              </label>

                              {currentStyle.showProduct && (
                                <div className="flex items-center gap-2">
                                  <span className="text-gray-400">حجم الصورة:</span>
                                  <input
                                    type="range"
                                    min="0.8"
                                    max="1.8"
                                    step="0.05"
                                    value={currentStyle.productScale}
                                    onChange={(e) => updateCurrentStyle({ productScale: parseFloat(e.target.value) })}
                                    className="w-24 accent-brand-primary h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                                  />
                                  <span className="text-brand-primary font-bold">{Math.round(currentStyle.productScale * 100)}%</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Column 2: Slide Narrative, Swapper & Unified Presets (Col span 6) */}
                        <div className="xl:col-span-6 space-y-4 text-xs">
                          {/* Title & Copy Editors */}
                          <div className="bg-gray-800/60 p-4 rounded-2xl border border-gray-700/50 space-y-3">
                            <span className="text-[10px] text-brand-primary font-bold uppercase tracking-wider block">
                              📝 محرر نصوص الشريحة (لتعديل نصوص المعاينة مباشرة)
                            </span>
                            
                            <div className="space-y-2">
                              <div>
                                <label className="block text-gray-400 text-[10px] mb-1 font-bold">العنوان العريض (Headline)</label>
                                <input
                                  type="text"
                                  value={currentSlide.headline}
                                  onChange={(e) => {
                                    const updated = [...generatedCarousel.slides];
                                    updated[activeSlideIndex].headline = e.target.value;
                                    setGeneratedCarousel({ ...generatedCarousel, slides: updated });
                                  }}
                                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-brand-primary transition-all font-bold"
                                />
                              </div>

                              <div>
                                <label className="block text-gray-400 text-[10px] mb-1 font-bold">العنوان الفرعي (Subhead)</label>
                                <input
                                  type="text"
                                  value={currentSlide.subhead}
                                  onChange={(e) => {
                                    const updated = [...generatedCarousel.slides];
                                    updated[activeSlideIndex].subhead = e.target.value;
                                    setGeneratedCarousel({ ...generatedCarousel, slides: updated });
                                  }}
                                  className="w-full bg-gray-900 border border-gray-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-brand-primary transition-all"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Product Image Swapper */}
                          <div className="bg-gray-800/40 p-4 rounded-2xl border border-gray-700/30 space-y-2.5">
                            <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider block">
                              🔄 مبدّل صور المنتجات (انقر لتطبيق صورة منتج آخر فوراً على هذه الشريحة)
                            </span>
                            <p className="text-[10px] text-gray-400">
                              يمكنك سحب أي من صور المنتجات التي حددتها للحملة واستبدال الخلفية الحالية بها لترتيب السلسلة:
                            </p>
                            
                            <div className="flex gap-2 overflow-x-auto pb-1.5 custom-scrollbar">
                              {selectedCarouselProducts.map((p) => (
                                <button
                                  key={p.id}
                                  onClick={() => {
                                    updateCurrentStyle({ customImageUrl: p.image_main });
                                    toast.success(`تم تبديل صورة الشريحة بصورة: ${p.title} 📸`);
                                  }}
                                  className={`relative w-12 h-12 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-all ${
                                    currentStyle.customImageUrl === p.image_main
                                      ? "border-brand-primary scale-110 shadow"
                                      : "border-gray-700 hover:border-gray-500"
                                  }`}
                                  title={p.title}
                                >
                                  <img
                                    src={p.image_main}
                                    alt={p.title}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Slide Narrative & Objectives */}
                          <div className="bg-gray-800/40 p-4 rounded-2xl border border-gray-700/30 space-y-1.5">
                            <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider block">
                              🎯 الهدف والتسلسل الروائي لهذه الشريحة
                            </span>
                            <h5 className="font-bold text-white text-xs flex items-center gap-1">
                              <span>شريحة:</span>
                              <span className="text-brand-primary">{currentSlide.slideTitle}</span>
                            </h5>
                            <p className="text-gray-300 leading-relaxed text-[11px]">
                              {currentSlide.caption}
                            </p>
                          </div>

                          {/* Unified Theme Presets Panel */}
                          <div className="bg-brand-primary/10 border border-brand-primary/20 p-4 rounded-2xl space-y-2.5">
                            <div className="flex items-center gap-1.5 text-brand-primary font-bold">
                              <Layers className="w-4 h-4" />
                              <span className="text-xs">تطبيق سمة موحدة على كامل السلسلة (لتناسق رهيب)</span>
                            </div>
                            <p className="text-[11px] text-gray-400 leading-normal">
                              كل صورة يجب أن تمشي مع التي قبلها بشكل متناسق. انقر لتطبيق فلتر وخلفية متناسقة وموحدة على كل السلايدز بضغطة واحدة:
                            </p>
                            
                            <div className="grid grid-cols-2 gap-2 text-[10px] font-bold">
                              <button
                                onClick={() => applyPresetToAll('cinematic')}
                                className="bg-gray-900 border border-gray-700 hover:border-brand-primary text-gray-200 p-2 rounded-xl transition-all flex items-center justify-center gap-1"
                              >
                                <span>🎬 سينمائي معتم</span>
                              </button>
                              <button
                                onClick={() => applyPresetToAll('cyberpunk')}
                                className="bg-gray-900 border border-gray-700 hover:border-brand-primary text-gray-200 p-2 rounded-xl transition-all flex items-center justify-center gap-1"
                              >
                                <span>🌌 نيون متوهج</span>
                              </button>
                              <button
                                onClick={() => applyPresetToAll('retro')}
                                className="bg-gray-900 border border-gray-700 hover:border-brand-primary text-gray-200 p-2 rounded-xl transition-all flex items-center justify-center gap-1"
                              >
                                <span>🌅 ألوان دافئة</span>
                              </button>
                              <button
                                onClick={() => applyPresetToAll('classic')}
                                className="bg-gray-900 border border-gray-700 hover:border-brand-primary text-gray-200 p-2 rounded-xl transition-all flex items-center justify-center gap-1"
                              >
                                <span>🎞️ أبيض وأسود</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Carousel Pagination & Slider Controls */}
                  <div className="pt-4 border-t border-gray-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setActiveSlideIndex((prev) => Math.max(0, prev - 1))}
                        disabled={activeSlideIndex === 0}
                        className="bg-gray-800 hover:bg-gray-700 disabled:opacity-30 p-3 rounded-2xl text-white transition-all"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      <div className="flex items-center gap-1.5 px-3">
                        {generatedCarousel.slides.map((_, idx) => (
                          <button
                            key={idx}
                            onClick={() => setActiveSlideIndex(idx)}
                            className={`h-2.5 rounded-full transition-all ${
                              activeSlideIndex === idx ? "w-8 bg-brand-primary" : "w-2.5 bg-gray-700 hover:bg-gray-600"
                            }`}
                          />
                        ))}
                      </div>

                      <button
                        onClick={() => setActiveSlideIndex((prev) => Math.min(generatedCarousel.slides.length - 1, prev + 1))}
                        disabled={activeSlideIndex === generatedCarousel.slides.length - 1}
                        className="bg-gray-800 hover:bg-gray-700 disabled:opacity-30 p-3 rounded-2xl text-white transition-all"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    </div>

                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(generatedCarousel.mainCaption);
                        toast.success("تم نسخ الكابشن الشامل للمنشور! 📋");
                      }}
                      className="bg-gray-800 hover:bg-gray-700 text-white px-4 py-2.5 rounded-2xl text-xs font-bold transition-all flex items-center gap-2"
                    >
                      <Copy className="w-4 h-4" />
                      <span>نسخ كابشن المنشور</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-24 text-center space-y-4 my-auto">
                  <div className="w-16 h-16 rounded-full bg-brand-primary/10 border border-brand-primary/20 flex items-center justify-center text-brand-primary">
                    <Layers className="w-8 h-8" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-white">لم يتم إنشاء سلسلة بعد</h3>
                    <p className="text-xs text-gray-400 max-w-sm">
                      اختر المنتجات واضغط على "إنشاء السلسلة التسويقية والمتناسقة الآن" لرؤية السلايدات والمرئيات هنا بشكل تفاعلي.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

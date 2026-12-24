import { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { apiFetch } from "../lib/api";
import { 
  HelpCircle, 
  Send, 
  CheckCircle, 
  AlertCircle, 
  Loader2, 
  Camera, 
  Phone, 
  User, 
  MessageSquare,
  Sparkles,
  RefreshCw,
  Clock
} from "lucide-react";

export function About() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto py-12 px-4 space-y-8">
      <h1 className="font-brand text-4xl font-black uppercase tracking-tighter text-brand-dark italic">About Us</h1>
      <p className="text-brand-dark/70 leading-relaxed">
        Welcome to Cutscene. We are passionate about bringing the magic of cinema into your everyday life through high-quality, curated merchandise. Our team of cinephiles works tirelessly to source the best apparel, accessories, and collectibles inspired by your favorite films.
      </p>
    </motion.div>
  );
}

export function Contact() {
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    type: "استفسار عن المقاسات أو المنتجات",
    message: ""
  });

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState("");
  const [ticketDetails, setTicketDetails] = useState<any>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMessage("حجم الصورة يجب أن يكون أقل من 5 ميجابايت.");
        setSubmitStatus('error');
        return;
      }
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const validatePhone = (num: string) => {
    // Validate Egyptian mobile numbers (e.g., 010..., 011..., 012..., 015...)
    const reg = /^01[0125][0-9]{8}$/;
    return reg.test(num.trim());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSubmitStatus('idle');

    if (!formData.name.trim()) {
      setErrorMessage("من فضلك أدخل الإسم بالكامل.");
      setSubmitStatus('error');
      return;
    }

    if (!formData.phone.trim() || !validatePhone(formData.phone)) {
      setErrorMessage("رقم الهاتف غير صحيح. يجب أن يكون رقم مصري مكون من 11 رقم ويبدأ بـ 010، 011، 012 أو 015.");
      setSubmitStatus('error');
      return;
    }

    if (!formData.message.trim()) {
      setErrorMessage("من فضلك اكتب تفاصيل رسالتك أو المشكلة.");
      setSubmitStatus('error');
      return;
    }

    setIsSubmitting(true);
    let uploadedImageUrl = "";

    try {
      // 1. Upload file if present
      if (imageFile) {
        setUploadProgress(true);
        const uploadForm = new FormData();
        uploadForm.append("image", imageFile);

        const baseUrl = window.location.hostname.includes('github.io') ? "https://Yossamr.github.io/cutscene-store" : "";
        const uploadRes = await fetch(`${baseUrl}/api/support/upload`, {
          method: "POST",
          body: uploadForm
        });

        if (!uploadRes.ok) {
          throw new Error("فشل رفع المرفق. حاول مجدداً بدون صورة.");
        }

        const uploadData = await uploadRes.json();
        uploadedImageUrl = uploadData.url;
        setUploadProgress(false);
      }

      // 2. Create support ticket
      const ticketRes = await apiFetch("/api/support", {
        method: "POST",
        body: {
          ...formData,
          imageUrl: uploadedImageUrl
        }
      });

      if (ticketRes.success) {
        setTicketDetails({
          id: ticketRes.ticketId,
          analysis: ticketRes.aiAnalysis
        });
        setSubmitStatus('success');
        // Reset form
        setFormData({
          name: "",
          phone: "",
          type: "استفسار عن المقاسات أو المنتجات",
          message: ""
        });
        setImageFile(null);
        setImagePreview(null);
      } else {
        throw new Error(ticketRes.message || "حدث خطأ ما أثناء إرسال تذكرتك.");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "حدث خطأ في الاتصال بالخادم. من فضلك حاول لاحقاً.");
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
      setUploadProgress(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }} 
      animate={{ opacity: 1, y: 0 }} 
      transition={{ duration: 0.4 }}
      className="max-w-4xl mx-auto py-12 px-4 md:px-8 space-y-10"
      id="contact-portal"
    >
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center p-3 rounded-full bg-brand-light text-brand-dark/90 mb-2">
          <HelpCircle className="w-8 h-8" />
        </div>
        <h1 className="font-brand text-4xl md:text-5xl font-black uppercase tracking-tighter text-brand-dark italic">
          مركز الدعم والمساعدة
        </h1>
        <p className="text-brand-dark/60 max-w-xl mx-auto font-medium text-sm md:text-base leading-relaxed">
          هل تواجه مشكلة في الطلب أو الدفع؟ أو لديك استفسار؟ اكتب لنا وسيقوم الذكاء الاصطناعي بتحليل طلبك ومساعدتك فوراً، وتنبيه الإدارة للرد عليك.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Contact Info Sidebar */}
        <div className="space-y-6 md:col-span-1">
          <div className="bg-brand-light/50 border border-brand-dark/10 rounded-2xl p-6 space-y-6">
            <h3 className="font-brand text-lg font-bold uppercase tracking-tight text-brand-dark border-b border-brand-dark/10 pb-3">
              قنوات الاتصال المباشر
            </h3>
            
            <div className="space-y-4">
              <div className="flex items-start space-x-3 space-x-reverse">
                <div className="p-2 rounded-lg bg-brand-dark text-brand-light mt-0.5">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-brand-dark">الدعم الهاتفي والواتساب</h4>
                  <p className="text-xs text-brand-dark/70 dir-ltr text-right mt-1 font-mono">01018866315</p>
                  <p className="text-[10px] text-brand-dark/50 mt-0.5">متاح طوال الـ 24 ساعة للطلبات والاستفسارات</p>
                </div>
              </div>

              <div className="flex items-start space-x-3 space-x-reverse">
                <div className="p-2 rounded-lg bg-brand-dark text-brand-light mt-0.5">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-brand-dark">ساعات العمل الرسمية</h4>
                  <p className="text-xs text-brand-dark/70 mt-1">يومياً من 10:00 صباحاً حتى 11:00 مساءً</p>
                </div>
              </div>
            </div>

            <div className="p-4 bg-brand-dark text-brand-light rounded-xl space-y-2">
              <div className="flex items-center space-x-2 space-x-reverse text-amber-400">
                <Sparkles className="w-4 h-4 fill-current animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider">تحليل ذكي فوري</span>
              </div>
              <p className="text-[11px] text-brand-light/80 leading-relaxed">
                نستخدم نموذج ذكاء اصطناعي (Gemini Model) لفهم مشكلتك فوراً، وتصنيف درجة خطورتها وتوفير الحلول المقترحة تلقائياً لتسريع استجابة الدعم لك.
              </p>
            </div>
          </div>
        </div>

        {/* Support Request Form */}
        <div className="md:col-span-2">
          <AnimatePresence mode="wait">
            {submitStatus === 'success' ? (
              <motion.div 
                key="success-card"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="bg-emerald-50 border border-emerald-200 rounded-2xl p-8 text-center space-y-6 shadow-sm"
              >
                <div className="inline-flex items-center justify-center p-4 rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle className="w-12 h-12" />
                </div>
                
                <div className="space-y-2">
                  <h2 className="text-2xl font-black text-emerald-900 font-brand">تم إرسال طلبك بنجاح!</h2>
                  <p className="text-emerald-700 font-medium text-sm">
                    تلقينا رسالتك بخصوص <b>"{ticketDetails?.analysis?.translated_summary || 'استفسارك'}"</b>.
                  </p>
                  <p className="text-xs text-emerald-600 max-w-md mx-auto leading-relaxed">
                    تم إنشاء تذكرة دعم فني برقم <code>#{ticketDetails?.id?.slice(-8).toUpperCase()}</code> وإرسال تنبيه فوري للإدارة برقم هاتفك المسجل للتواصل السريع وحل المشكلة.
                  </p>
                </div>

                {ticketDetails?.analysis?.suggested_solution_ar && (
                  <div className="p-5 bg-white border border-emerald-100 rounded-xl text-right space-y-2 max-w-lg mx-auto">
                    <div className="flex items-center space-x-2 space-x-reverse text-emerald-700">
                      <Sparkles className="w-4 h-4 fill-current" />
                      <h4 className="text-xs font-bold">الحل المقترح من الذكاء الاصطناعي:</h4>
                    </div>
                    <p className="text-xs text-emerald-900 leading-relaxed">
                      {ticketDetails.analysis.suggested_solution_ar}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setSubmitStatus('idle')}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 transition shadow-sm inline-flex items-center space-x-2 space-x-reverse"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>إرسال رسالة جديدة</span>
                </button>
              </motion.div>
            ) : (
              <motion.form 
                key="support-form"
                onSubmit={handleSubmit}
                className="bg-white border border-brand-dark/10 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm"
              >
                <h2 className="text-xl font-bold font-brand text-brand-dark uppercase tracking-tight border-b border-brand-dark/10 pb-4 flex items-center space-x-2 space-x-reverse">
                  <MessageSquare className="w-5 h-5 text-brand-dark/80" />
                  <span>تفاصيل طلب المساعدة</span>
                </h2>

                {submitStatus === 'error' && (
                  <motion.div 
                    initial={{ opacity: 0, y: -5 }} 
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs md:text-sm font-semibold flex items-start space-x-2.5 space-x-reverse"
                  >
                    <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </motion.div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Name Input */}
                  <div className="space-y-1.5 text-right">
                    <label htmlFor="name" className="text-xs font-bold text-brand-dark/80 flex items-center justify-end space-x-1.5">
                      <span>الإسم بالكامل</span>
                      <User className="w-3.5 h-3.5 text-brand-dark/60" />
                    </label>
                    <input
                      type="text"
                      id="name"
                      name="name"
                      required
                      placeholder="اكتب اسمك الثلاثي"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="w-full text-right px-4 py-3 rounded-xl border border-brand-dark/20 text-brand-dark placeholder-brand-dark/40 bg-brand-light/30 focus:bg-white focus:border-brand-dark focus:ring-1 focus:ring-brand-dark transition text-sm outline-none font-medium"
                    />
                  </div>

                  {/* Phone Input */}
                  <div className="space-y-1.5 text-right">
                    <label htmlFor="phone" className="text-xs font-bold text-brand-dark/80 flex items-center justify-end space-x-1.5">
                      <span>رقم الهاتف (الواتساب)</span>
                      <Phone className="w-3.5 h-3.5 text-brand-dark/60" />
                    </label>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      required
                      placeholder="مثال: 01012345678"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="w-full text-right px-4 py-3 rounded-xl border border-brand-dark/20 text-brand-dark placeholder-brand-dark/40 bg-brand-light/30 focus:bg-white focus:border-brand-dark focus:ring-1 focus:ring-brand-dark transition text-sm outline-none font-mono font-medium"
                    />
                  </div>
                </div>

                {/* Issue Type Selector */}
                <div className="space-y-1.5 text-right">
                  <label htmlFor="type" className="text-xs font-bold text-brand-dark/80 flex items-center justify-end space-x-1.5">
                    <span>تصنيف المشكلة / قسم المساعدة</span>
                    <HelpCircle className="w-3.5 h-3.5 text-brand-dark/60" />
                  </label>
                  <select
                    id="type"
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    className="w-full text-right px-4 py-3 rounded-xl border border-brand-dark/20 text-brand-dark bg-brand-light/30 focus:bg-white focus:border-brand-dark focus:ring-1 focus:ring-brand-dark transition text-sm outline-none font-medium appearance-none"
                    style={{ backgroundImage: "url('data:image/svg+xml;charset=UTF-8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2224%22 height=%2224%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23262626%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpolyline points=%226 9 12 15 18 9%22%3E%3C/polyline%3E%3C/svg%3E')", backgroundRepeat: "no-repeat", backgroundPosition: "left 12px center", backgroundSize: "16px" }}
                  >
                    <option value="استفسار عن المقاسات أو المنتجات">استفسار عن المقاسات أو المواد والخامات</option>
                    <option value="مشكلة في الدفع أو إتمام الطلب">مشكلة في الدفع أو إرسال الطلب (أكواد كوبونات/دفع إلكتروني)</option>
                    <option value="تتبع الطلب أو تأخر الشحن">تأخر شحن أو استفسار عن تتبع الأوردر</option>
                    <option value="مشكلة برمجية / عطل في الموقع">عطل فني في الموقع أو مشكلة في تشغيل ميزة معينة</option>
                    <option value="اقتراح أو فكرة للمتجر">اقتراح أو فكرة تصميم جديدة تود رؤيتها بالستور</option>
                    <option value="استفسار عام">استفسار عام أو موضوع آخر</option>
                  </select>
                </div>

                {/* Message TextArea */}
                <div className="space-y-1.5 text-right">
                  <label htmlFor="message" className="text-xs font-bold text-brand-dark/80 flex items-center justify-end space-x-1.5">
                    <span>تفاصيل رسالتك أو المشكلة بالتفصيل</span>
                    <MessageSquare className="w-3.5 h-3.5 text-brand-dark/60" />
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    required
                    rows={5}
                    placeholder="اكتب هنا تفاصيل المشكلة، مثلاً: كود الأوردر، المنتج، ما حدث معك بالتفصيل ليتمكن المهندس أو ممثل الدعم من فهم المشكلة..."
                    value={formData.message}
                    onChange={handleInputChange}
                    className="w-full text-right px-4 py-3 rounded-xl border border-brand-dark/20 text-brand-dark placeholder-brand-dark/40 bg-brand-light/30 focus:bg-white focus:border-brand-dark focus:ring-1 focus:ring-brand-dark transition text-sm outline-none font-medium resize-none leading-relaxed"
                  />
                </div>

                {/* Screenshot Attachment upload */}
                <div className="space-y-2 text-right">
                  <span className="text-xs font-bold text-brand-dark/80 block">إرفاق صورة أو سكرين شوت (اختياري)</span>
                  
                  <div className="flex items-center justify-end">
                    <input
                      type="file"
                      id="image"
                      ref={fileInputRef}
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    
                    {imagePreview ? (
                      <div className="relative border border-brand-dark/20 rounded-xl overflow-hidden group">
                        <img 
                          src={imagePreview} 
                          alt="Preview" 
                          referrerPolicy="no-referrer"
                          className="h-32 w-auto max-w-full object-cover rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold rounded-xl"
                        >
                          إلغاء الصورة
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center space-x-2 space-x-reverse border-2 border-dashed border-brand-dark/20 hover:border-brand-dark/60 transition px-5 py-4 rounded-xl cursor-pointer bg-brand-light/20 hover:bg-brand-light/50 text-right w-full justify-center"
                      >
                        <Camera className="w-5 h-5 text-brand-dark/60" />
                        <span className="text-xs font-bold text-brand-dark/80">انقر لرفع سكرين شوت للمشكلة أو إيصال الدفع</span>
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] text-brand-dark/50 block">الحد الأقصى لحجم الملف: 5 ميجابايت (PNG, JPG, WEBP)</span>
                </div>

                {/* Submit button */}
                <button
                  type="submit"
                  disabled={isSubmitting || uploadProgress}
                  className="w-full flex items-center justify-center space-x-2.5 space-x-reverse py-3.5 px-6 rounded-xl bg-brand-dark text-brand-light hover:bg-brand-dark/95 transition shadow-md hover:shadow-lg disabled:bg-brand-dark/40 font-black tracking-wide text-sm md:text-base uppercase"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>{uploadProgress ? "جاري رفع الصورة المرفقة..." : "جاري تحليل وحفظ تذكرتك بالذكاء الاصطناعي..."}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 md:w-5 md:h-5" />
                      <span>إرسال التذكرة للتحليل والدعم</span>
                    </>
                  )}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

export function FAQ() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto py-12 px-4 space-y-8">
      <h1 className="font-brand text-4xl font-black uppercase tracking-tighter text-brand-dark italic">FAQ</h1>
      <div className="space-y-6">
        <div>
          <h3 className="font-bold text-brand-dark">How long does shipping take?</h3>
          <p className="text-brand-dark/70 mt-2">Standard shipping usually takes 3-5 business days.</p>
        </div>
        <div>
          <h3 className="font-bold text-brand-dark">Do you ship internationally?</h3>
          <p className="text-brand-dark/70 mt-2">Yes, we ship worldwide! Shipping costs will apply and will be added at checkout.</p>
        </div>
      </div>
    </motion.div>
  );
}

export function Terms() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto py-12 px-4 space-y-8">
      <h1 className="font-brand text-4xl font-black uppercase tracking-tighter text-brand-dark italic">Terms & Conditions</h1>
      <p className="text-brand-dark/70 leading-relaxed">
        By accessing and using Cutscene, you agree to comply with our terms of service. All content, trademarks, and data on this website are the property of Cutscene.
      </p>
    </motion.div>
  );
}

export function Returns() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-3xl mx-auto py-12 px-4 space-y-8">
      <h1 className="font-brand text-4xl font-black uppercase tracking-tighter text-brand-dark italic">Return Policy</h1>
      <p className="text-brand-dark/70 leading-relaxed">
        We accept returns within 30 days of purchase. Items must be unworn, unwashed, and in their original condition with tags attached.
      </p>
    </motion.div>
  );
}

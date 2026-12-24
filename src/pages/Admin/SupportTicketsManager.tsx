import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  MessageSquare, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  Sparkles, 
  Trash2, 
  ExternalLink, 
  FileText, 
  BrainCircuit, 
  TrendingUp, 
  Heart, 
  ShoppingCart,
  Phone,
  User,
  Inbox,
  AlertCircle,
  Loader2,
  ChevronDown,
  Search,
  Check,
  RefreshCw
} from "lucide-react";
import { apiFetch } from "../../lib/api";
import toast from "react-hot-toast";

interface SupportTicket {
  id: string;
  name: string;
  phone: string;
  type: string;
  message: string;
  image_url: string | null;
  status: "pending" | "in_progress" | "resolved";
  ai_analysis: {
    priority: "high" | "medium" | "low";
    translated_summary: string;
    category: string;
    suggested_solution_ar: string;
    suggested_solution_en: string;
    sentiment: string;
  } | null;
  ai_suggested_solution: string | null;
  ai_priority: "high" | "medium" | "low" | null;
  ai_translated: string | null;
  created_at: string;
  updated_at: string;
}

export default function SupportTicketsManager() {
  const [activeTab, setActiveTab] = useState<"tickets" | "ai_insights">("tickets");
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterPriority, setFilterPriority] = useState<string>("all");

  // AI Store Insights Report states
  const [reportLoading, setReportLoading] = useState(false);
  const [reportContent, setReportContent] = useState<string | null>(null);
  const [reportRawData, setReportRawData] = useState<any>(null);

  useEffect(() => {
    fetchTickets();
  }, []);

  const fetchTickets = async () => {
    setLoadingTickets(true);
    try {
      const res = await apiFetch("/api/support/admin/tickets");
      if (res && res.tickets) {
        setTickets(res.tickets);
      }
    } catch (error) {
      console.error("Failed to fetch tickets:", error);
      toast.error("فشل تحميل تذاكر الدعم الفني");
    } finally {
      setLoadingTickets(false);
    }
  };

  const handleUpdateStatus = async (id: string, status: "pending" | "in_progress" | "resolved") => {
    try {
      const res = await apiFetch(`/api/support/admin/tickets/${id}`, {
        method: "PUT",
        body: { status }
      });
      if (res.success) {
        toast.success(`تم تحديث حالة التذكرة إلى: ${status === 'resolved' ? 'تم الحل' : status === 'in_progress' ? 'جاري المتابعة' : 'قيد الانتظار'}`);
        
        // Update local list
        setTickets(prev => prev.map(t => t.id === id ? { ...t, status } : t));
        
        // Update selected ticket details if open
        if (selectedTicket && selectedTicket.id === id) {
          setSelectedTicket(prev => prev ? { ...prev, status } : null);
        }
      }
    } catch (error) {
      console.error("Failed to update status:", error);
      toast.error("فشل تحديث حالة التذكرة");
    }
  };

  const handleDeleteTicket = async (id: string) => {
    if (!window.confirm("هل أنت متأكد من حذف هذه التذكرة نهائياً؟")) return;
    try {
      const res = await apiFetch(`/api/support/admin/tickets/${id}`, {
        method: "DELETE"
      });
      if (res.success) {
        toast.success("تم حذف التذكرة بنجاح");
        setTickets(prev => prev.filter(t => t.id !== id));
        if (selectedTicket && selectedTicket.id === id) {
          setSelectedTicket(null);
        }
      }
    } catch (error) {
      console.error("Failed to delete ticket:", error);
      toast.error("فشل حذف التذكرة");
    }
  };

  const generateAIReport = async () => {
    setReportLoading(true);
    setReportContent(null);
    try {
      const res = await apiFetch("/api/support/admin/insights");
      if (res.success) {
        setReportContent(res.report);
        setReportRawData(res.data);
        toast.success("تم توليد التقرير التحليلي بنجاح!");
      } else {
        throw new Error(res.message);
      }
    } catch (error: any) {
      console.error("Failed to generate AI report:", error);
      toast.error("فشل توليد التقرير: " + error.message);
    } finally {
      setReportLoading(false);
    }
  };

  // Filters and search logic
  const filteredTickets = tickets.filter(ticket => {
    const matchesSearch = 
      ticket.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ticket.phone.includes(searchTerm) ||
      ticket.message.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = filterType === "all" || ticket.type === filterType;
    const matchesPriority = filterPriority === "all" || ticket.ai_priority === filterPriority;

    return matchesSearch && matchesType && matchesPriority;
  });

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Title & Stats Ribbon */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-5">
        <div>
          <div className="flex items-center gap-2 justify-end">
            <Sparkles className="w-5 h-5 text-brand-primary animate-pulse" />
            <h1 className="text-3xl font-black tracking-tight font-brand text-brand-dark">الدعم الفني والتحليلات الذكية</h1>
          </div>
          <p className="text-xs text-brand-dark/60 mt-1">
            إدارة تذاكر الدعم والشكاوى المقروءة والمترجمة بذكاء Gemini AI، واستخلاص تقارير حركة الزوار والمبيعات.
          </p>
        </div>

        {/* Tab Selection */}
        <div className="flex bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab("tickets")}
            className={`px-5 py-2 rounded-lg text-xs font-bold uppercase transition ${
              activeTab === "tickets" 
                ? "bg-white text-brand-dark shadow-sm" 
                : "text-brand-dark/50 hover:text-brand-dark"
            }`}
          >
            تذاكر الدعم والشكاوى ({tickets.length})
          </button>
          <button
            onClick={() => setActiveTab("ai_insights")}
            className={`px-5 py-2 rounded-lg text-xs font-bold uppercase transition flex items-center gap-2 ${
              activeTab === "ai_insights" 
                ? "bg-white text-brand-dark shadow-sm" 
                : "text-brand-dark/50 hover:text-brand-dark"
            }`}
          >
            <BrainCircuit className="w-4 h-4 text-brand-primary" />
            مستشار المتجر الذكي (Insights)
          </button>
        </div>
      </div>

      {activeTab === "tickets" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Tickets Sidebar List */}
          <div className="lg:col-span-1 border border-gray-200 rounded-2xl p-4 bg-gray-50/50 space-y-4 h-[calc(100vh-220px)] overflow-y-auto">
            <h3 className="font-bold text-sm text-brand-dark flex items-center gap-2 justify-start border-b border-gray-200 pb-3">
              <MessageSquare className="w-4 h-4 text-brand-dark" />
              تذاكر العملاء الواردة
            </h3>

            {/* Filters */}
            <div className="space-y-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="ابحث بالإسم، رقم الهاتف أو الرسالة..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full text-right pr-9 pl-3 py-2 border border-gray-200 rounded-xl text-xs bg-white focus:border-brand-primary focus:outline-none"
                />
                <Search className="w-4 h-4 text-gray-400 absolute right-3 top-2.5" />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={filterPriority}
                  onChange={(e) => setFilterPriority(e.target.value)}
                  className="w-full text-right px-2 py-1.5 border border-gray-200 rounded-xl text-[10px] bg-white focus:outline-none"
                >
                  <option value="all">كل الأولويات</option>
                  <option value="high">🔴 عاجل جداً</option>
                  <option value="medium">🟡 متوسطة</option>
                  <option value="low">🟢 منخفضة</option>
                </select>

                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="w-full text-right px-2 py-1.5 border border-gray-200 rounded-xl text-[10px] bg-white focus:outline-none"
                >
                  <option value="all">كل الأقسام</option>
                  <option value="استفسار عن المقاسات أو المنتجات">استفسار المقاسات</option>
                  <option value="مشكلة في الدفع أو إتمام الطلب">مشاكل الدفع</option>
                  <option value="تتبع الطلب أو تأخر الشحن">تأخر الشحن</option>
                  <option value="مشكلة برمجية / عطل في الموقع">عطل فني</option>
                  <option value="اقتراح أو فكرة للمتجر">اقتراحات</option>
                </select>
              </div>
            </div>

            {/* List */}
            {loadingTickets ? (
              <div className="flex flex-col items-center justify-center py-20 text-brand-dark/40">
                <Loader2 className="w-8 h-8 animate-spin" />
                <span className="text-xs font-bold mt-2">جاري تحميل التذاكر...</span>
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-gray-400 text-center space-y-2">
                <Inbox className="w-10 h-10" />
                <p className="text-xs font-bold">لا يوجد تذاكر مطابقة للبحث حالياً</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredTickets.map(ticket => {
                  const priorityColor = 
                    ticket.ai_priority === 'high' ? 'border-r-4 border-rose-500 bg-rose-50/20' :
                    ticket.ai_priority === 'medium' ? 'border-r-4 border-amber-500 bg-amber-50/20' :
                    'border-r-4 border-emerald-500 bg-emerald-50/20';

                  const statusBadge = 
                    ticket.status === 'resolved' ? 'bg-emerald-100 text-emerald-800' :
                    ticket.status === 'in_progress' ? 'bg-amber-100 text-amber-800' :
                    'bg-rose-100 text-rose-800';

                  const statusAr = 
                    ticket.status === 'resolved' ? 'تم الحل' :
                    ticket.status === 'in_progress' ? 'متابعة' :
                    'جديد';

                  return (
                    <div
                      key={ticket.id}
                      onClick={() => setSelectedTicket(ticket)}
                      className={`p-3 border border-gray-100 rounded-xl cursor-pointer hover:border-gray-300 transition-all text-right space-y-2 ${priorityColor} ${
                        selectedTicket?.id === ticket.id ? 'ring-2 ring-brand-primary bg-white' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-gray-400 font-mono">
                          {new Date(ticket.created_at).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${statusBadge}`}>
                            {statusAr}
                          </span>
                          {ticket.ai_priority === 'high' && (
                            <span className="animate-pulse flex h-2 w-2 rounded-full bg-rose-500"></span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-0.5">
                        <h4 className="font-bold text-xs text-brand-dark truncate">{ticket.name}</h4>
                        <p className="text-[10px] text-brand-dark/50 truncate">{ticket.type}</p>
                      </div>

                      <p className="text-[11px] text-brand-dark/75 line-clamp-2 leading-relaxed bg-gray-50 p-1.5 rounded-lg">
                        {ticket.message}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ticket Details View */}
          <div className="lg:col-span-2">
            {selectedTicket ? (
              <div className="border border-gray-200 rounded-2xl p-6 bg-white space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-4">
                  {/* Client name and Phone */}
                  <div>
                    <h2 className="text-xl font-bold text-brand-dark flex items-center gap-2">
                      {selectedTicket.name}
                      <span className="text-xs font-mono text-gray-400">
                        (#{selectedTicket.id.slice(-8).toUpperCase()})
                      </span>
                    </h2>
                    
                    <div className="flex items-center gap-4 mt-2 justify-start">
                      <a 
                        href={`https://wa.me/20${selectedTicket.phone.startsWith('0') ? selectedTicket.phone.substring(1) : selectedTicket.phone}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-emerald-600 hover:underline flex items-center gap-1"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        رقم الهاتف: {selectedTicket.phone} (واتساب)
                      </a>
                    </div>
                  </div>

                  {/* Actions & Status Dropdown */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDeleteTicket(selectedTicket.id)}
                      className="p-2 border border-rose-200 text-rose-500 hover:bg-rose-50 rounded-xl transition"
                      title="حذف التذكرة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-brand-dark/60 font-bold">الحالة:</span>
                      <select
                        value={selectedTicket.status}
                        onChange={(e) => handleUpdateStatus(selectedTicket.id, e.target.value as any)}
                        className="px-3 py-1.5 border border-gray-200 rounded-xl text-xs font-bold focus:outline-none"
                      >
                        <option value="pending">🔴 قيد الانتظار (جديد)</option>
                        <option value="in_progress">🟡 جاري المتابعة</option>
                        <option value="resolved">🟢 تم الحل</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Left Column: Details & Complaint message */}
                  <div className="md:col-span-2 space-y-4">
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-gray-400 uppercase">قسم المساعدة:</span>
                      <p className="text-sm font-bold text-brand-dark">{selectedTicket.type}</p>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-gray-400 uppercase">نص الشكوى أو الرسالة:</span>
                      <div className="p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm leading-relaxed text-brand-dark">
                        {selectedTicket.message}
                      </div>
                    </div>

                    {selectedTicket.image_url && (
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold text-gray-400 uppercase block">المرفقات (سكرين شوت):</span>
                        <a 
                          href={selectedTicket.image_url} 
                          target="_blank" 
                          rel="noreferrer"
                          className="inline-block relative border border-gray-100 rounded-xl overflow-hidden group hover:shadow-md transition"
                        >
                          <img 
                            src={selectedTicket.image_url} 
                            alt="Attachment" 
                            referrerPolicy="no-referrer"
                            className="max-h-60 w-auto object-contain rounded-xl"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-bold gap-1">
                            <ExternalLink className="w-3.5 h-3.5" />
                            فتح بالحجم الكامل
                          </div>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Right Column: AI Analysis Panel */}
                  <div className="md:col-span-1 space-y-4">
                    <div className="bg-brand-light/30 border border-brand-dark/5 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center gap-2 justify-start border-b border-brand-dark/10 pb-3 text-brand-primary">
                        <BrainCircuit className="w-5 h-5 animate-pulse" />
                        <h4 className="font-bold text-xs uppercase tracking-wider">تحليلات الذكاء الاصطناعي</h4>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div className="flex justify-between items-center border-b border-brand-dark/5 pb-2">
                          <span className="text-gray-400">الأولوية المقدرة:</span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                            selectedTicket.ai_priority === 'high' ? 'bg-rose-100 text-rose-800' :
                            selectedTicket.ai_priority === 'medium' ? 'bg-amber-100 text-amber-800' :
                            'bg-emerald-100 text-emerald-800'
                          }`}>
                            {selectedTicket.ai_priority === 'high' ? '🔴 عاجل جداً' :
                             selectedTicket.ai_priority === 'medium' ? '🟡 متوسطة' :
                             '🟢 منخفضة'}
                          </span>
                        </div>

                        {selectedTicket.ai_analysis && (
                          <>
                            <div className="flex justify-between items-center border-b border-brand-dark/5 pb-2">
                              <span className="text-gray-400">مزاج العميل:</span>
                              <span className="font-bold text-brand-dark">
                                {selectedTicket.ai_analysis.sentiment === 'angry' ? '😡 غاضب ومستاء' :
                                 selectedTicket.ai_analysis.sentiment === 'happy' ? '😊 سعيد وراضي' :
                                 '😐 محايد'}
                              </span>
                            </div>

                            <div className="flex justify-between items-center border-b border-brand-dark/5 pb-2">
                              <span className="text-gray-400">التصنيف الفني:</span>
                              <code className="bg-gray-100 px-1.5 py-0.5 rounded text-[10px] font-bold text-brand-dark/70">
                                {selectedTicket.ai_analysis.category}
                              </code>
                            </div>
                          </>
                        )}
                      </div>

                      {/* AI Translation/Summary */}
                      {selectedTicket.ai_translated && (
                        <div className="space-y-1 text-xs">
                          <span className="text-gray-400 block font-bold">الملخص والترجمة الفصحى:</span>
                          <p className="text-brand-dark bg-white border border-gray-100 p-3 rounded-xl leading-relaxed text-[11px] font-medium shadow-sm">
                            {selectedTicket.ai_translated}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* AI Solution Suggested Panel */}
                {selectedTicket.ai_suggested_solution && (
                  <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center gap-2 justify-start text-emerald-700">
                      <Sparkles className="w-5 h-5 fill-current animate-bounce" />
                      <h4 className="font-bold text-sm">طريقة الحل المقترحة لك من الذكاء الاصطناعي لتسريع حل مشكلة العميل:</h4>
                    </div>
                    <p className="text-xs text-emerald-900 leading-relaxed font-medium bg-white p-4 border border-emerald-100 rounded-xl">
                      {selectedTicket.ai_suggested_solution}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="border border-dashed border-gray-200 rounded-2xl p-20 flex flex-col items-center justify-center text-gray-400 text-center space-y-3 h-full">
                <Inbox className="w-16 h-16 text-gray-300" />
                <h3 className="text-base font-bold text-brand-dark/70">تفاصيل تذكرة المساعدة</h3>
                <p className="text-xs max-w-sm">انقر على أي تذكرة عميل من القائمة الجانبية لقراءة التحليل التلقائي بذكاء Gemini AI وحل مشاكلهم فوراً.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* AI Store Insights / Consultant Tab */
        <div className="space-y-6">
          <div className="bg-gradient-to-tr from-brand-dark via-gray-900 to-indigo-950 text-white rounded-3xl p-6 md:p-8 border border-white/10 shadow-xl space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 justify-start text-amber-400">
                  <BrainCircuit className="w-6 h-6 animate-pulse" />
                  <span className="text-xs font-black uppercase tracking-widest bg-amber-400/20 px-2.5 py-0.5 rounded-full">
                    مستشار المتجر التلقائي
                  </span>
                </div>
                <h2 className="text-2xl md:text-3xl font-black font-brand">تقرير وتحليل حركة العملاء بالذكاء الاصطناعي</h2>
                <p className="text-xs text-white/70 max-w-2xl">
                  يقوم هذا النموذج بتجميع إحصائيات الفرجة (أكتر الأفلام مشاهدة)، وإحصائيات الإعجاب (سلة المشتريات والمفضلة)، ودمجها مع شكاوى وتذاكر الدعم لصياغة تقرير تشخيصي شامل لمتجرك وكيفية تحسين المبيعات.
                </p>
              </div>

              <button
                onClick={generateAIReport}
                disabled={reportLoading}
                className="px-6 py-3.5 bg-brand-primary hover:bg-brand-primary/90 text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-lg transition disabled:bg-gray-700 flex items-center gap-2.5 self-start md:self-center"
              >
                {reportLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري تجميع وتحليل البيانات...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>توليد تقرير وتحليلات الستور الفورية</span>
                  </>
                )}
              </button>
            </div>

            {/* Quick Metrics from DB if available in raw state */}
            {reportRawData && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-white/10">
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-center space-y-1">
                  <span className="text-xs text-white/50 block font-bold">إجمالي المشاهدات</span>
                  <span className="text-xl font-mono font-black text-white">{reportRawData.totalViews}</span>
                </div>
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-center space-y-1">
                  <span className="text-xs text-white/50 block font-bold">أكثر الأفلام مشاهدة</span>
                  <span className="text-xs font-black text-amber-400 truncate block">
                    {reportRawData.viewedProducts?.[0]?.title || 'لا يوجد'}
                  </span>
                </div>
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-center space-y-1">
                  <span className="text-xs text-white/50 block font-bold">أكثر الأفلام مفضلة</span>
                  <span className="text-xs font-black text-pink-400 truncate block">
                    {reportRawData.likedProducts?.[0]?.title || 'لا يوجد'}
                  </span>
                </div>
                <div className="bg-white/5 border border-white/5 rounded-2xl p-4 text-center space-y-1">
                  <span className="text-xs text-white/50 block font-bold">شكاوى معلقة</span>
                  <span className="text-xl font-mono font-black text-rose-400">
                    {reportRawData.unresolvedTickets?.length || 0}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* AI Generated Markdown Report Output */}
          {reportLoading && (
            <div className="border border-gray-200 bg-gray-50/50 rounded-2xl p-20 flex flex-col items-center justify-center text-brand-dark/40 text-center space-y-4">
              <Loader2 className="w-12 h-12 text-brand-primary animate-spin" />
              <div className="space-y-1.5">
                <h4 className="text-sm font-bold text-brand-dark">جاري تحليل الأنشطة والشكاوى بذكاء Gemini AI...</h4>
                <p className="text-xs max-w-sm text-brand-dark/60 leading-relaxed">
                  نقوم الآن بقراءة جميع أحداث الفرجة وتفضيلات الزوار من قاعدة البيانات ومطابقتها مع التذاكر لتصميم تقرير استشاري شامل لمتجرك.
                </p>
              </div>
            </div>
          )}

          {reportContent && (
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="border border-gray-200 rounded-3xl p-6 md:p-8 bg-white space-y-6 shadow-sm"
            >
              <div className="flex items-center gap-2 justify-start text-brand-dark border-b border-gray-100 pb-4">
                <FileText className="w-5 h-5 text-brand-primary" />
                <h3 className="text-lg font-bold">تقرير تشخيص واستشارات متجر Cutscene</h3>
              </div>

              <div className="prose max-w-none text-right leading-relaxed text-brand-dark space-y-4 whitespace-pre-wrap text-sm md:text-base font-medium">
                {reportContent}
              </div>
            </motion.div>
          )}

          {!reportLoading && !reportContent && (
            <div className="border border-dashed border-gray-200 rounded-3xl p-20 flex flex-col items-center justify-center text-gray-400 text-center space-y-3 bg-white">
              <BrainCircuit className="w-16 h-16 text-gray-300" />
              <h3 className="text-base font-bold text-brand-dark/70">توليد تشخيص المتجر</h3>
              <p className="text-xs max-w-md leading-relaxed">
                انقر على زر "توليد تقرير وتحليلات الستور الفورية" بالعلب للحصول على استشارة شاملة حول ذوق الزوار، ومشاكلهم، والحلول السريعة لزيادة نسبة الشراء والمبيعات.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

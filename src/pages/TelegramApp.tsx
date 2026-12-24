import React, { useState, useEffect } from "react";
import { 
  Package, Truck, CheckCircle2, Clock, Search, Loader2, 
  Phone, MessageCircle, ExternalLink, RefreshCw, AlertCircle,
  Filter, DollarSign, ArrowLeft, Send, CheckCircle, XCircle,
  Sparkles, ChevronDown, ChevronUp, ShieldCheck, MapPin, ShoppingBag
} from "lucide-react";
import toast from "react-hot-toast";
import { apiFetch } from "../lib/api";
import { getImageUrl } from "../lib/utils";
import { StickerSheetThumbnail } from "../components/StickerSheetThumbnail";

interface OrderItem {
  id: string;
  quantity: number;
  price: number;
  size: string;
  color?: string;
  custom_text?: string;
  product: {
    id?: string;
    title: string;
    images: { main: string };
  };
}

interface Order {
  id: string;
  user: { name: string; phone: string };
  items: OrderItem[];
  total_amount: number;
  promo_code?: string;
  discount_percentage?: number;
  status: string; // "في انتظار تأكيد الأوردر", "يتم التحضير", "تم التجهيز", "تم الشحن", "تم التوصيل", "ملغي"
  deposit_paid: number; // 1 or 0
  deposit_amount: number;
  payment_method: string;
  created_at: string;
  barcode_url?: string;
  address: string;
  city: string;
  governorate: string;
}

interface Stats {
  totalOrders: number;
  pendingCount: number;
  processingCount: number;
  preparedCount: number;
  shippedCount: number;
  deliveredCount: number;
  cancelledCount: number;
  depositPaidCount: number;
  depositUnpaidCount: number;
  totalRevenue: number;
}

const ORDER_STATUSES = [
  { id: "في انتظار تأكيد الأوردر", label: "في انتظار التأكيد", icon: Clock, color: "bg-amber-500/10 text-amber-400 border-amber-500/30" },
  { id: "يتم التحضير", label: "يتم التحضير", icon: RefreshCw, color: "bg-blue-500/10 text-blue-400 border-blue-500/30" },
  { id: "تم التجهيز", label: "تم التجهيز", icon: Package, color: "bg-purple-500/10 text-purple-400 border-purple-500/30" },
  { id: "تم الشحن", label: "تم الشحن", icon: Truck, color: "bg-indigo-500/10 text-indigo-400 border-indigo-500/30" },
  { id: "تم التوصيل", label: "تم التوصيل", icon: CheckCircle2, color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
  { id: "ملغي", label: "ملغي", icon: XCircle, color: "bg-red-500/10 text-red-400 border-red-500/30" },
];

export function TelegramApp() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [depositFilter, setDepositFilter] = useState<string>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedOrders, setExpandedOrders] = useState<Record<string, boolean>>({});

  useEffect(() => {
    // Telegram's own script is asked for here only, so the shop never waits for it.
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-web-app.js";
    script.onload = () => {
      const tg = (window as any).Telegram?.WebApp;
      if (!tg) return;
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) tg.setHeaderColor("#090d16");
      if (tg.setBackgroundColor) tg.setBackgroundColor("#090d16");
    };
    document.head.append(script);
    fetchTelegramOrders();
  }, []);

  const fetchTelegramOrders = async (showToast = false) => {
    if (showToast) setRefreshing(true);
    try {
      const res = await apiFetch("/api/telegram/orders");
      if (res.success) {
        setOrders(res.orders || []);
        setStats(res.stats || null);
        if (showToast) toast.success("تم تحديث قائمة الطلبات");
      }
    } catch (err: any) {
      toast.error("فشل جلب الطلبات: " + (err.message || "خطأ في الاتصال"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleUpdateStatus = async (orderId: string, newStatus: string) => {
    setUpdatingId(orderId);
    try {
      const res = await apiFetch(`/api/telegram/orders/${orderId}/status`, {
        method: "PUT",
        body: { status: newStatus },
      });

      if (res.success) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
        toast.success(`تم تغيير حالة الطلب إلى: ${newStatus}`);
      } else {
        toast.error(res.message || "فشل تحديث الحالة");
      }
    } catch (err: any) {
      toast.error(err.message || "خطأ أثناء تحديث الحالة");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleDeposit = async (order: Order) => {
    const newDepositPaid = order.deposit_paid === 1 ? 0 : 1;
    setUpdatingId(order.id);
    try {
      const res = await apiFetch(`/api/telegram/orders/${order.id}/deposit`, {
        method: "PUT",
        body: { deposit_paid: newDepositPaid },
      });

      if (res.success) {
        setOrders(prev => prev.map(o => o.id === order.id ? { ...o, deposit_paid: newDepositPaid } : o));
        toast.success(newDepositPaid === 1 ? "تم تسجيل دفع الديبوزيت ✅" : "تم إلغاء حالة دفع الديبوزيت ❌");
      } else {
        toast.error(res.message || "فشل تغيير حالة الديبوزيت");
      }
    } catch (err: any) {
      toast.error(err.message || "خطأ أثناء تحديث الديبوزيت");
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleExpand = (orderId: string) => {
    setExpandedOrders(prev => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const openWhatsApp = (phone: string, orderId: string, status: string, total: number, depositPaid: boolean) => {
    const cleanPhone = phone.replace(/\D/g, "");
    if (!cleanPhone) {
      toast.error("رقم الهاتف غير متاح");
      return;
    }
    const formatted = cleanPhone.startsWith("0") ? "2" + cleanPhone : cleanPhone;
    const msg = `أهلاً بك 👋 من براند Clacket!\nبخصوص طلبك رقم #${orderId.substring(0, 8)}:\n📌 حالة الطلب: ${status}\n💳 حالة العربون/الديبوزيت: ${depositPaid ? 'تم دفع الديبوزيت ✅' : 'لم يتم دفع الديبوزيت بعد ❌'}\n💰 الإجمالي: ${total} ج.م\nشكراً لتسوقك معنا 🎬✨`;
    window.open(`https://wa.me/${formatted}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  // Filter orders
  const filteredOrders = orders.filter(o => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch = !term || 
      o.id.toLowerCase().includes(term) ||
      (o.user?.name && o.user.name.toLowerCase().includes(term)) ||
      (o.user?.phone && o.user.phone.includes(term)) ||
      (o.governorate && o.governorate.toLowerCase().includes(term)) ||
      (o.address && o.address.toLowerCase().includes(term));

    const matchesStatus = statusFilter === "all" || o.status === statusFilter;
    const matchesDeposit = depositFilter === "all" || 
      (depositFilter === "paid" && o.deposit_paid === 1) ||
      (depositFilter === "unpaid" && o.deposit_paid === 0);

    return matchesSearch && matchesStatus && matchesDeposit;
  });

  return (
    <div className="min-h-screen bg-[#080b12] text-slate-100 font-sans pb-16 antialiased selection:bg-red-500 selection:text-white" dir="rtl">
      {/* Top Telegram Header Bar */}
      <header className="sticky top-0 z-40 bg-[#0c101d]/90 backdrop-blur-xl border-b border-white/10 px-4 py-3 shadow-2xl">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-red-600 via-red-500 to-amber-500 p-0.5 shadow-lg shadow-red-500/20 shrink-0">
              <div className="w-full h-full bg-[#0c101d] rounded-[14px] flex items-center justify-center">
                <Send className="w-5 h-5 text-red-500" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black tracking-tight text-white">برنامج طلبات التليجرام</h1>
                <span className="text-[10px] font-bold bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full border border-red-500/30">
                  CLACKET
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">متابعة الأوردرات وحالة الديبوزيت والتوصيل</p>
            </div>
          </div>

          <button
            onClick={() => fetchTelegramOrders(true)}
            disabled={refreshing}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 active:scale-95 transition-all text-slate-300"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-red-400" : ""}`} />
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-3 sm:px-4 pt-4 space-y-4">
        {/* Quick Stats Grid */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-[#0f1526] p-3 rounded-2xl border border-white/10 shadow-lg">
              <span className="text-[10px] text-slate-400 font-bold block mb-1">إجمالي الطلبات</span>
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-black text-white">{stats.totalOrders}</span>
                <span className="text-[10px] font-bold text-slate-400">طلب</span>
              </div>
            </div>

            <div className="bg-[#0f1526] p-3 rounded-2xl border border-emerald-500/20 shadow-lg">
              <span className="text-[10px] text-emerald-400 font-bold block mb-1">دفعوا الديبوزيت 💳</span>
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-black text-emerald-400">{stats.depositPaidCount}</span>
                <span className="text-[10px] text-emerald-500/70 font-bold">من {stats.totalOrders}</span>
              </div>
            </div>

            <div className="bg-[#0f1526] p-3 rounded-2xl border border-amber-500/20 shadow-lg">
              <span className="text-[10px] text-amber-400 font-bold block mb-1">لم يدفعوا الديبوزيت ⚠️</span>
              <div className="flex items-baseline justify-between">
                <span className="text-xl font-black text-amber-400">{stats.depositUnpaidCount}</span>
                <span className="text-[10px] text-amber-500/70 font-bold">مطلوب متابعة</span>
              </div>
            </div>

            <div className="bg-[#0f1526] p-3 rounded-2xl border border-blue-500/20 shadow-lg">
              <span className="text-[10px] text-blue-400 font-bold block mb-1">إجمالي المبيعات</span>
              <div className="flex items-baseline justify-between">
                <span className="text-base font-black text-blue-400">{stats.totalRevenue.toLocaleString('ar-EG')}</span>
                <span className="text-[10px] text-blue-400 font-bold">ج.م</span>
              </div>
            </div>
          </div>
        )}

        {/* Search & Filter Controls */}
        <div className="bg-[#0f1526] p-3.5 rounded-2xl border border-white/10 space-y-3 shadow-xl">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث بالاسم، رقم الهاتف، المحافظة، أو رقم الطلب..."
              className="w-full bg-[#080b12] border border-white/10 rounded-xl pr-10 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition-colors"
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm("")}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs font-bold"
              >
                مسح
              </button>
            )}
          </div>

          {/* Deposit Filter Buttons */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold text-slate-400 block">تصفية حسب الديبوزيت:</span>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                onClick={() => setDepositFilter("all")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  depositFilter === "all" 
                    ? "bg-slate-200 text-slate-900 shadow-md" 
                    : "bg-white/5 text-slate-400 hover:bg-white/10"
                }`}
              >
                الكل ({orders.length})
              </button>
              <button
                onClick={() => setDepositFilter("paid")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                  depositFilter === "paid" 
                    ? "bg-emerald-500 text-slate-950 font-black shadow-md shadow-emerald-500/20" 
                    : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20"
                }`}
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>دفعوا الديبوزيت ({orders.filter(o => o.deposit_paid === 1).length})</span>
              </button>
              <button
                onClick={() => setDepositFilter("unpaid")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                  depositFilter === "unpaid" 
                    ? "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20" 
                    : "bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20"
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5" />
                <span>لم يدفعوا الديبوزيت ({orders.filter(o => o.deposit_paid === 0).length})</span>
              </button>
            </div>
          </div>

          {/* Status Filter Buttons */}
          <div className="space-y-1.5 pt-1 border-t border-white/5">
            <span className="text-[10px] font-bold text-slate-400 block">تصفية حسب حالة الأوردر:</span>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                onClick={() => setStatusFilter("all")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
                  statusFilter === "all" 
                    ? "bg-red-600 text-white shadow-md shadow-red-600/30" 
                    : "bg-white/5 text-slate-400 hover:bg-white/10"
                }`}
              >
                كل الحالات
              </button>
              {ORDER_STATUSES.map(st => {
                const count = orders.filter(o => o.status === st.id).length;
                const Icon = st.icon;
                return (
                  <button
                    key={st.id}
                    onClick={() => setStatusFilter(st.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 border ${
                      statusFilter === st.id 
                        ? "bg-white text-slate-950 font-black border-white shadow-md" 
                        : `${st.color} hover:opacity-90`
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{st.label} ({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="py-16 text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-red-500 mx-auto" />
            <p className="text-xs text-slate-400 font-bold">جاري تحميل الطلبات لبرنامج التليجرام...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-[#0f1526] p-8 rounded-2xl border border-white/10 text-center space-y-3">
            <ShoppingBag className="w-10 h-10 text-slate-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">لا توجد طلبات تطابق الفلتر المحدد</h3>
            <p className="text-xs text-slate-400">جرب البحث بكلمة أخرى أو تغيير الفلتر.</p>
          </div>
        ) : (
          /* Orders List */
          <div className="space-y-3.5">
            {filteredOrders.map(order => {
              const isDepositPaid = order.deposit_paid === 1;
              const isExpanded = !!expandedOrders[order.id];
              const isUpdating = updatingId === order.id;

              return (
                <div 
                  key={order.id} 
                  className="bg-[#0f1526] rounded-2xl border border-white/10 overflow-hidden shadow-xl transition-all hover:border-white/20"
                >
                  {/* Order Top Bar */}
                  <div className="p-3.5 sm:p-4 bg-white/[0.02] border-b border-white/5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-black text-red-400 bg-red-500/10 px-2.5 py-1 rounded-lg border border-red-500/20">
                          #{order.id.substring(0, 8)}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium dir-ltr">
                          {new Date(order.created_at).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      {/* Current Order Status Badge */}
                      <span className="text-xs font-black px-3 py-1 rounded-full bg-white/10 border border-white/15 text-white flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${
                          order.status === 'تم التوصيل' ? 'bg-emerald-400' :
                          order.status === 'تم الشحن' ? 'bg-blue-400' :
                          order.status === 'ملغي' ? 'bg-red-400' : 'bg-amber-400 animate-pulse'
                        }`} />
                        {order.status}
                      </span>
                    </div>

                    {/* Customer Info Box */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-black/40 p-3 rounded-xl border border-white/5">
                      <div className="space-y-0.5 min-w-0">
                        <h3 className="text-xs font-black text-white truncate flex items-center gap-1.5">
                          <span>{order.user?.name || "عميل غير مسمى"}</span>
                          {order.governorate && (
                            <span className="text-[10px] font-normal text-slate-400 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                              📍 {order.governorate}
                            </span>
                          )}
                        </h3>
                        <p className="text-[11px] text-slate-400 font-mono dir-ltr truncate">
                          {order.user?.phone || "بدون هاتف"} {order.address ? `• ${order.address}` : ""}
                        </p>
                      </div>

                      {/* Quick Communication Actions */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {order.user?.phone && (
                          <>
                            <a
                              href={`tel:${order.user.phone}`}
                              className="p-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 rounded-xl border border-blue-500/30 transition-colors"
                              title="اتصال هاتفي"
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </a>
                            <button
                              onClick={() => openWhatsApp(order.user.phone, order.id, order.status, order.total_amount, isDepositPaid)}
                              className="px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30 text-xs font-bold transition-all flex items-center gap-1"
                              title="تواصل واتساب"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>واتساب</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* DEPOSIT STATUS SECTION (حالة الديبوزيت) */}
                    <div className="p-3 rounded-xl border flex items-center justify-between gap-2 transition-all bg-gradient-to-r from-black/50 via-[#0a0e19] to-black/50 border-white/10">
                      <div className="flex items-center gap-2.5">
                        <div className={`p-2 rounded-xl ${isDepositPaid ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                          {isDepositPaid ? <ShieldCheck className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-white">حالة العربون / الديبوزيت:</span>
                            <span className={`text-xs font-black px-2.5 py-0.5 rounded-md border ${
                              isDepositPaid 
                                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                                : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                            }`}>
                              {isDepositPaid ? '✅ تم دفع الديبوزيت' : '❌ لم يتم دفع الديبوزيت'}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-medium">
                            {isDepositPaid 
                              ? 'العميل قام بسداد العربون المطلوب' 
                              : 'يرجى التأكد من استلام العربون قبل بدء التجهيز'}
                          </p>
                        </div>
                      </div>

                      {/* Deposit Toggle Button */}
                      <button
                        onClick={() => handleToggleDeposit(order)}
                        disabled={isUpdating}
                        className={`px-3 py-2 rounded-xl text-xs font-black transition-all shrink-0 active:scale-95 flex items-center gap-1.5 border shadow-lg ${
                          isDepositPaid
                            ? 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                            : 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500 shadow-emerald-600/30'
                        }`}
                      >
                        {isUpdating ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : isDepositPaid ? (
                          <span>تعديل لـ "لم يدفع"</span>
                        ) : (
                          <span>تأكيد دفع الديبوزيت ✅</span>
                        )}
                      </button>
                    </div>

                    {/* ORDER STATUS QUICK CHANGE BAR (تغيير حالة الأوردر) */}
                    <div className="space-y-1.5 pt-1">
                      <span className="text-[10px] font-black text-slate-400 block">تغيير حالة الأوردر بنقرة واحدة:</span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {ORDER_STATUSES.map(st => {
                          const isActive = order.status === st.id;
                          const Icon = st.icon;
                          return (
                            <button
                              key={st.id}
                              onClick={() => handleUpdateStatus(order.id, st.id)}
                              disabled={isActive || isUpdating}
                              className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                                isActive 
                                  ? 'bg-red-600 text-white border-red-500 font-black ring-2 ring-red-500/40 shadow-lg' 
                                  : `${st.color} hover:bg-white/10 active:scale-95`
                              } ${isUpdating ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{st.label}</span>
                              {isActive && <CheckCircle className="w-3 h-3 text-white shrink-0 mr-0.5" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Expand / Collapse Section */}
                  <div className="p-3 bg-black/20 border-t border-white/5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-black text-sm text-emerald-400">
                        {order.total_amount.toLocaleString('ar-EG')} ج.م
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold bg-white/5 px-2 py-0.5 rounded">
                        {order.items.length} منتجات
                      </span>
                      {order.promo_code && (
                        <span className="text-[10px] text-amber-400 font-bold">
                          خصم: {order.promo_code}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => toggleExpand(order.id)}
                      className="text-slate-400 hover:text-white font-bold flex items-center gap-1 text-xs py-1 px-2 rounded hover:bg-white/5 transition-colors"
                    >
                      <span>{isExpanded ? "إخفاء التفاصيل" : "عرض المنتجات والتفاصيل"}</span>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Expanded Items Details */}
                  {isExpanded && (
                    <div className="p-4 bg-black/40 border-t border-white/5 space-y-3">
                      <h4 className="text-xs font-bold text-slate-300 border-b border-white/5 pb-2">تفاصيل محتويات الطلب:</h4>
                      <div className="space-y-2.5">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="flex items-center gap-3 bg-white/5 p-2.5 rounded-xl border border-white/5">
                            <div className="w-12 h-14 bg-black rounded-lg overflow-hidden shrink-0 border border-white/10">
                              {item.custom_text && item.custom_text.includes("placements") ? (
                                <StickerSheetThumbnail 
                                  size={item.size}
                                  customText={item.custom_text}
                                  fallbackImage={item.product?.images?.main}
                                  alt={item.product?.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <img referrerPolicy="no-referrer"
                                  src={getImageUrl(item.product?.images?.main)}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-0.5">
                              <h5 className="text-xs font-bold text-white truncate">
                                {item.product?.title || "منتج"}
                              </h5>
                              <p className="text-[11px] text-slate-400 font-medium">
                                مقاس: <span className="text-white font-bold">{item.size}</span>
                                {item.color && <> | لون: <span className="text-white font-bold">{item.color}</span></>}
                                {" "}• الكمية: <span className="text-red-400 font-bold">{item.quantity}</span>
                              </p>
                              <span className="text-xs font-mono font-bold text-emerald-400 block">
                                {item.price} ج.م
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Address Details */}
                      <div className="p-3 bg-white/[0.02] rounded-xl border border-white/5 space-y-1 text-xs">
                        <div className="flex items-center gap-1.5 text-slate-300 font-bold">
                          <MapPin className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          <span>عنوان الشحن التفصيلي:</span>
                        </div>
                        <p className="text-slate-400 text-[11px] leading-relaxed mr-5">
                          {order.governorate} - {order.city} - {order.address}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

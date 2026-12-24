/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { lazy, Suspense } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { SettingsProvider } from "./context/SettingsContext";
import { MusicProvider } from "./context/MusicContext";
import { GlobalMusicPlayer } from "./components/GlobalMusicPlayer";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Layout } from "./components/Layout";

import { CinematicLoader } from "./components/CinematicLoader";
import { ScrollToTop } from "./components/ScrollToTop";
import { fetchNext, pages } from "./pages";
import { useLocation } from "react-router-dom";
import { bootOver } from "./film/boot";
import { trackEvent } from "./lib/analytics";
import { useEffect } from "react";

// Each page is downloaded when it is opened, so the first one shows sooner.
const Home = lazy(() => pages.Home().then((m) => ({ default: m.Home })));
const BoxOffice = lazy(() => pages.BoxOffice().then((m) => ({ default: m.BoxOffice })));
const Shop = lazy(() => pages.Shop().then((m) => ({ default: m.Shop })));
const FilmWorld = lazy(() => pages.FilmWorld().then((m) => ({ default: m.FilmWorld })));
const Watchlist = lazy(() => pages.Watchlist().then((m) => ({ default: m.Watchlist })));
const Login = lazy(() => pages.Login().then((m) => ({ default: m.Login })));
const Register = lazy(() => pages.Register().then((m) => ({ default: m.Register })));
const CreateYourSheet = lazy(() => pages.CreateYourSheet().then((m) => ({ default: m.CreateYourSheet })));
const BundlesPage = lazy(() => pages.BundlesPage().then((m) => ({ default: m.BundlesPage })));
const CartPage = lazy(() => pages.CartPage().then((m) => ({ default: m.CartPage })));
const Checkout = lazy(() => pages.Checkout().then((m) => ({ default: m.Checkout })));
const OrderSuccess = lazy(() => pages.OrderSuccess().then((m) => ({ default: m.OrderSuccess })));
const Account = lazy(() => pages.Account().then((m) => ({ default: m.Account })));
const ViewingHistory = lazy(() => pages.ViewingHistory().then((m) => ({ default: m.ViewingHistory })));
const SearchResults = lazy(() => pages.SearchResults().then((m) => ({ default: m.SearchResults })));
const ProductDetails = lazy(() => pages.ProductDetails().then((m) => ({ default: m.ProductDetails })));
const About = lazy(() => pages.InfoPages().then((m) => ({ default: m.About })));
const NotFound = lazy(() => pages.InfoPages().then((m) => ({ default: m.NotFound })));
const Contact = lazy(() => pages.InfoPages().then((m) => ({ default: m.Contact })));
const FAQ = lazy(() => pages.InfoPages().then((m) => ({ default: m.FAQ })));
const Terms = lazy(() => pages.InfoPages().then((m) => ({ default: m.Terms })));
const Returns = lazy(() => pages.InfoPages().then((m) => ({ default: m.Returns })));

// The dashboard is large and only the owner opens it, so visitors do not download it.
const AdminLayout = lazy(() => import("./pages/Admin/AdminLayout").then((m) => ({ default: m.AdminLayout })));
const ProductManager = lazy(() => import("./pages/Admin/ProductManager").then((m) => ({ default: m.ProductManager })));
const MockupStudio = lazy(() => import("./pages/Admin/MockupStudio").then((m) => ({ default: m.MockupStudio })));
const AdminDashboard = lazy(() => import("./pages/Admin/AdminDashboard").then((m) => ({ default: m.AdminDashboard })));
const AdminOrders = lazy(() => import("./pages/Admin/AdminOrders").then((m) => ({ default: m.AdminOrders })));
const CouponsManager = lazy(() => import("./pages/Admin/CouponsManager").then((m) => ({ default: m.CouponsManager })));
const MediaManager = lazy(() => import("./pages/Admin/MediaManager").then((m) => ({ default: m.MediaManager })));
const CollectionsManager = lazy(() => import("./pages/Admin/CollectionsManager"));
const AdminSettings = lazy(() => import("./pages/Admin/AdminSettings").then((m) => ({ default: m.AdminSettings })));
const UsersView = lazy(() => import("./pages/Admin/UsersView").then((m) => ({ default: m.UsersView })));
const ReportsView = lazy(() => import("./pages/Admin/ReportsView").then((m) => ({ default: m.ReportsView })));
const AuditLogView = lazy(() => import("./pages/Admin/AuditLogView").then((m) => ({ default: m.AuditLogView })));
const AutomationManager = lazy(() => import("./pages/Admin/AutomationManager").then((m) => ({ default: m.AutomationManager })));
const SocialMediaAI = lazy(() => import("./pages/Admin/SocialMediaAI").then((m) => ({ default: m.SocialMediaAI })));
const DigitalMarketing = lazy(() => import("./pages/Admin/DigitalMarketing").then((m) => ({ default: m.DigitalMarketing })));
const SheetTemplateManager = lazy(() => import("./pages/Admin/SheetTemplateManager").then((m) => ({ default: m.SheetTemplateManager })));
const AdminSheetBuilder = lazy(() => import("./pages/Admin/AdminSheetBuilder").then((m) => ({ default: m.AdminSheetBuilder })));
const SupportTicketsManager = lazy(() => import("./pages/Admin/SupportTicketsManager"));
const TelegramApp = lazy(() => import("./pages/TelegramApp").then((m) => ({ default: m.TelegramApp })));

function AppContent() {
  const { user } = useAuth();
  const location = useLocation();

  useEffect(fetchNext, []);
  useEffect(() => {
    if (!/^\/($|world\/)/.test(location.pathname)) bootOver();
    trackEvent('page_view', undefined, user?.id);
    
    // Heartbeat for visitor tracking
    const interval = setInterval(() => {
      fetch('/api/ping').catch(() => {});
    }, 45000); // Every 45 seconds
    
    return () => clearInterval(interval);
  }, [location.pathname, user?.id]);

  return (
    <>
      <Toaster 
        position="top-center"
        toastOptions={{
          duration: 1500, // 1.5 seconds (make them disappear much faster)
          style: {
            background: '#1a242a', // brand-bg
            color: '#fff',
            border: '1px solid rgba(58, 134, 255, 0.2)', // brand-primary
            boxShadow: '0 0 15px rgba(0,0,0,0.5)',
          },
          success: {
            iconTheme: {
              primary: '#3a86ff', // brand-primary
              secondary: '#1a242a',
            },
            style: {
              border: '1px solid rgba(58, 134, 255, 0.3)',
              boxShadow: '0 0 15px rgba(58, 134, 255, 0.2)',
            },
          },
          error: {
            iconTheme: {
              primary: '#3a86ff', // brand-primary
              secondary: '#18181b',
            },
            style: {
              border: '1px solid rgba(239, 68, 68, 0.3)',
              boxShadow: '0 0 15px rgba(239, 68, 68, 0.2)',
            },
          },
        }}
      />
      <ScrollToTop />
      <Suspense fallback={<div className="grid min-h-screen place-items-center"><CinematicLoader size="lg" /></div>}>
      <Routes>
        {/* Storefront Layout */}
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="box-office" element={<BoxOffice />} />
          <Route path="shop" element={<Shop />} />
          <Route path="world/:film" element={<FilmWorld />} />
          <Route path="bundles" element={<BundlesPage />} />
          <Route path="create-your-sheet" element={<CreateYourSheet />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="search" element={<SearchResults />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="faq" element={<FAQ />} />
          <Route path="terms" element={<Terms />} />
          <Route path="returns" element={<Returns />} />
          
          {/* Protected Storefront Routes */}
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order-success" element={<OrderSuccess />} />

          <Route element={<ProtectedRoute />}>
            <Route path="watchlist" element={<Watchlist />} />
            <Route path="viewing-history" element={<ViewingHistory />} />
            <Route path="account" element={<Account />} />
          </Route>

          <Route path="product/:id" element={<ProductDetails />} />

          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Protected Telegram Orders Mini App */}
        <Route element={<ProtectedRoute requireAdmin={true} />}>
          <Route path="/telegram-app" element={<TelegramApp />} />
          <Route path="/telegram-orders" element={<TelegramApp />} />
        </Route>

        {/* Admin Dashboard Layout */}
        <Route path="/admin" element={<ProtectedRoute requireAdmin={true} />}>
          <Route element={<AdminLayout />}>
            <Route index element={<Navigate to="products" replace />} />
            <Route path="products" element={<ProductManager />} />
            <Route path="mockups" element={<MockupStudio />} />
            <Route path="collections" element={<CollectionsManager />} />
            <Route path="media" element={<MediaManager />} />
            <Route path="stats" element={<AdminDashboard />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="coupons" element={<CouponsManager />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="users" element={<UsersView />} />
            <Route path="reports" element={<ReportsView />} />
            <Route path="audit" element={<AuditLogView />} />
            <Route path="automation" element={<AutomationManager />} />
            <Route path="digital-marketing" element={<DigitalMarketing />} />
            <Route path="social-ai" element={<SocialMediaAI />} />
            <Route path="sheet-template" element={<SheetTemplateManager />} />
            <Route path="sheet-builder" element={<AdminSheetBuilder />} />
            <Route path="support-tickets" element={<SupportTicketsManager />} />
          </Route>
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <MusicProvider>
          <CartProvider>
            <HashRouter>
              <AppContent />
              <GlobalMusicPlayer />
            </HashRouter>
          </CartProvider>
        </MusicProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}



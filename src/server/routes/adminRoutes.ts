import { Router } from "express";
import { 
  getProducts, createProduct, updateProduct, deleteProduct, 
  getAllOrders, updateOrderStatus, deleteOrder, getStats, resetStats,
  getUsers, toggleUserStatus, getAuditLogs, getCouponStats, getSalesReports, exportDatabase,
  archiveAllProducts, bulkArchiveProducts, toggleArchiveProduct
} from "../controllers/adminController";
import { createCoupon, getCoupons, deleteCoupon, toggleCouponStatus } from "../controllers/couponController";
import { verifyTicket } from "../middleware/authMiddleware";
import { isAdmin } from "../middleware/adminMiddleware";

const router = Router();

// Protect all admin routes with verifyTicket and isAdmin middlewares
router.use(verifyTicket, isAdmin);

router.get("/stats", getStats);
router.post("/stats/reset", resetStats);
router.get("/products", getProducts);
router.post("/products", createProduct);
router.post("/products/archive-all", archiveAllProducts);
router.post("/products/bulk-archive", bulkArchiveProducts);
router.put("/products/:id", updateProduct);
router.put("/products/:id/toggle-archive", toggleArchiveProduct);
router.delete("/products/:id", deleteProduct);

router.get("/orders", getAllOrders);
router.put("/orders/:id/status", updateOrderStatus);
router.delete("/orders/:id", deleteOrder);

router.get("/coupons", getCoupons);
router.post("/coupons", createCoupon);
router.delete("/coupons/:id", deleteCoupon);
router.put("/coupons/:id/toggle", toggleCouponStatus);

// New Routes
router.get("/users", getUsers);
router.put("/users/:id/toggle", toggleUserStatus);
router.get("/audit-logs", getAuditLogs);
router.get("/coupon-stats", getCouponStats);
router.get("/sales-reports", getSalesReports);
router.post("/export-db", exportDatabase);
router.post("/automation/fetch-titles", async (req, res) => {
  const { urls } = req.body;
  if (!urls || !Array.isArray(urls)) {
    return res.status(400).json({ error: "Invalid input. Expected array of urls." });
  }

  try {
    const fetchPromises = urls.map(async (rawUrl) => {
      // Clean URL of commas, trailing spaces, brackets, or other garbage
      let url = rawUrl.trim().replace(/^,+|,+$/g, "").trim();
      
      const fileIdMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const fileId = fileIdMatch ? fileIdMatch[1] : "";
      const fallbackTitle = fileId ? `Sticker_${fileId.slice(-6)}` : "Sticker";

      if (!url.includes("drive.google.com/file/d/")) {
        return { url, title: "Invalid Drive Link", error: true };
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 seconds timeout

      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36'
          }
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const text = await response.text();
        const titleMatch = text.match(/<title>(.*?)<\/title>/);
        let title = titleMatch ? titleMatch[1] : "";
        
        // Google Drive title usually ends with "- Google Drive". Let's clean it up.
        if (title) {
          title = title.replace(" - Google Drive", "").trim();
        }
        
        if (!title || title.toLowerCase().includes("google drive") || title.toLowerCase().includes("sign in")) {
          return { url, title: fallbackTitle };
        }
        
        return { url, title };
      } catch (err: any) {
        clearTimeout(timeoutId);
        // Fallback to beautiful extracted fileId so user is never blocked or stuck
        return { url, title: fallbackTitle };
      }
    });

    const results = await Promise.all(fetchPromises);
    res.json({ results });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

import express from "express";
import { createServer as createViteServer } from "vite";
import cors from "cors";
import path from "path";
import multer from "multer";
import fs from "fs";
import * as dotenv from "dotenv";
import crypto from "crypto";

dotenv.config();

// Ensure critical environment variables exist and are non-trivial
const isProd = process.env.NODE_ENV === "production";

let JWT_SECRET = process.env.JWT_SECRET;
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const isInsecure = (v: string | undefined) =>
  !v || v.trim() === "" || v === "fallback_secret_for_development_only" || v === "sk_test_fallback";

if (isInsecure(JWT_SECRET)) {
  console.warn("⚠️ WARNING: JWT_SECRET is missing or insecure. Generating a secure transient key for this instance to prevent crash.");
  JWT_SECRET = crypto.randomBytes(32).toString("hex");
  process.env.JWT_SECRET = JWT_SECRET;
}

if (isInsecure(STRIPE_SECRET_KEY)) {
  console.warn("⚠️ WARNING: STRIPE_SECRET_KEY is missing or insecure. Payments will fail until a valid key is provided.");
}

import authRoutes from "./src/server/routes/auth";
import adminRoutes from "./src/server/routes/adminRoutes";
import orderRoutes from "./src/server/routes/orderRoutes";
import aiRoutes from "./src/server/routes/aiRoutes";
import couponRoutes from "./src/server/routes/couponRoutes";
import productRoutes from "./src/server/routes/productRoutes";
import settingsRoutes from "./src/server/routes/settingsRoutes";
import analyticsRoutes from "./src/server/routes/analyticsRoutes";
import collectionRoutes from "./src/server/routes/collectionRoutes";
import supportRoutes from "./src/server/routes/supportRoutes";
import youtubeRoutes from "./src/server/routes/youtubeRoutes";
import telegramRoutes from "./src/server/routes/telegramRoutes";
import { checkDbConnection } from "./src/server/middleware/dbCheck";
import { initDb, db } from "./src/server/db";
import { trackVisitor, startVisitorReporting } from "./src/server/services/visitorService";
import { verifyTicket } from "./src/server/middleware/authMiddleware";
import { isAdmin } from "./src/server/middleware/adminMiddleware";

const __dirname = process.cwd();

// Ensure uploads directory exists
if (!fs.existsSync(path.join(__dirname, 'uploads'))) {
  fs.mkdirSync(path.join(__dirname, 'uploads'), { recursive: true });
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // 1. CORS Middleware (Must be FIRST)
  const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()).filter(Boolean)
    : [];

  if (isProd && allowedOrigins.length === 0) {
    console.warn("⚠️ WARNING: ALLOWED_ORIGINS is not set in production. CORS might reject external requests.");
  }

  const corsOptions = {
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin) return callback(null, true); // same-origin / server-to-server / curl
      if (!isProd || allowedOrigins.length === 0 || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (
        origin.endsWith(".run.app") ||
        origin.endsWith(".ai.studio") ||
        origin.includes("telegram.org") ||
        origin.endsWith("github.io")
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['X-Requested-With', 'Content-Type', 'Authorization', 'Accept', 'Origin'],
    preflightContinue: false,
    optionsSuccessStatus: 204
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions)); // Explicitly handle OPTIONS for all routes

  // 2. Visitor Tracking & Logging Middleware
  app.use((req, res, next) => {
    const origin = req.headers.origin || 'none';
    const referer = req.headers.referer || 'none';
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    
    // Track visitor if it's a page request (not a static asset or internal API)
    if (!req.url.includes('.') && !req.url.startsWith('/api/admin') && !req.url.startsWith('/uploads')) {
      trackVisitor(Array.isArray(ip) ? ip[0] : ip);
    }

    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url} (Origin: ${origin}, Referer: ${referer}, IP: ${ip})`);
    next();
  });

  // Remove the old cors() middleware later in the file
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // Static file serving for uploads
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

  app.get("/test-api", (req, res) => {
    res.json({ message: "API is reachable" });
  });

  // API Routes
  const apiRouter = express.Router();
  
  // Ensure no trailing slash redirects for API
  app.set('strict routing', false);
  
  // Check DB connection for all API routes
  apiRouter.use(checkDbConnection);
  
  apiRouter.use("/auth", authRoutes);
  apiRouter.use("/admin", adminRoutes);
  apiRouter.use("/orders", orderRoutes);
  apiRouter.use("/ai", aiRoutes);
  apiRouter.use("/coupons", couponRoutes);
  apiRouter.use("/products", productRoutes);
  apiRouter.use("/settings", settingsRoutes);
  apiRouter.use("/analytics", analyticsRoutes);
  apiRouter.use("/collections", collectionRoutes);
  apiRouter.use("/support", supportRoutes);
  apiRouter.use("/youtube", youtubeRoutes);
  apiRouter.use("/telegram", telegramRoutes);

  // File upload route
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, path.join(__dirname, 'uploads/'));
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uuid = crypto.randomUUID();
      cb(null, `${uuid}${ext}`);
    }
  });

  const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
      const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp"];
      if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error("Only JPEG, PNG and WEBP image files are allowed."));
      }
    }
  });

  apiRouter.post("/upload", verifyTicket, isAdmin, (req, res) => {
    upload.single("image")(req, res, (err: any) => {
      if (err) {
        return res.status(400).json({ message: err.message || "Failed to upload file." });
      }
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded." });
      }
      res.json({ url: `/uploads/${req.file.filename}` });
    });
  });

  apiRouter.get("/health", async (req, res) => {
    try {
      await db.execute("SELECT 1");
      res.json({ status: "ok", database: "connected", message: "Director's cut is rolling!" });
    } catch (err: any) {
      res.status(500).json({ status: "error", database: "disconnected", error: err.message });
    }
  });

  apiRouter.get("/ping", (req, res) => {
    // Middleware already tracks the visitor
    res.json({ status: "pong" });
  });

  apiRouter.get("/proxy-image", async (req, res) => {
    const targetUrl = req.query.url as string;
    if (!targetUrl) {
      return res.status(400).json({ message: "URL parameter is required" });
    }

    try {
      const urlObj = new URL(targetUrl);
      const allowedHosts = [
        "drive.google.com",
        "lh3.googleusercontent.com",
        "picsum.photos",
        "via.placeholder.com",
        "raw.githubusercontent.com"
      ];
      const isAllowed = allowedHosts.some(host => 
        urlObj.hostname === host || urlObj.hostname.endsWith("." + host)
      );

      if (!isAllowed) {
        return res.status(400).json({ message: "URL is not in the allowed list of hostnames." });
      }

      const response = await fetch(targetUrl);
      if (!response.ok) {
        return res.status(response.status).json({ message: `Failed to fetch remote image: ${response.statusText}` });
      }

      const contentType = response.headers.get("content-type");
      if (contentType) {
        res.setHeader("Content-Type", contentType);
      }
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "public, max-age=86400"); // Cache for 24h

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      res.send(buffer);
    } catch (err: any) {
      console.error("Image proxy error:", err);
      res.status(500).json({ message: "Error proxying image", error: err.message });
    }
  });

  apiRouter.get("/cron/visitor-report", async (req, res) => {
    try {
      const { forceSendVisitorReport } = await import("./src/server/services/visitorService");
      await forceSendVisitorReport();
      res.json({ status: "ok", message: "Visitor report sent" });
    } catch (err: any) {
      res.status(500).json({ status: "error", error: err.message });
    }
  });

  // JSON 404 for API routes
  apiRouter.use("*", (req, res) => {
    res.status(404).json({ error: "API route not found", path: req.originalUrl });
  });

  app.use("/api", apiRouter);

  // Direct redirects for HashRouter routes
  app.get(["/telegram-app", "/telegram-orders"], (req, res) => {
    res.redirect("/#/telegram-app");
  });

  // Serve static assets from dist folder if dist directory exists
  const distPath = path.join(process.cwd(), 'dist');
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
  }

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    console.log("📦 Starting Vite development server...");
    try {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
      console.log("✅ Vite middleware integrated.");
    } catch (err) {
      console.error("❌ Vite startup error:", err);
    }
  } else {
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Global Error Handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: "Payload too large", details: err.message });
    }
    if (err.type === 'request.aborted' || err.code === 'ECONNRESET') {
      console.warn("⚠️ Client aborted request:", req.url);
      return res.status(400).json({ error: "Request aborted", details: err.message });
    }
    console.error("🔥 Express Error Handler:", err);
    res.status(500).json({ error: "Internal Server Error", details: err.message });
  });

  // Handle process-level errors to prevent mysterious crashes
  process.on('uncaughtException', (err: any) => {
    if (err.code === 'EPIPE' || err.message?.includes('EPIPE') || err.syscall?.includes('write')) {
      // Ignore EPIPE errors which happens when clients disconnect
      return;
    }
    console.error('🔥 UNCAUGHT EXCEPTION:', err);
  });
  
  process.on('unhandledRejection', (reason, promise) => {
    console.error('🔥 UNHANDLED REJECTION at:', promise, 'reason:', reason);
  });

  // Start listening
  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Server is officially live and listening on http://0.0.0.0:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    
    // Initialize Database in the background
    (async () => {
      try {
        console.log("🎬 Wait for background initialization...");
        await new Promise(resolve => setTimeout(resolve, 500)); // Short delay to let platform settle
        console.log("🎬 Initializing database...");
        await initDb();
        console.log("🎬 Database Initialized!");
      } catch (err) {
        console.error("❌ Initialization error:", err);
      }
    })();

    // Start Telegram Visitor Reporting
    try {
      startVisitorReporting();
    } catch (err) {
      console.error("❌ Visitor reporting startup error:", err);
    }
  });

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`🔥 Port ${PORT} is already in use. Retrying or exiting...`);
      process.exit(1);
    } else {
      console.error("🔥 Server instance error:", err);
    }
  });
}

startServer().catch(err => {
  console.error("💥 Fatal server startup error:", err);
  process.exit(1);
});

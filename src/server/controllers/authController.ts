import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../db";
import { AuthRequest } from "../middleware/authMiddleware";
import crypto from "crypto";
import { isLimited, recordHit, clearHits } from "../middleware/rateLimit";

const LEGACY_DEFAULT_PASSWORD = "0000";

// NOTE: read lazily (not at module load) because esbuild/ESM hoists this import
// above server.ts's own dotenv.config() and fallback-secret generation, which
// used to freeze this constant as `undefined` in production builds.
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not defined.");
  }
  return secret;
}

export const register = async (req: Request, res: Response) => {
  try {
    const { phone, password, name, favoriteGenres } = req.body;

    // Check if audience member already exists
    const existingUser = await db.execute({
      sql: "SELECT * FROM users WHERE phone = ?",
      args: [phone],
    });

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ message: "Phone number already registered for the premiere." });
    }

    // Hashing the password (securing the script)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Saving the new audience member
    const id = crypto.randomUUID();
    await db.execute({
      sql: "INSERT INTO users (id, phone, password, name, favorite_genres) VALUES (?, ?, ?, ?, ?)",
      args: [id, phone, hashedPassword, name, JSON.stringify(favoriteGenres || [])],
    });

    // Generating the VIP Ticket (JWT) for the new user
    const token = jwt.sign(
      { id, role: "user" },
      getJwtSecret(),
      { expiresIn: "1d" }
    );

    res.status(201).json({
      message: "Registration successful! Welcome to the Box Office.",
      token,
      user: {
        id,
        name,
        phone,
        role: "user",
        points: 0,
      }
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ message: "Internal server error during registration." });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    let { phone, password } = req.body;
    phone = (phone || "").toString().trim().replace(/\s+/g, "");
    password = (password || "").toString().trim();

    console.log(`Login attempt for phone: "${phone}"`);

    const phoneKey = `login:phone:${phone}`;
    const ipKey = `login:ip:${req.ip}`;
    if (isLimited(phoneKey, 10) || isLimited(ipKey, 50)) {
      return res.status(429).json({ message: "محاولات دخول كتير. استنى ربع ساعة وجرّب تاني." });
    }
    recordHit(phoneKey);
    recordHit(ipKey);

    const result = await db.execute({
      sql: "SELECT * FROM users WHERE phone = ?",
      args: [phone],
    });

    if (result.rows.length === 0) {
      return res.status(400).json({ 
        message: "رقم الهاتف غير مسجل. يرجى التأكد من الرقم أو إنشاء حساب جديد." 
      });
    }

    const user = result.rows[0];
    console.log(`🎬 User found: ${user.id} (${user.name}), role: ${user.role}`);

    // Verify the password
    const isMatch = await bcrypt.compare(password, user.password as string);
    console.log(`🎬 Password match result: ${isMatch}`);
    
    if (!isMatch) {
      console.log(`🎬 Password mismatch for user: ${phone}`);
      return res.status(400).json({ 
        message: "كلمة المرور غير صحيحة. يرجى المحاولة مرة أخرى." 
      });
    }

    if (user.role === "admin" && password === LEGACY_DEFAULT_PASSWORD) {
      return res.status(403).json({
        message: "حساب الأدمن ده لسه بكلمة السر الافتراضية ومقفول. حدد ADMIN_PHONE و ADMIN_PASSWORD في إعدادات السيرفر وشغّله من جديد."
      });
    }
    clearHits(phoneKey);

    // Generating the VIP Ticket (JWT)
    const token = jwt.sign(
      { id: user.id, role: user.role },
      getJwtSecret(),
      { expiresIn: "7d" }
    );

    res.json({
      message: "تم تسجيل الدخول بنجاح!",
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        points: user.points || 0,
      }
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "حدث خطأ في السيرفر أثناء تسجيل الدخول." });
  }
};

export const getMe = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const result = await db.execute({
      sql: "SELECT id, name, phone, role, points FROM users WHERE id = ?",
      args: [userId],
    });

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = result.rows[0];
    res.json({
      id: user.id,
      name: user.name,
      phone: user.phone,
      role: user.role,
      points: user.points || 0,
    });
  } catch (error) {
    console.error("GetMe error:", error);
    res.status(500).json({ message: "Failed to fetch user data" });
  }
};

export const getWatchlist = async (req: AuthRequest, res: Response) => {
  try {
    const result = await db.execute({
      sql: `
        SELECT p.* FROM products p
        JOIN watchlist w ON p.id = w.product_id
        WHERE w.user_id = ?
      `,
      args: [req.user?.id],
    });
    
    // Parse JSON fields if necessary
    const watchlist = result.rows.map(row => ({
      ...row,
      genres: JSON.parse(row.genres as string || "[]"),
    }));

    res.json(watchlist);
  } catch (error) {
    console.error("Watchlist fetch error:", error);
    res.status(500).json({ message: "Failed to fetch watchlist" });
  }
};

export const toggleWatchlist = async (req: AuthRequest, res: Response) => {
  try {
    const { productId } = req.body;
    const userId = req.user?.id;

    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const existing = await db.execute({
      sql: "SELECT * FROM watchlist WHERE user_id = ? AND product_id = ?",
      args: [userId, productId],
    });

    if (existing.rows.length > 0) {
      await db.execute({
        sql: "DELETE FROM watchlist WHERE user_id = ? AND product_id = ?",
        args: [userId, productId],
      });
      return res.json({ message: "Removed from watchlist", added: false });
    } else {
      await db.execute({
        sql: "INSERT INTO watchlist (user_id, product_id) VALUES (?, ?)",
        args: [userId, productId],
      });
      await db.execute({
        sql: "INSERT INTO analytics_events (id, event_type, target_id, user_id) VALUES (?, ?, ?, ?)",
        args: [crypto.randomUUID(), 'add_to_watchlist', productId, userId],
      });
      return res.json({ message: "Added to watchlist", added: true });
    }
  } catch (error) {
    console.error("Toggle watchlist error:", error);
    res.status(500).json({ message: "Failed to update watchlist" });
  }
};

// Runs at startup. The first admin comes from ADMIN_PHONE / ADMIN_PASSWORD, never from a built-in password.
export const seedAdmin = async () => {
  try {
    const admins = await db.execute("SELECT id, password FROM users WHERE role = 'admin'");
    for (const admin of admins.rows) {
      const isDefault = await bcrypt.compare(LEGACY_DEFAULT_PASSWORD, String(admin.password || ""));
      if (!isDefault) return; // a properly secured admin already exists
    }

    const phone = (process.env.ADMIN_PHONE || "").trim().replace(/\s+/g, "");
    const password = (process.env.ADMIN_PASSWORD || "").trim();
    if (!phone || password.length < 8) {
      console.warn("⚠️ No secured admin account. Set ADMIN_PHONE and ADMIN_PASSWORD (8+ characters) and restart.");
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const existing = await db.execute({ sql: "SELECT id FROM users WHERE phone = ?", args: [phone] });
    if (existing.rows.length > 0) {
      await db.execute({
        sql: "UPDATE users SET password = ?, role = 'admin' WHERE id = ?",
        args: [hashedPassword, existing.rows[0].id],
      });
    } else {
      await db.execute({
        sql: "INSERT INTO users (id, phone, password, name, role) VALUES (?, ?, ?, ?, ?)",
        args: [crypto.randomUUID(), phone, hashedPassword, "المدير (Admin)", "admin"],
      });
    }
    console.log("🎬 Admin account is ready.");
  } catch (error) {
    console.error("❌ Admin seeding error:", error);
  }
};

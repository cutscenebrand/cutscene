import { Router } from "express";
import { getSettings, updateSettings, testTelegram, getTelegramSettings } from "../controllers/settingsController";
import { verifyTicket } from "../middleware/authMiddleware";
import { isAdmin } from "../middleware/adminMiddleware";

const router = Router();

// Public route to get settings
router.get("/", getSettings);

// Admin route to update settings
router.put("/", verifyTicket, isAdmin, updateSettings);

// Admin route to read telegram settings (never returns the token)
router.get("/telegram", verifyTicket, isAdmin, getTelegramSettings);

// Admin route to test telegram
router.post("/test-telegram", verifyTicket, isAdmin, testTelegram);

export default router;

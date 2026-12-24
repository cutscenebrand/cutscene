import { Request, Response } from "express";
import { db } from "../db";
import { getTelegramConfig } from "../services/telegramService";

// Only these leave the server without a login. Anything else in the table (bot token, internal counters) stays private.
const PUBLIC_SETTING_KEYS = new Set([
  "announcement", "hero", "categoryImages", "categories_config",
  "stickerSheetTemplates", "stickerSheetTemplate",
  "free_poster_offer_enabled", "eid_offer_enabled", "notebook_offer_enabled", "vcr_game_enabled",
  "cinema_ads", "youtube_channel_handle", "youtube_channel_id", "youtube_featured_video_id",
]);

export async function readPublicSettings(): Promise<Record<string, any>> {
  const result = await db.execute("SELECT key, value FROM settings");
  const settings: Record<string, any> = {};
  result.rows.forEach((row) => {
    const key = row.key as string;
    if (!PUBLIC_SETTING_KEYS.has(key)) return;
    try {
      settings[key] = JSON.parse(row.value as string);
    } catch (e) {
      settings[key] = row.value;
    }
  });
  return settings;
}

export const getSettings = async (req: Request, res: Response) => {
  try {
    res.json(await readPublicSettings());
  } catch (error) {
    console.error("Error fetching settings:", error);
    res.status(500).json({ error: "Failed to fetch settings" });
  }
};

// Admin only. The token itself is never sent back, only whether one is saved.
export const getTelegramSettings = async (req: Request, res: Response) => {
  try {
    const { token, chatId } = await getTelegramConfig();
    res.json({ chatId, hasToken: Boolean(token) });
  } catch (error) {
    console.error("Error fetching telegram settings:", error);
    res.status(500).json({ error: "Failed to fetch telegram settings" });
  }
};

export const updateSettings = async (req: Request, res: Response) => {
  try {
    const updates = req.body; // Expecting { announcement: {...}, hero: {...} }
    
    if (updates.telegram_config) {
      // The form shows a saved token as blank, so a blank field means "keep the current one".
      const current = await getTelegramConfig();
      updates.telegram_config = {
        token: String(updates.telegram_config.token || "").trim() || current.token,
        chatId: String(updates.telegram_config.chatId || "").trim() || current.chatId,
      };
    }

    for (const [key, value] of Object.entries(updates)) {
      const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
      await db.execute({
        sql: "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP",
        args: [key, stringValue]
      });
    }
    
    res.json({ success: true, message: "Settings updated successfully" });
  } catch (error) {
    console.error("Error updating settings:", error);
    res.status(500).json({ error: "Failed to update settings" });
  }
};

export const testTelegram = async (req: Request, res: Response) => {
  try {
    const current = await getTelegramConfig();
    const token = String(req.body.token || "").trim() || current.token;
    const chatId = String(req.body.chatId || "").trim() || current.chatId;

    if (!token || !chatId) {
      return res.status(400).json({ message: "Token and Chat ID are required" });
    }

    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text: "<b>🎬 Cutscene Store Notification Test</b>\n\nYour Telegram bot is now connected to the Director's Cut! 🎥\n\nYou will receive notifications here for every new order.",
        parse_mode: 'HTML',
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return res.status(400).json({ error: `Telegram API Error: ${error}` });
    }

    // Auto-save to database on successful test to ensure it's not lost
    await db.execute({
      sql: "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP",
      args: ['telegram_config', JSON.stringify({ token, chatId })]
    });

    res.json({ success: true, message: "Test notification sent successfully and settings saved" });
  } catch (error) {
    console.error("Error testing Telegram:", error);
    res.status(500).json({ error: "Failed to send test notification" });
  }
};

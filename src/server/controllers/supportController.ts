import { Request, Response } from "express";
import { db } from "../db";
import crypto from "crypto";
import { GoogleGenAI, Type } from "@google/genai";
import { sendTelegramNotification } from "../services/telegramService";

let aiClient: GoogleGenAI | null = null;

function getGemini() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not defined under Settings > Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

/**
 * Public: Create a Support Ticket and Analyze with Gemini AI
 */
export const createSupportTicket = async (req: Request, res: Response) => {
  try {
    const { name, phone, type, message } = req.body;
    // Only files that went through our own upload route, so the admin never gets a link to somewhere else.
    const imageUrl = /^\/uploads\/ticket-[\w-]+\.(jpg|png|webp)$/.test(String(req.body.imageUrl || "")) ? req.body.imageUrl : null;

    if (!name || !phone || !type || !message) {
      return res.status(400).json({ message: "جميع الحقول المطلوبة يجب ملؤها (Name, Phone, Type, Message are required)" });
    }

    const ticketId = crypto.randomUUID();

    let aiResult = {
      priority: "medium",
      translated_summary: message,
      category: "general_inquiry",
      suggested_solution_ar: "يرجى مراجعة العميل والتواصل معه عبر الواتساب لحل المشكلة.",
      suggested_solution_en: "Please review with the customer and contact them via WhatsApp.",
      sentiment: "neutral"
    };

    // Try analyzing with Gemini
    try {
      const ai = getGemini();
      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: `Analyze this customer message: "${message}" submitted under the department "${type}".`,
        config: {
          systemInstruction: `You are an expert customer support AI agent for 'Cutscene', a cinema-themed apparel and merchandise store in Egypt.
Your job is to analyze customer support requests (which are often written in Egyptian Arabic dialect or colloquial slang, sometimes mixed with English cinematic terms like movie names, hoodies, stickers, etc.).
You must translate/summarize the issue, classify the priority, determine the sentiment, and suggest a clear step-by-step resolution for the store admin.

Priority rules:
- 'high': Payment/order failures, website errors preventing checkouts, Double-charge complaints, or extremely angry/frustrated messages.
- 'medium': General issues with sizes, delivery delays, defective product, custom design builder assistance.
- 'low': General inquiries about materials, shop location, restock queries, ideas or positive feedback.

Department: ${type}
User Name: ${name}
User Phone: ${phone}

You must return a valid JSON object matching the requested schema.`,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              priority: { 
                type: Type.STRING, 
                description: "Must be exactly 'high', 'medium', or 'low'" 
              },
              translated_summary: { 
                type: Type.STRING, 
                description: "A clear, concise summary of the issue translated and written in standard formal Arabic. Specify exactly what the user is facing." 
              },
              category: { 
                type: Type.STRING, 
                description: "Must be 'order_issue', 'technical_issue', 'suggestion', or 'general_inquiry'" 
              },
              suggested_solution_ar: { 
                type: Type.STRING, 
                description: "A clear, practical step-by-step instruction in Arabic for the store admin to solve this customer's exact issue." 
              },
              suggested_solution_en: { 
                type: Type.STRING, 
                description: "The same recommended solution written in English." 
              },
              sentiment: { 
                type: Type.STRING, 
                description: "Must be 'angry', 'neutral', or 'happy'" 
              }
            },
            required: ["priority", "translated_summary", "category", "suggested_solution_ar", "suggested_solution_en", "sentiment"]
          }
        }
      });

      if (response.text) {
        const parsed = JSON.parse(response.text.trim());
        aiResult = { ...aiResult, ...parsed };
      }
    } catch (aiErr) {
      console.error("⚠️ Gemini support ticket analysis failed:", aiErr);
    }

    // Save ticket to DB
    await db.execute({
      sql: `INSERT INTO support_tickets (
        id, name, phone, type, message, image_url, status, 
        ai_analysis, ai_suggested_solution, ai_priority, ai_translated
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
      args: [
        ticketId,
        name,
        phone,
        type,
        message,
        imageUrl || null,
        JSON.stringify(aiResult),
        aiResult.suggested_solution_ar,
        aiResult.priority,
        aiResult.translated_summary
      ]
    });

    // Send Telegram Notification
    const e = (s: any) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const priorityEmoji = aiResult.priority === 'high' ? '🔴 عاجل جداً (High)' : aiResult.priority === 'medium' ? '🟡 متوسط (Medium)' : '🟢 منخفض (Low)';
    const sentimentEmoji = aiResult.sentiment === 'angry' ? '😡 غاضب' : aiResult.sentiment === 'happy' ? '😊 سعيد/راضي' : '😐 محايد';
    
    const tgMessage = `
🚨 <b>تذكرة دعم فني جديدة (Support Ticket)</b> 🚨
<b>رقم التذكرة:</b> <code>#${ticketId.slice(-8).toUpperCase()}</code>

👤 <b>بيانات العميل:</b>
👤 الإسم: <b>${e(name)}</b>
📱 رقم الهاتف: <code>${e(phone)}</code>
🏷️ القسم: <b>${e(type)}</b>

💬 <b>نص رسالة العميل:</b>
<blockquote>${e(message)}</blockquote>

🤖 <b>تحليل الذكاء الاصطناعي (AI Analyst):</b>
📊 الأولوية: <b>${priorityEmoji}</b>
🎭 حالة العميل: <b>${sentimentEmoji}</b>
📌 التصنيف: <code>${e(aiResult.category)}</code>

📝 <b>ملخص المشكلة ومترجم باللغة الفصحى:</b>
${e(aiResult.translated_summary)}

💡 <b>طريقة الحل المقترحة لك (AI Recommended Steps):</b>
<i>${e(aiResult.suggested_solution_ar)}</i>
`.trim();

    try {
      await sendTelegramNotification(tgMessage, phone);
    } catch (tgErr) {
      console.error("⚠️ Failed to send Telegram alert for support ticket:", tgErr);
    }

    res.status(201).json({
      success: true,
      message: "تم إرسال رسالتك بنجاح وسيتواصل معك فريق العمل قريباً.",
      ticketId
    });
  } catch (error: any) {
    console.error("❌ Support ticket creation error:", error);
    res.status(500).json({ message: "فشل إرسال التذكرة. يرجى المحاولة لاحقاً." });
  }
};

/**
 * Admin: Get all Support Tickets
 */
export const getSupportTickets = async (req: Request, res: Response) => {
  try {
    const result = await db.execute("SELECT * FROM support_tickets ORDER BY CASE ai_priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END, created_at DESC");
    
    const tickets = result.rows.map(row => {
      let analysisObj = null;
      try {
        if (row.ai_analysis) {
          analysisObj = JSON.parse(row.ai_analysis as string);
        }
      } catch (e) {}

      return {
        ...row,
        ai_analysis: analysisObj
      };
    });

    res.json({ tickets });
  } catch (error) {
    console.error("Error fetching support tickets:", error);
    res.status(500).json({ message: "Failed to fetch support tickets" });
  }
};

/**
 * Admin: Update Support Ticket Status
 */
export const updateTicketStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'pending', 'resolved', 'in_progress'

    if (!status) {
      return res.status(400).json({ message: "Status is required" });
    }

    await db.execute({
      sql: "UPDATE support_tickets SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      args: [status, id]
    });

    res.json({ success: true, message: `Ticket status updated to ${status}.` });
  } catch (error) {
    console.error("Error updating support ticket:", error);
    res.status(500).json({ message: "Failed to update support ticket" });
  }
};

/**
 * Admin: Delete Support Ticket
 */
export const deleteSupportTicket = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await db.execute({
      sql: "DELETE FROM support_tickets WHERE id = ?",
      args: [id]
    });
    res.json({ success: true, message: "Ticket deleted." });
  } catch (error) {
    console.error("Error deleting support ticket:", error);
    res.status(500).json({ message: "Failed to delete ticket" });
  }
};

/**
 * Admin: Generate AI Store Insights & Activity Summary
 * Compiles unique views, likes, purchases, and tickets, and lets Gemini write a comprehensive Egyptian Arabic business report.
 */
export const getAIStoreReport = async (req: Request, res: Response) => {
  try {
    // 1. Get stats
    const totalViewsRes = await db.execute("SELECT COUNT(*) as count FROM analytics_events WHERE event_type = 'page_view'");
    const totalViews = totalViewsRes.rows[0]?.count || 0;

    // 2. Most viewed films
    const viewedProductsRes = await db.execute(`
      SELECT p.title, COUNT(*) as count 
      FROM analytics_events a
      JOIN products p ON a.target_id = p.id
      WHERE a.event_type = 'product_view'
      GROUP BY p.id, p.title
      ORDER BY count DESC
      LIMIT 6
    `);
    const viewedProducts = viewedProductsRes.rows;

    // 3. Most watchlisted/liked products
    const likedProductsRes = await db.execute(`
      SELECT p.title, COUNT(*) as count 
      FROM analytics_events a
      JOIN products p ON a.target_id = p.id
      WHERE a.event_type = 'add_to_watchlist'
      GROUP BY p.id, p.title
      ORDER BY count DESC
      LIMIT 6
    `);
    const likedProducts = likedProductsRes.rows;

    // 4. Most purchased products
    const purchasedProductsRes = await db.execute(`
      SELECT p.title, SUM(oi.quantity) as count
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      GROUP BY p.id, p.title
      ORDER BY count DESC
      LIMIT 6
    `);
    const purchasedProducts = purchasedProductsRes.rows;

    // 5. Recent problems
    const ticketsRes = await db.execute("SELECT type, ai_priority, ai_translated, status, created_at FROM support_tickets WHERE status != 'resolved' LIMIT 10");
    const tickets = ticketsRes.rows;

    // 6. Invoke Gemini to compile a beautiful, smart analysis report
    const ai = getGemini();
    const statsSummary = {
      totalViews,
      viewedProducts,
      likedProducts,
      purchasedProducts,
      unresolvedTickets: tickets
    };

    const prompt = `Analyze this online store analytics data and write a cohesive, comprehensive, professional and engaging business intelligence report.
Write the report in Egyptian Arabic dialect (colloquial yet professional) mixed with English movie terminology. It is for the store owner.

Structure of the report:
1. 📈 **الملخص العام لأداء المتجر (Store Traffic Summary)**: Give feedback on the general visitor volume.
2. 🎬 **أكثر الأفلام والمنتجات مشاهدةً (What People are Viewing)**: Mention the top viewed products, why they are popular.
3. ❤️ **المنتجات المفضلة (What People Love/Wishlist)**: Analyze why these specific products have high watchlists but maybe different purchase counts.
4. 🛍️ **الأكثر مبيعاً وتأثيراً (Best Sellers)**: Highlight what was purchased, conversion hints.
5. ⚠️ **المشاكل الحالية وشكاوى العملاء (Reported Issues & Technical/Order Complaints)**: Group current unresolved tickets, summarize them, and explain how the admin can resolve them.
6. 💡 **توصيات الذكاء الاصطناعي الذهبية لزيادة المبيعات والحلول المقترحة**: Provide strategic suggestions (such as bundles, coupons, size guidelines, restocks, or marketing prompts) based on the data.

Raw Data:
${JSON.stringify(statsSummary, null, 2)}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are 'Cutscene AI', a highly sophisticated and cool cinema-themed business consultant. You speak Egyptian Arabic in a modern, friendly, and expert way. You understand cinema, merchandise, and customer behaviors. Your report must be comprehensive, detailed, and formatted with elegant markdown, headers, bullet points, and emojis.",
      }
    });

    res.json({
      success: true,
      report: response.text,
      data: statsSummary
    });
  } catch (error: any) {
    console.error("Error generating AI insights report:", error);
    res.status(500).json({ message: "Failed to generate AI report: " + error.message });
  }
};

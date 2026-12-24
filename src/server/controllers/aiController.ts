import { Request, Response } from "express";
import Groq from "groq-sdk";
import { db } from "../db";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";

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

// Initialize the Groq client lazily
let groqClient: Groq | null = null;

function getGroq() {
  if (!groqClient) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error("GROQ_API_KEY environment variable is required for AI features.");
    }
    groqClient = new Groq({ apiKey });
  }
  return groqClient;
}

export const vibeSearch = async (req: Request, res: Response) => {
  try {
    const { query } = req.body;

    if (!query) {
      return res.status(400).json({ message: "Query is required" });
    }

    const groq = getGroq();

    // Prompt Groq to extract genres/tags
    const chatCompletion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: "You are an expert cinematic fashion recommender. Analyze the user query and return a list of 1 to 3 relevant movie genres or thematic tags. Possible genres/tags in our database include: Sci-Fi, Cyberpunk, Horror, Action, Thriller, Fantasy, 80s, Synthwave, Noir, Romance, Comedy, Drama, Space, Crime, Adventure, Anime, Zombies, Post-Apocalyptic, Mafia, Gangster, Historical, Magical. If the user query mentions a specific movie, identify its core genres. You must ONLY output a valid JSON object with a single key 'genres' containing an array of strings. Do not add markdown backticks."
        },
        {
          role: "user",
          content: query
        }
      ],
      model: "llama-3.3-70b-versatile",
      temperature: 0.1,
      response_format: { type: "json_object" }
    });

    const jsonStr = chatCompletion.choices[0]?.message?.content?.trim() || "{\"genres\":[]}";
    let genres: string[] = [];
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed.genres && Array.isArray(parsed.genres)) {
        genres = parsed.genres;
      }
    } catch (e) {
      console.error("Failed to parse Groq response:", jsonStr);
    }

    if (!genres || genres.length === 0) {
      return res.json([]);
    }

    // Query the database for products matching the extracted genres
    let whereClause = genres.map(() => "genres LIKE ?").join(" OR ");
    let args = genres.map(g => `%${g}%`);

    const result = await db.execute({
      sql: `SELECT * FROM products WHERE ${whereClause} LIMIT 10`,
      args,
    });

    const products = result.rows.map(row => ({
      ...row,
      genres: JSON.parse(row.genres as string || "[]"),
      images: {
        main: row.image_main,
        trailer: row.image_trailer,
      },
      inventory: {
        S: row.inventory_s,
        M: row.inventory_m,
        L: row.inventory_l,
      }
    }));

    res.json({ genres, products });
  } catch (error) {
    console.error("Vibe search error:", error);
    res.status(500).json({ message: "Failed to process vibe search" });
  }
};

export const chat = async (req: Request, res: Response) => {
  try {
    const { messages } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ message: "Messages array is required" });
    }

    // Fetch store context (products and collections)
    const productsResult = await db.execute("SELECT id, title, price, is_coming_soon, is_hidden, genres FROM products WHERE is_hidden = 0");
    const collectionsResult = await db.execute("SELECT id, name, category, sub_collections FROM collections");

    const productsList = productsResult.rows.map(p => {
      let genresStr = '';
      try {
        const parsed = JSON.parse(p.genres as string || "[]");
        if (parsed && parsed.length > 0) {
          genresStr = ` - Genres: ${parsed.join(', ')}`;
        }
      } catch (e) {}
      return `- [${p.title}](/product/${p.id}) (${p.price} EGP)${p.is_coming_soon ? ' [Coming Soon]' : ''}${genresStr}`;
    }).join('\n');

    const collectionsList = collectionsResult.rows.map(c => {
      let subColsInfo = '';
      try {
        const parsed = JSON.parse(c.sub_collections as string || "[]");
        if (parsed && parsed.length > 0) {
          subColsInfo = ` (Includes: ${parsed.join(', ')})`;
        }
      } catch (e) {}
      return `- [${c.name}](/shop?franchise=${encodeURIComponent(c.name as string)})${subColsInfo} - Type: ${c.category || 'أفلام'}`;
    }).join('\n');

    const systemPrompt = `You are a friendly, helpful, and cinematic AI shopping assistant for a premium apparel brand called "Director's Cut" (or "Cutscene"). 
You speak Arabic and English, matching the user's language, but default to a friendly, slightly cinematic Arabic tone (Egyptian dialect is great).

Here is the current knowledge base of the store:

Available Collections:
${collectionsList}

Available Products:
${productsList}

Interactive Visual Themes Available on the Website:
When a user searches for or views products related to these exact franchises, the website visually transforms to match their cinematic universe! The themes are:
- Fight Club, Interstellar, The Matrix, Peaky Blinders, Breaking Bad, Game of Thrones, The Godfather, The Walking Dead, Demon Slayer, Spider Man, Michael, The Punisher, Attack on Titan, Dexter, Stranger Things, La Casa De Papel.
(You can tease users about this visual transformation to make the experience more fun!)

Your Rules:
1. Be extremely helpful and polite.
2. When recommending ANY product or collection from the list, you MUST provide them as clickable Markdown links using the exact paths provided above.
   CRITICAL: For links, instead of just the product name, use actionable button text! 
   Example format: [يلا نشوف الكولكشن 🎬](/shop?franchise=Fight%20Club) or [شوف المنتج ده 🛒](/product/123)
3. If a user asks for a specific movie, character, or custom design that is NOT in the list, or if they explicitly ask for a "custom" order, you MUST tell them: "نقدر نعملك أي ديزاين كاستوم أو أي فيلم بتحبه! تواصل معانا على رسايل الإنستجرام وهنظبطلك اللي أنت عايزه 🎬✨".
4. Keep responses concise and engaging. Use cinematic emojis (🎬, 🎥, 🍿, ✨, 🗡️, 🧟).
5. Do not make up products or collections that do not exist in the list. If it's not there, direct them to Instagram custom orders.
6. Use the genre/category data to make smart recommendations! (e.g. if they want Anime, show Demon Slayer, if they want Horror/Zombies show The Walking Dead, etc.)`;

    // Map messages for Groq format (role: 'system' | 'user' | 'assistant')
    let formattedMessages: any[] = [{ role: 'system', content: systemPrompt }];
    
    for (const msg of messages) {
      let role = msg.role === 'user' ? 'user' : 'assistant';
      formattedMessages.push({ role, content: msg.content });
    }

    const groq = getGroq();

    const chatCompletion = await groq.chat.completions.create({
      messages: formattedMessages,
      model: "llama-3.3-70b-versatile",
      temperature: 0.7,
    });

    const reply = chatCompletion.choices[0]?.message?.content?.trim() || "عذراً، في مشكلة في الاتصال دلوقتي. جرب تاني كمان شوية! 🎬";
    res.json({ reply });
  } catch (error: any) {
    console.error("Chat error:", error);
    let errorMessage = "Failed to process chat";
    if (error.message && error.message.includes("API key not valid")) {
      errorMessage = "API key not valid";
    }
    res.status(500).json({ message: errorMessage, error: error.message, stack: error.stack });
  }
};

export const generateDescription = async (req: Request, res: Response) => {
  try {
    const { title } = req.body;

    if (!title) {
      return res.status(400).json({ message: "Title or concept is required" });
    }

    const groq = getGroq();

    const chatCompletion = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `You are a master copywriter for a premium cinematic apparel brand called "Cutscene". 
Write a compelling, SEO-friendly, and highly atmospheric product description for a premium hoodie inspired by the provided movie title or concept. 

Guidelines:
- The tone should be thrilling, immersive, and engaging, as if marketing a blockbuster movie.
- Focus on the "vibe", the aesthetic, and how wearing it makes the customer feel like the main character.
- Mention premium quality (e.g., heavyweight cotton, cinematic comfort).
- Keep it under 150 words. 
- Do not include introductory phrases like "Here is a description" or "Introducing". Start directly with the captivating copy.`
        },
        {
          role: "user",
          content: title
        }
      ],
      model: "llama-3.3-70b-versatile",
      temperature: 0.7,
    });

    const description = chatCompletion.choices[0]?.message?.content?.trim() || "";
    res.json({ description });
  } catch (error) {
    console.error("Generate description error:", error);
    res.status(500).json({ message: "Failed to generate description" });
  }
};

/** Suggests a product's name, and its film, from the design itself. */
export const suggestName = async (req: Request, res: Response) => {
  const { image, films } = req.body ?? {}, data = typeof image === "string" && image.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!data || data[2].length > 1_500_000) return res.status(400).json({ message: "الصورة مش واضحة للاقتراح" });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ message: "مفتاح Gemini مش متظبط على السيرفر" });
  const known: string[] = (Array.isArray(films) ? films : []).map(String).slice(0, 200);
  try {
    const response = await getGemini().models.generateContent({
      model: "gemini-3.6-flash",
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: data[1], data: data[2] } }, { text: `This is a printed design for a cinema merchandise shop. Answer in JSON: {"title": string, "film": string}.
title: the product's name in English, 1 to 4 words. If the design has a readable slogan or name, use exactly that. Otherwise name the character or thing it shows. No words like T-shirt, poster or design.
film: the one entry of this list it belongs to, copied exactly, or "" if none fits: ${JSON.stringify(known)}` }] }],
      config: { responseMimeType: "application/json" },
    });
    const found = JSON.parse((response.text || "{}").replace(/```(?:json)?/gi, "").trim());
    res.json({ title: String(found.title ?? "").trim().slice(0, 60), film: known.includes(found.film) ? found.film : "" });
  } catch (error: any) {
    console.error("Name suggestion failed:", error?.message ?? error);
    res.status(502).json({ message: "الذكاء الاصطناعي مش بيرد دلوقتي" });
  }
};

// --- Social Media AI Admin ---

export const getSocialPosts = async (req: Request, res: Response) => {
  try {
    const result = await db.execute("SELECT * FROM social_posts ORDER BY created_at DESC");
    res.json(result.rows);
  } catch (error: any) {
    console.error("Get social posts error:", error);
    res.status(500).json({ message: "Failed to fetch social posts", error: error.message });
  }
};

export const createSocialPost = async (req: Request, res: Response) => {
  try {
    const { title, platform, plan_date, caption, prompt, image_url, status } = req.body;
    if (!title || !platform) {
      return res.status(400).json({ message: "Title and platform are required" });
    }
    const id = `sp-${Date.now()}`;
    await db.execute({
      sql: `INSERT INTO social_posts (id, title, platform, plan_date, caption, prompt, image_url, status) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, title, platform, plan_date || "", caption || "", prompt || "", image_url || "", status || "draft"]
    });
    res.json({ success: true, id });
  } catch (error: any) {
    console.error("Create social post error:", error);
    res.status(500).json({ message: "Failed to save social post", error: error.message });
  }
};

export const updateSocialPost = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, platform, plan_date, caption, prompt, image_url, status } = req.body;
    
    await db.execute({
      sql: `UPDATE social_posts 
            SET title = ?, platform = ?, plan_date = ?, caption = ?, prompt = ?, image_url = ?, status = ?
            WHERE id = ?`,
      args: [title, platform, plan_date, caption, prompt, image_url, status, id]
    });
    res.json({ success: true });
  } catch (error: any) {
    console.error("Update social post error:", error);
    res.status(500).json({ message: "Failed to update social post", error: error.message });
  }
};

export const deleteSocialPost = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await db.execute({
      sql: "DELETE FROM social_posts WHERE id = ?",
      args: [id]
    });
    res.json({ success: true });
  } catch (error: any) {
    console.error("Delete social post error:", error);
    res.status(500).json({ message: "Failed to delete social post", error: error.message });
  }
};

export const generateSocialPlan = async (req: Request, res: Response) => {
  const { durationDays, theme, productsInfo, postFormat } = req.body;
  
  const formatInstruction = postFormat === "carousel"
    ? "Generate ALL posts as multi-slide CAROUSEL posts (3 to 4 slides per post), where slides are sequentially ordered and logically linked together with story continuity."
    : postFormat === "single"
    ? "Generate ALL posts as SINGLE IMAGE posts."
    : "Mix formats intelligently between single image posts and multi-slide carousel posts depending on topic depth.";

  const prompt = `You are the ultimate AI Social Media Brand Manager, Copywriter, and Visual Director for "Cutscene Brand" (premium cinematic apparel store).
Generate a social media campaign strategy and day-by-day plan/calendar for a period of ${durationDays || 5} days.
Campaign Theme: ${theme || "Eid Collection Launch"}
Preferred Post Format Strategy: ${formatInstruction}

Available Store Products Context (Recommend specific products from this list for each slide/post):
${productsInfo || "Custom movie hoodies and tees."}

Write highly captivating Instagram & Facebook posts in standard Egyptian Arabic dialect blended with cool cinematic English. It must be very interactive and fun. Write extreme visual detail in imageGenerationPrompt for AI generators.

If a post is a carousel, provide 3 to 4 slides where each slide has a clear narrative goal, a logical visual link to the previous slide, a specific recommended store product, and a COMPLETE detailed AI graphic image generation prompt.

You MUST respond ONLY with a clean, valid JSON object containing exactly the following schema, with NO backticks or extra text outside:
{
  "campaignConcept": "A short dramatic explanation of the campaign's artistic design approach and hook in Egyptian Arabic",
  "recommendedHashtags": ["#CutsceneBrand", "#WearCinema", "#EgyptianStreetwear"],
  "days": [
    {
      "dayNumber": 1,
      "topic": "Concept reveal / Teaser",
      "platform": "Instagram",
      "postFormat": "carousel", // "single" or "carousel"
      "caption": "Full post caption here in Egyptian Arabic + cinematic English",
      "recommendedProductTitle": "Name of primary store product used",
      "imageGenerationPrompt": "Full photorealistic cinematic lookbook prompt for the main post visual",
      "carouselSlides": [
        {
          "slideNumber": 1,
          "slideTitle": "Hook & Teaser",
          "narrativeLink": "افتتاحية مشوقة تجذب انتباه المشاهد للفيلم / المنتج المعروض",
          "recommendedProductTitle": "اسم المنتج الموصى به من المتجر لهذه الشريحة",
          "imageGenerationPrompt": "A highly detailed photorealistic 8k 35mm film prompt for slide 1..."
        },
        {
          "slideNumber": 2,
          "slideTitle": "Product Details & Texture",
          "narrativeLink": "انتقال سلس لاستعراض تفاصيل القماش والخياطة السينمائية للمنتج المذكور في الشريحة الأولى",
          "recommendedProductTitle": "اسم المنتج الموصى به من المتجر لهذه الشريحة",
          "imageGenerationPrompt": "Macro studio close-up photo prompt of heavy cotton texture and custom Cutscene woven label for slide 2..."
        },
        {
          "slideNumber": 3,
          "slideTitle": "Style & Vibe Combo",
          "narrativeLink": "ربط القطعة بإكسسوارات إضافية وتنسيق اللوك الكامل",
          "recommendedProductTitle": "اسم المنتج الموصى به من المتجر لهذه الشريحة",
          "imageGenerationPrompt": "Cinematic urban lookbook photo of a model wearing the full outfit in neon street lighting for slide 3..."
        },
        {
          "slideNumber": 4,
          "slideTitle": "Offer & Call to Action",
          "narrativeLink": "دعوة نهائية للشراء والاستفادة من عرض البندل أو الخصم مع رابط البايو",
          "recommendedProductTitle": "اسم المنتج الموصى به من المتجر لهذه الشريحة",
          "imageGenerationPrompt": "Minimalist movie ticket mockup with discount code EID-CUTSCENE printed on heavy cardstock for slide 4..."
        }
      ]
    }
  ]
}`;

  try {
    const ai = getGemini();
    console.log("Attempting to generate social plan using Gemini (gemini-3.6-flash)...");
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    const responseText = response.text || "{}";
    const cleanText = responseText.replace(/```json/gi, "").replace(/```/gi, "").trim();
    const parsed = JSON.parse(cleanText);
    res.json(parsed);

  } catch (geminiError: any) {
    console.warn("Gemini generation failed, falling back to Groq Llama:", geminiError.message || geminiError);
    
    try {
      const groq = getGroq();
      console.log("Attempting to generate social plan using Groq (llama-3.3-70b-versatile)...");
      const chatCompletion = await groq.chat.completions.create({
        messages: [
          {
            role: "system",
            content: "You are a helpful social media campaign manager. You must return only a valid JSON response matching the user requested schema. Do not output markdown backticks."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        model: "llama-3.3-70b-versatile",
        temperature: 0.7,
        response_format: { type: "json_object" }
      });

      const responseText = chatCompletion.choices[0]?.message?.content?.trim() || "{}";
      const cleanText = responseText.replace(/```json/gi, "").replace(/```/gi, "").trim();
      const parsed = JSON.parse(cleanText);
      res.json(parsed);

    } catch (groqError: any) {
      console.error("Both Gemini and Groq failed to generate social plan:", groqError);
      res.status(500).json({ 
        message: "Could not generate marketing plan. Both Gemini and Groq models are currently busy or unavailable.",
        error: groqError.message 
      });
    }
  }
};

export const generateSocialImage = async (req: Request, res: Response) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ message: "Prompt is required" });
    }

    const ai = getGemini();
    console.log("Generating social media image with prompt using gemini-3.1-flash-image:", prompt);

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image',
      contents: {
        parts: [{ text: `${prompt}. High-end commercial lookbook photography, studio cinematic lighting, cinematic framing, photorealistic, premium feel` }]
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1"
        }
      }
    });

    let base64Image = "";
    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          base64Image = part.inlineData.data;
          break;
        }
      }
    }

    if (!base64Image) {
      throw new Error("No image data returned from image generation model.");
    }

    // Save image to files
    const filename = `social-${Date.now()}.png`;
    const uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    const filepath = path.join(uploadDir, filename);
    fs.writeFileSync(filepath, Buffer.from(base64Image, 'base64'));

    const imageUrl = `/uploads/${filename}`;
    res.json({ imageUrl });

  } catch (error: any) {
    console.error("Generate social image error, falling back to cinematic Unsplash images:", error);
    
    // Premium cinematic background fallback list
    const fallbackImages = [
      "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&auto=format&fit=crop&q=80", // cinema camera
      "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&auto=format&fit=crop&q=80", // theater
      "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=800&auto=format&fit=crop&q=80", // cinema seats
      "https://images.unsplash.com/photo-1478760329108-5c3ed9d495a0?w=800&auto=format&fit=crop&q=80", // dark smoke neon
      "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800&auto=format&fit=crop&q=80", // neon street
      "https://images.unsplash.com/photo-1535016120720-40c646be5580?w=800&auto=format&fit=crop&q=80", // popcorn film reel
      "https://images.unsplash.com/photo-1542204172-e7052809aba6?w=800&auto=format&fit=crop&q=80", // cinema lights
      "https://images.unsplash.com/photo-1574267431647-1dd120aa9c6c?w=800&auto=format&fit=crop&q=80", // neon aesthetic
    ];

    const promptVal = req.body.prompt || "cinematic apparel";
    const randomIdx = Math.abs(promptVal.split("").reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0)) % fallbackImages.length;
    const imageUrl = fallbackImages[randomIdx];

    // Return successful fallback response so the app doesn't crash or break
    return res.json({ 
      imageUrl, 
      isFallback: true,
      message: "تم استخدام خلفية سينمائية مميزة لتجاوز حد الحصة المجانية لـ Gemini." 
    });
  }
};

// --- Digital Marketing AI Chat & Carousel Builder ---

export const marketingChat = async (req: Request, res: Response) => {
  try {
    const { messages, selectedProducts } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ message: "Messages array is required" });
    }

    let productsContext = "";
    if (selectedProducts && Array.isArray(selectedProducts) && selectedProducts.length > 0) {
      productsContext = "\n\nمنتجات من المتجر مخصصة لهذه الاستشارة التسويقية:\n" + 
        selectedProducts.map((p: any) => `- **${p.title}** (السعر: ${p.price} ج.م | القسم: ${p.franchise || p.genres || "عام"} | الصورة: ${p.image_main || p.image || 'غير متوفرة'})`).join("\n");
    }

    const systemPrompt = `أنت الخبير والمدير المباشر للتسويق الرقمي وإعلانات السوشيال ميديا لماركة "Cutscene Brand" (متجر مصري متقدم لبيع الملابس والمنتجات السينمائية الفاخرة مثل الهوديز، البوسترات، وشيتات الاستيكرات).
شخصيتك: احترافي جداً في التسويق الرقمي، خبير في إعلانات الفيسبوك والانستجرام والتيك توك، تكتب بلهجة مصرية تسويقية جذابة ومحفزة للشراء، مع استخدام رموز تعبيرية واقتراحات تسويقية قابلة للتطبيق مباشرة.

مهامك تشمل:
1. صياغة نصوص إعلانات (Ad Copy & Captions) قصيرة وطويلة مع Hooks قوية ومؤثرة.
2. وضع أفكار استراتيجية لحملات التخفيضات، البندلات، وعروض الشحن المجاني.
3. اقتراح أفكار فيديوهات ريلز وسيناريوهات قصيرة تحفز التفاعل وتحول المتابعين إلى مشترين.
4. تقديم نصائح لزيادة معدل التحويل (CR) وقيمة السلة (AOV).

أجب دائماً باللغة العربية مع مصطلحات إنجليزية تسويقية دارجة عند الحاجة.${productsContext}`;

    try {
      const ai = getGemini();
      const lastUserMsg = messages[messages.length - 1]?.content || "";
      const conversationHistory = messages.slice(0, -1).map(m => `${m.role === 'user' ? 'العميل' : 'المساعد'}: ${m.content}`).join('\n');

      const fullPrompt = `${systemPrompt}\n\nتاريخ المحادثة السابق:\n${conversationHistory}\n\nالعميل الآن يسأل: ${lastUserMsg}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: fullPrompt,
      });

      const reply = response.text || "عذراً، حدث خطأ أثناء تحليل الاستفسار التسويقي.";
      return res.json({ reply });
    } catch (geminiErr: any) {
      console.warn("Marketing chat Gemini failed, trying Groq fallback:", geminiErr.message);
      const groq = getGroq();
      const formattedMessages = [
        { role: "system", content: systemPrompt },
        ...messages.map((m: any) => ({
          role: m.role === "model" || m.role === "assistant" ? "assistant" : "user",
          content: m.content
        }))
      ];

      const completion = await groq.chat.completions.create({
        messages: formattedMessages as any,
        model: "llama-3.3-70b-versatile",
        temperature: 0.7,
      });

      const reply = completion.choices[0]?.message?.content || "عذراً، لم أتمكن من الحصول على الإجابة من نموذج الذكاء الاصطناعي.";
      return res.json({ reply });
    }
  } catch (error: any) {
    console.error("Marketing chat error:", error);
    res.status(500).json({ message: "حدث خطأ في معالجة شات التسويق الرقمي", error: error.message });
  }
};

export const generateCarouselSequence = async (req: Request, res: Response) => {
  try {
    const { theme, slideCount = 5, products, targetPlatform = "Instagram Carousel" } = req.body;

    let productsDetails = "منتجات عامة من متجر كوت سين";
    if (products && Array.isArray(products) && products.length > 0) {
      productsDetails = products.map((p: any, idx: number) => 
        `منتج ${idx + 1}: ${p.title} - السعر: ${p.price} ج.م - رابط الصورة: ${p.image_main || p.image || ''} - القسم: ${p.franchise || p.genres || ''}`
      ).join("\n");
    }

    const prompt = `أنت المخرج الفني ومدير التسويق البصري لماركة "Cutscene Brand".
قم بإنشاء سلسلة منشورات متسلسلة ومتناسقة بصرية وروائية (Cohesive Carousel / Slide Sequence) لـ ${targetPlatform}.
عدد السلايدز المطلوب: ${slideCount} سلايدات متسلسلة.
موضوع الحملة: ${theme || "عروض وخصومات سينمائية حصرية"}

تفاصيل المنتجات المختارة من المتجر للاستخدام في السلايدز:
${productsDetails}

قواعد التناسق والتسلسل المترابط (Visual & Narrative Continuity):
1. السلايد 1: Hook & Hero Visual (عنوان جذاب بصرياً يشد الانتباه ويدعو للسحب).
2. السلايد 2: Highlight & Features (تركيز على المنتج مع زاوية بصرية متناسقة مع السلايد الأولى).
3. السلايد 3: Cinematic Vibe & Story (إبراز الطابع السينمائي أو القصة مع الحفاظ على نفس الإضاءة والألوان).
4. السلايد 4: Style & Offer (عرض تنسيق الملابس أو الخصم مع الحفاظ على الهوية البصرية).
5. السلايد الأخير: Call To Action (دعوة واضحة للشراء ورابط المتجر).

يجب أن ترجع النتيجة كـ JSON كائن صحيح بنفس الصيغة التالية بالضبط ودون أي نص خارجي:
{
  "title": "عنوان السلسلة الإعلانية",
  "campaignTheme": "وصف الحملة والتناسق البصري",
  "hashtags": ["#CutsceneBrand", "#WearCinema"],
  "mainCaption": "الكابشن الكلي الشامل للمنشور على انستجرام مع هاشتاجات",
  "slides": [
    {
      "slideNumber": 1,
      "slideTitle": "عنوان الشريحة",
      "headline": "النص البارز داخل الصورة",
      "subhead": "النص الفرعي داخل الصورة",
      "productId": "id المنتج إن وجد",
      "productTitle": "اسم المنتج المستخدم",
      "imageUrl": "رابط الصورة المستخدمة للمنتج أو اترك فارغ للذكاء الاصطناعي",
      "visualStyleGuide": "وصف دقيق للتناسق البصري والإضاءة والألوان المطلوبة لضمان الترابط مع السلايد السابقة",
      "caption": "نص الكابشن الخاص بهذه الشريحة",
      "imagePrompt": "A highly detailed cinematic prompt for generating AI visual if needed, ensuring visual continuity with slide before"
    }
  ]
}`;

    const ai = getGemini();
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });

      const responseText = response.text || "{}";
      const cleanText = responseText.replace(/```json/gi, "").replace(/```/gi, "").trim();
      const parsed = JSON.parse(cleanText);
      return res.json(parsed);
    } catch (geminiErr: any) {
      console.warn("Carousel generation Gemini failed, fallback to Groq:", geminiErr.message);
      const groq = getGroq();
      const completion = await groq.chat.completions.create({
        messages: [
          { role: "system", content: "You are a visual social media director. Output valid JSON only matching the exact schema." },
          { role: "user", content: prompt }
        ],
        model: "llama-3.3-70b-versatile",
        temperature: 0.7,
        response_format: { type: "json_object" }
      });
      const responseText = completion.choices[0]?.message?.content?.trim() || "{}";
      const cleanText = responseText.replace(/```json/gi, "").replace(/```/gi, "").trim();
      const parsed = JSON.parse(cleanText);
      return res.json(parsed);
    }
  } catch (error: any) {
    console.error("Generate carousel sequence error:", error);
    res.status(500).json({ message: "حدث خطأ أثناء إنشاء السلسلة التسويقية", error: error.message });
  }
};


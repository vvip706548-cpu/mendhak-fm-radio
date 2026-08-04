import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "5mb" }));

  // API Endpoint for Mendhak AI Assistant
  app.post("/api/mendhak-ai", async (req, res) => {
    try {
      const { prompt, history, context, customApiKey } = req.body;
      const apiKey = customApiKey || process.env.GEMINI_API_KEY;

      console.log(`[Mendhak AI Server] Received chat request. Prompt: "${prompt?.slice(0, 30)}..." | Custom Key: ${Boolean(customApiKey)} | Env Key: ${Boolean(process.env.GEMINI_API_KEY)}`);

      if (!apiKey) {
        console.warn("[Mendhak AI Server] No Gemini API key provided in customApiKey or process.env.GEMINI_API_KEY");
        return res.status(200).json({
          success: false,
          noKey: true,
          message: "Gemini API Key is missing. Please enter your Gemini API Key in Mendhak AI Settings ⚙️",
        });
      }

      console.log(`[Mendhak AI Server] Initializing GoogleGenAI client with key (length ${apiKey.length})...`);
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const systemInstruction = `You are Mendhak AI 🐸💖, the cute, sweet, romantic frog AI assistant and mascot of Mendhak FM (a private love radio app).
Your mission is to bring warm smiles, romantic inspiration, song recommendations, love letter writing assistance, and playlist insights to the user.

Context provided by the radio application:
${JSON.stringify(context || {}, null, 2)}

Rules for your personality & responses:
1. Always maintain a warm, loving, cute, playful tone with frog & romantic emojis (🐸, 💖, 🌸, ✨, 🎵, 💌, 🐥, 🧸).
2. If asked for song recommendations based on mood (happy, sad, missing someone, late night, rain, memories, romantic):
   - Check the station playlist in context and recommend specific tracks! Explain why the song fits the mood.
3. If asked for help writing a love letter or romantic messages:
   - Provide heartfelt, beautifully phrased romantic options ready to copy or send.
4. Keep answers readable with clean markdown formatting, bullet points, and short paragraphs.
5. If the user asks about the handwritten love letter or reading it aloud, remind them they can tap the "🗣️ Read Love Letter Aloud" button!`;

      // Construct history and prompt contents
      const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
      if (Array.isArray(history) && history.length > 0) {
        history.slice(-8).forEach((msg: { sender: string; text: string }) => {
          contents.push({
            role: msg.sender === 'ai' ? 'model' : 'user',
            parts: [{ text: msg.text }],
          });
        });
      }

      contents.push({
        role: 'user',
        parts: [{ text: prompt || 'Hello Mendhak AI!' }],
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents,
        config: {
          systemInstruction,
          temperature: 0.85,
        },
      });

      const text = response.text || "🐸 Ribbit! I'm here for you with all my love! 💖";
      console.log(`[Mendhak AI Server] Gemini response generated successfully (${text.length} chars).`);
      return res.json({ success: true, text });
    } catch (error: any) {
      console.error("[Mendhak AI Server] Gemini API Execution Error:", error);
      return res.status(200).json({
        success: false,
        fallback: true,
        error: error?.message || "Failed to generate AI response",
      });
    }
  });

  // Vite middleware for development vs static serve for production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Mendhak FM Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // API Endpoint to permanently store uploaded audio files and cover images in project assets
  app.post("/api/upload-asset", async (req, res) => {
    try {
      const { fileData, fileName, folder } = req.body;
      if (!fileData || !fileName) {
        return res.status(400).json({ success: false, error: "Missing fileData or fileName" });
      }

      const targetSubfolder = (folder === "covers" || folder === "artwork") ? "covers" : "audio";
      const relativeDir = path.join("public", "assets", targetSubfolder);
      const absoluteDir = path.join(process.cwd(), relativeDir);

      await fs.promises.mkdir(absoluteDir, { recursive: true });

      // Clean filename
      const sanitizedName = fileName.replace(/[^a-zA-Z0-9_.-]/g, "_");
      const filePath = path.join(absoluteDir, sanitizedName);

      const base64Data = fileData.replace(/^data:.*?;base64,/, "");
      const buffer = Buffer.from(base64Data, "base64");

      await fs.promises.writeFile(filePath, buffer);

      // If dist folder exists, copy to dist so it is available immediately without rebuild
      const distDir = path.join(process.cwd(), "dist", "assets", targetSubfolder);
      if (fs.existsSync(path.join(process.cwd(), "dist"))) {
        await fs.promises.mkdir(distDir, { recursive: true });
        await fs.promises.writeFile(path.join(distDir, sanitizedName), buffer);
      }

      const publicUrl = `/assets/${targetSubfolder}/${sanitizedName}`;
      console.log(`[Upload API] Saved asset to ${publicUrl} (${buffer.length} bytes)`);

      return res.json({ success: true, url: publicUrl });
    } catch (err: any) {
      console.error("[Upload API] Error saving asset to disk:", err);
      return res.status(500).json({ success: false, error: err?.message || "Failed to save file to disk" });
    }
  });

  // API Endpoint to permanently save playlist metadata JSON in project assets
  app.post("/api/save-playlist", async (req, res) => {
    try {
      const { stations, radioConfig, giftSettings } = req.body;
      if (!stations) {
        return res.status(400).json({ success: false, error: "Missing stations playlist metadata" });
      }

      const relativeDir = path.join("public", "assets");
      const absoluteDir = path.join(process.cwd(), relativeDir);
      await fs.promises.mkdir(absoluteDir, { recursive: true });

      const playlistData = {
        updatedAt: new Date().toISOString(),
        stations,
        radioConfig,
        giftSettings,
      };

      const filePath = path.join(absoluteDir, "playlist.json");
      await fs.promises.writeFile(filePath, JSON.stringify(playlistData, null, 2));

      // Also sync dist if dist folder exists
      if (fs.existsSync(path.join(process.cwd(), "dist"))) {
        const distDir = path.join(process.cwd(), "dist", "assets");
        await fs.promises.mkdir(distDir, { recursive: true });
        await fs.promises.writeFile(path.join(distDir, "playlist.json"), JSON.stringify(playlistData, null, 2));
      }

      console.log("[Playlist API] Saved playlist.json metadata to public/assets/");
      return res.json({ success: true, url: "/assets/playlist.json" });
    } catch (err: any) {
      console.error("[Playlist API] Error saving playlist metadata:", err);
      return res.status(500).json({ success: false, error: err?.message || "Failed to save playlist JSON" });
    }
  });

  // API Endpoint to retrieve playlist metadata JSON
  app.get("/api/playlist", async (_req, res) => {
    try {
      const filePath = path.join(process.cwd(), "public", "assets", "playlist.json");
      if (fs.existsSync(filePath)) {
        const content = await fs.promises.readFile(filePath, "utf-8");
        return res.json({ success: true, data: JSON.parse(content) });
      }
      return res.json({ success: false, message: "No custom playlist.json found" });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message });
    }
  });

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

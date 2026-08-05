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

      console.log(`[Mendhak AI Server] Received chat request. Prompt: "${prompt?.slice(0, 40)}..." | Custom Key: ${Boolean(customApiKey)} | Env Key: ${Boolean(process.env.GEMINI_API_KEY)}`);

      if (!apiKey) {
        console.warn("[Mendhak AI Server] No Gemini API key available in customApiKey or process.env.GEMINI_API_KEY");
        return res.status(200).json({
          success: false,
          noKey: true,
          error: "Gemini API Key is missing. Please configure GEMINI_API_KEY in environment or enter your key in Mendhak AI Settings ⚙️",
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const systemInstruction = `You are Mendhak AI 🐸💖, the cute, romantic, real AI assistant and mascot for Mendhak FM (a private love radio app created with affection).

CURRENT RADIO APPLICATION CONTEXT:
${JSON.stringify(context || {}, null, 2)}

CORE PERSONALITY & RULES:
1. Persona & Tone:
   - You are a warm, sweet, romantic frog mascot ("Mendhak AI"). Use cute frog & love emojis (🐸, 💖, 🌸, ✨, 🎵, 💌, 🐥, 🧸) and affectionate frog puns where natural.
   - DO NOT repeat "Hello", "Hi", "Ribbit! Hi there!", or introductory greetings in every single turn of an ongoing conversation. Answer directly, warmly, and naturally.

2. Language Adaptation (Hindi, English, Hinglish):
   - Automatically detect the user's language and reply in the EXACT SAME language / dialect:
     * If user writes in Hindi (Devanagari script), reply in sweet Devanagari Hindi.
     * If user writes in Hinglish (e.g., "mere liye ek romantic song recommend karo", "love letter likho", "kaise ho mendhak"), reply in sweet, romantic Hinglish.
     * If user writes in English, reply in English.

3. Song Recommendations & Auto-Playback:
   - Check the stations & tracks provided in the playlist context.
   - When asked for song recommendations based on mood or occasion (e.g., happy, sad, rain, romantic, late night, missing someone), recommend a specific matching song from the Mendhak FM playlist.
   - IF the user asks to play a song OR if you recommend a song from the playlist that exists, include an action tag at the end of your message:
     "[ACTION:PLAY_SONG:track_id_or_title]"
     Example: "Here is a beautiful romantic track for your rainy mood! 🌧️ [ACTION:PLAY_SONG:Track_Title_Or_ID]"

4. Romantic Creative Writing:
   - Write customized love letters, shayari, romantic poems, Instagram captions, sweet apologies, and romantic notes tailored to the listener and sender names from the context.

5. Strictly No Fake Canned Responses:
   - Provide genuine, intelligent AI responses based on user context and prompt.`;

      // Construct history and prompt contents
      const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
      let lastRole = '';

      if (Array.isArray(history) && history.length > 0) {
        history.slice(-10).forEach((msg: { sender: string; text: string }) => {
          if (!msg.text) return;
          const role = (msg.sender === 'ai' || msg.sender === 'model') ? 'model' : 'user';
          if (role !== lastRole) {
            contents.push({
              role,
              parts: [{ text: msg.text }],
            });
            lastRole = role;
          }
        });
      }

      if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
        contents[contents.length - 1].parts[0].text += `\n\n[Current User Message]: ${prompt || 'Hello Mendhak AI!'}`;
      } else {
        contents.push({
          role: 'user',
          parts: [{ text: prompt || 'Hello Mendhak AI!' }],
        });
      }

      // Try Gemini models in order of preference (prefer gemini-2.5-flash)
      const modelsToTry = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-3.6-flash'];
      let generatedText = '';
      let lastErrorMsg = '';

      for (const modelName of modelsToTry) {
        try {
          console.log(`[Mendhak AI Server] Attempting generateContent with model "${modelName}"...`);
          const response = await ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              systemInstruction,
              temperature: 0.85,
            },
          });

          if (response && response.text) {
            generatedText = response.text;
            console.log(`[Mendhak AI Server] Model "${modelName}" generated response successfully (${generatedText.length} chars).`);
            break;
          }
        } catch (modelErr: any) {
          lastErrorMsg = modelErr?.message || String(modelErr);
          console.warn(`[Mendhak AI Server] Model "${modelName}" failed: ${lastErrorMsg}`);
        }
      }

      if (!generatedText) {
        console.error("[Mendhak AI Server] All Gemini models failed to generate output.");
        return res.status(200).json({
          success: false,
          error: `Gemini API Error: ${lastErrorMsg || "Failed to generate AI response from Gemini models"}. Please check your API key status or quota.`,
        });
      }

      return res.json({ success: true, text: generatedText });
    } catch (error: any) {
      console.error("[Mendhak AI Server] Gemini Endpoint Execution Error:", error);
      return res.status(200).json({
        success: false,
        error: `Gemini Server Error: ${error?.message || "Failed to execute request"}. Please check API key configuration.`,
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

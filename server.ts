import express from "express";
import path from "path";
import https from "https";
import { createServer as createViteServer } from "vite";
import TelegramBot from "node-telegram-bot-api";
import dotenv from "dotenv";

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, onSnapshot, setDoc, doc } from 'firebase/firestore';
import firebaseConfig from './firebase-applet-config.json';

dotenv.config();

// Initialize Firebase
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

// A simple in-memory store for tracks, synced with Firestore
let tracks: { id: string, name: string, file_id: string, thumb_file_id?: string }[] = [];

// Sync tracks from Firestore
onSnapshot(collection(db, "tracks"), (snapshot) => {
  tracks = snapshot.docs.map(doc => doc.data() as { id: string, name: string, file_id: string, thumb_file_id?: string });
}, (error) => {
  console.error("Failed to sync tracks from Firestore:", error);
});

async function saveTrackToFirestore(track: { id: string, name: string, file_id: string, thumb_file_id?: string }) {
  try {
    const dataToSave: any = {
      id: track.id,
      name: track.name,
      file_id: track.file_id,
      addedAt: Date.now()
    };
    if (track.thumb_file_id !== undefined) {
      dataToSave.thumb_file_id = track.thumb_file_id;
    }
    await setDoc(doc(db, "tracks", track.id), dataToSave);
  } catch (e) {
    console.error("Failed to save track to Firestore", e);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  let bot: TelegramBot | null = null;
  
  async function getFileLinkWithRetry(fileId: string, retries = 3): Promise<string> {
    for (let i = 0; i < retries; i++) {
      try {
        if (!bot) throw new Error("Bot not initialized");
        return await bot.getFileLink(fileId);
      } catch (e: any) {
        if (e.code === 'ETELEGRAM' && e.response && e.response.statusCode === 429 && i < retries - 1) {
          let retryAfter = 5;
          const retryMatch = e.message.match(/retry after (\d+)/i);
          if (retryMatch) {
            retryAfter = parseInt(retryMatch[1], 10);
          } else if (e.response.parameters?.retry_after) {
            retryAfter = e.response.parameters.retry_after;
          }
          console.warn(`Rate limited by Telegram on getFileLink. Retrying after ${retryAfter} seconds...`);
          await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
        } else {
          throw e; // rethrow if it's the last retry or not a 429
        }
      }
    }
    throw new Error("Failed to get file link after retries");
  }

  if (BOT_TOKEN) {
    bot = new TelegramBot(BOT_TOKEN, { 
      polling: true
    });
    
    bot.on("polling_error", (error: any) => {
      console.error(`Polling error: ${error.code} - ${error.response?.body?.description || error.message}`);
    });
    
    const handleMsg = (msg: TelegramBot.Message) => {
      const audio = msg.audio;
      const voice = msg.voice;
      
      if (audio) {
        const trackTitle = audio.title || audio.file_name || 'Unknown Track';
        const trackArtist = audio.performer || 'Unknown Artist';
        const track = {
          id: Date.now().toString() + Math.random(),
          name: `${trackArtist} - ${trackTitle}`,
          file_id: audio.file_id,
          thumb_file_id: audio.thumb?.file_id || (audio as any).thumbnail?.file_id
        };
        tracks.push(track);
        saveTrackToFirestore(track);
        if (msg.chat && msg.chat.type === "private") {
          bot?.sendMessage(msg.chat.id, `🎶 Added track: ${trackArtist} - ${trackTitle}`);
        }
      } else if (voice) {
        const track = {
          id: Date.now().toString() + Math.random(),
          name: `Voice Message - ${new Date(msg.date * 1000).toLocaleString()}`,
          file_id: voice.file_id
        };
        tracks.push(track);
        saveTrackToFirestore(track);
        if (msg.chat && msg.chat.type === "private") {
          bot?.sendMessage(msg.chat.id, `🎤 Added voice message to radio stream.`);
        }
      }
    };

    bot.on('message', handleMsg);
    bot.on('channel_post', handleMsg);

    console.log("Telegram Bot started. Forward audio messages to the bot or post in the channel to populate the radio!");
  } else {
    console.log("No TELEGRAM_BOT_TOKEN specified. The radio will be empty unless configured.");
  }

  // API endpoints
  app.get("/api/tracks", (req, res) => {
    res.json(tracks);
  });

  // Cache for Telegram file links to prevent 429 Too Many Requests
  const linkCache = new Map<string, { url: string, expires: number }>();

  app.get("/api/stream/:fileId", async (req, res) => {
    const fileId = req.params.fileId;
    if (!bot) {
      return res.status(500).json({ error: "No Telegram bot configured" });
    }
    
    try {
      let fileLink = "";
      const cached = linkCache.get(fileId);
      if (cached && cached.expires > Date.now()) {
        fileLink = cached.url;
      } else {
        fileLink = await getFileLinkWithRetry(fileId);
        // Cache for 50 minutes (Telegram links usually expire after 1 hour)
        linkCache.set(fileId, { url: fileLink, expires: Date.now() + 50 * 60 * 1000 });
      }
      
      const options = {
        headers: {} as Record<string, string>
      };
      
      if (req.headers.range) {
        options.headers['Range'] = req.headers.range;
      }

      https.get(fileLink, options, (telegramRes) => {
        res.writeHead(telegramRes.statusCode || 200, telegramRes.headers);
        telegramRes.pipe(res);
      }).on('error', (err) => {
        console.error("Error streaming from Telegram:", err);
        if (!res.headersSent) {
          res.status(500).json({ error: "Stream error" });
        }
      });

    } catch (err: any) {
      console.error("Telegram API GetFileLink error:", err.message);
      if (!res.headersSent) {
        res.status(500).json({ error: "Stream error or rate limit", details: err.message });
      }
    }
  });


  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Support Express v4 syntax as per instructions
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

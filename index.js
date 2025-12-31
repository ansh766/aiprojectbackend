import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import path from "path";
import axios from "axios";
import crypto from "node:crypto";
import JSZip from "jszip";
import { v4 as uuidv4 } from "uuid";

// Clerk Auth
import { ClerkExpressRequireAuth } from "@clerk/express";

// Models
import Chat from "./models/chat.js";
import UserChats from "./models/userChats.js";
import Publish from "./models/publish.js";
import { Prompt } from "./models/codeGenChat.js";

// DB Connection
import connectDB from "./config/db.js";
dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// ENV Validation
if (!process.env.CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) {
  console.error("❌ Clerk keys missing in .env");
  process.exit(1);
}

// Setup
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors({
  origin: ["http://localhost:5173","https://coderarmy-ai.netlify.app"],
  credentials: true
}));
app.use(express.json());

// DB Connect
await connectDB();

// ========== ROUTES START ==========

// Health Check
app.get("/", (req, res) => res.send("🚀 Backend Running!"));

// Create chat
app.post("/api/chats", ClerkExpressRequireAuth(), async (req, res) => {
  const userId = req.auth.userId;
  const { text } = req.body;

  const newChat = new Chat({
    userId,
    history: [{ role: "user", parts: [{ text }] }],
  });

  const saved = await newChat.save();
  await UserChats.findOneAndUpdate(
    { userId },
    { $push: { chats: { _id: saved._id, title: text.slice(0, 40) } } },
    { upsert: true }
  );

  res.send(saved._id);
});

// Get chats
app.get("/api/userchats", ClerkExpressRequireAuth(), async (req, res) => {
  const userId = req.auth.userId;
  const user = await UserChats.findOne({ userId });
  res.send(user?.chats || []);
});

// Update chat
app.put("/api/chats/:id", ClerkExpressRequireAuth(), async (req, res) => {
  const { question, answer, img } = req.body;
  const userId = req.auth.userId;

  const msgs = [
    ...(question ? [{ role: "user", parts: [{ text: question }], img }] : []),
    { role: "model", parts: [{ text: answer }] }
  ];

  await Chat.updateOne(
    { _id: req.params.id, userId },
    { $push: { history: { $each: msgs } } }
  );

  res.send({ status: "updated" });
});

// AI Route (Gemini)
app.post("/api/ai", ClerkExpressRequireAuth(), async (req, res) => {
  try {
    const { prompt } = req.body;
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateText?key=${process.env.GEMINI_API_KEY}`,
      { prompt }
    );
    res.send(response.data);
  } catch (err) {
    res.status(500).send({ error: err.message });
  }
});

// ZIP Download
app.post("/api/download-project", async (req, res) => {
  const { code, templateId } = req.body;
  const zip = new JSZip();

  zip.file("App.js", code);
  const data = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });

  res.set("Content-Type", "application/zip");
  res.set("Content-Disposition", `attachment; filename="project-${templateId}.zip"`);
  res.send(data);
});

// Error Handler
app.use((err, req, res, next) => {
  console.error("❌ Error:", err);
  res.status(500).json({ message: "Server Error", details: err.message });
});

// Start Server
app.listen(port, () => console.log(`🚀 Server live at http://localhost:${port}`));

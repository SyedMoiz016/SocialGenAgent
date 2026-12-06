import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import campaignRoutes from "./routes/campaignRoutes.js";
import contentRoutes from "./routes/contentRoutes.js";
import imageRoutes from "./routes/imageRoutes.js";
import socialRoutes from "./routes/socialRoutes.js";
import { startScheduler } from "./services/schedulerService.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const allowedOrigins = [
  process.env.FRONTEND_URL,
  "http://localhost:5173",
  "https://social-generation-ai-frontend.vercel.app",
  "https://social-gen-agent-five.vercel.app",
].filter(Boolean);

const corsOptions = {
  origin: allowedOrigins,
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

app.use(express.json({ limit: "25mb" }));

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SocialGenAgent API is running",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SocialGen AI backend is running.",
    databaseState: mongoose.connection.readyState,
  });
});

let isConnected = false;

async function ensureDatabaseConnection(req, res, next) {
  try {
    if (!isConnected && mongoose.connection.readyState !== 1) {
      await connectDB();
      isConnected = true;
    }

    next();
  } catch (error) {
    console.error("MongoDB connection error:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed.",
    });
  }
}

app.use("/api", ensureDatabaseConnection);

app.use("/api", authRoutes);
app.use("/api", analyticsRoutes);
app.use("/api", campaignRoutes);
app.use("/api", contentRoutes);
app.use("/api", imageRoutes);
app.use("/api", socialRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found.",
  });
});

app.use((error, req, res, next) => {
  console.error(error);

  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || "Internal server error.",
  });
});

// Run normally on your PC
if (process.env.VERCEL !== "1") {
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
        startScheduler();
      });
    })
    .catch((error) => {
      console.error("Server startup failed:", error.message);
      process.exit(1);
    });
}

// Used by Vercel
export default app;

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
import schedulerRoutes from "./routes/schedulerRoutes.js";
import cronRoutes from "./routes/cronRoutes.js";
import { handlePlatformCallback } from "./controllers/socialController.js";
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

// Cron jobs authenticate with CRON_SECRET, not the application's JWT. Mount
// this router before every private router so router-level protect middleware
// cannot intercept server-side publishing requests.
app.use("/api", cronRoutes);

// OAuth providers redirect here without the SocialGen JWT. Keep these
// callbacks outside the private social router so they can never pass through
// its protect middleware. The callback identifies the user from the validated,
// single-use OAuth state stored by the provider service.
function registerOAuthCallback(path, platform) {
  app.get(path, (req, res) => {
    // Explicit routes do not create req.params.platform like the old dynamic
    // route did, so provide the trusted platform from the server route itself.
    req.params.platform = platform;
    return handlePlatformCallback(req, res);
  });
}

registerOAuthCallback("/api/social/facebook/callback", "facebook");
registerOAuthCallback("/api/social/instagram/callback", "instagram");
registerOAuthCallback("/api/social/twitter/callback", "twitter");

app.use("/api", authRoutes);
app.use("/api", analyticsRoutes);
app.use("/api", campaignRoutes);
app.use("/api", contentRoutes);
app.use("/api", imageRoutes);
app.use("/api", socialRoutes);
app.use("/api", schedulerRoutes);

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

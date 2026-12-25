import mongoose from "mongoose";
import User from "../models/User.js";
import { normalizeEmail } from "../utils/emailValidation.js";

async function ensureNormalizedEmailIndex() {
  const conflicts = await User.aggregate([
    { $project: { normalized: { $toLower: { $trim: { input: "$email" } } } } },
    { $group: { _id: "$normalized", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);

  if (conflicts.length > 0) {
    const error = new Error("Duplicate normalized email records exist. Resolve the conflicts before enabling the unique email index.");
    error.statusCode = 500;
    throw error;
  }

  const users = await User.find({}).select("email +emailNormalized").lean();
  const updates = users
    .map((user) => ({ _id: user._id, normalized: normalizeEmail(user.email), current: user.emailNormalized }))
    .filter((user) => user.normalized && user.normalized !== user.current)
    .map((user) => ({ updateOne: { filter: { _id: user._id }, update: { $set: { emailNormalized: user.normalized } } } }));

  if (updates.length > 0) await User.bulkWrite(updates, { ordered: true });
  await User.collection.createIndex({ emailNormalized: 1 }, { unique: true, name: "user_email_normalized_unique" });
}

export async function connectDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI is not configured.");
  }

  try {
    const connection = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
    });

    await ensureNormalizedEmailIndex();

    console.log(`MongoDB connected: ${connection.connection.host}`);
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error;
  }
}

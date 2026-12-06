import jwt from "jsonwebtoken";
import User from "../models/User.js";

function createToken(user) {
  if (!process.env.JWT_SECRET) {
    const error = new Error("JWT_SECRET is not configured.");
    error.statusCode = 500;
    throw error;
  }

  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    }
  );
}

function serializeUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    organization: user.organization,
    role: user.role,
    profileImage: user.profileImage,
  };
}

export async function signup(req, res, next) {
  try {
    const { fullName, email, organization, password } = req.body;

    if (!fullName || !email || !password) {
      const error = new Error("Full name, email, and password are required.");
      error.statusCode = 400;
      throw error;
    }

    if (String(password).length < 6) {
      const error = new Error("Password must be at least 6 characters.");
      error.statusCode = 400;
      throw error;
    }

    const existingUser = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existingUser) {
      const error = new Error("An account with this email already exists.");
      error.statusCode = 409;
      throw error;
    }

    const user = await User.create({
      fullName,
      email,
      organization,
      password,
    });

    res.status(201).json({
      success: true,
      message: "Account created successfully.",
      token: createToken(user),
      user: serializeUser(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      const error = new Error("Email and password are required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      const error = new Error("Invalid email or password.");
      error.statusCode = 401;
      throw error;
    }

    res.status(200).json({
      success: true,
      message: "Login successful.",
      token: createToken(user),
      user: serializeUser(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    res.status(200).json({
      success: true,
      user: serializeUser(req.user),
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const { fullName, profileImage } = req.body;

    if (!fullName || !String(fullName).trim()) {
      const error = new Error("Full name is required.");
      error.statusCode = 400;
      throw error;
    }

    if (profileImage && !String(profileImage).startsWith("data:image/")) {
      const error = new Error("Profile image must be a valid image data URL.");
      error.statusCode = 400;
      throw error;
    }

    req.user.fullName = String(fullName).trim();
    req.user.profileImage = profileImage || "";
    await req.user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: serializeUser(req.user),
    });
  } catch (error) {
    next(error);
  }
}

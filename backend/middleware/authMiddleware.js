import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;

    if (!token) {
      // Diagnostic only: identify the protected endpoint without logging
      // authorization headers or query-string values.
      console.warn(`[auth] Missing token: ${req.method} ${req.baseUrl}${req.path}`);
      const error = new Error("Authentication token is required.");
      error.statusCode = 401;
      throw error;
    }

    if (!process.env.JWT_SECRET) {
      const error = new Error("JWT_SECRET is not configured.");
      error.statusCode = 500;
      throw error;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      const error = new Error("User account no longer exists.");
      error.statusCode = 401;
      throw error;
    }

    const authVersionChanged = decoded.authVersion !== undefined && decoded.authVersion !== (user.authVersion || 0);
    const legacyTokenRevoked = decoded.authVersion === undefined
      && user.passwordChangedAt
      && decoded.iat
      && Math.floor(user.passwordChangedAt.getTime() / 1000) > decoded.iat;
    if (authVersionChanged || legacyTokenRevoked) {
      const error = new Error("Your session has expired. Please log in again.");
      error.statusCode = 401;
      throw error;
    }

    if (user.isEmailVerified === false) {
      const error = new Error("Please verify your email before accessing this account.");
      error.statusCode = 403;
      throw error;
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      error.statusCode = 401;
      error.message = "Invalid or expired authentication token.";
    }

    next(error);
  }
}

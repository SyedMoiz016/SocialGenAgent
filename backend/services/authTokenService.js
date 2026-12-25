import jwt from "jsonwebtoken";

export function createToken(user) {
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
      authVersion: user.authVersion || 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

export function serializeUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    organization: user.organization,
    role: user.role,
    profileImage: user.profileImage,
  };
}

import nodemailer from "nodemailer";

function getTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) return null;

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: String(SMTP_PORT) === "465",
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

export async function sendPasswordResetEmail({ recipient, resetUrl }) {
  const transporter = getTransporter();
  if (!transporter) {
    const error = new Error("Password reset email service is not configured.");
    error.statusCode = 503;
    throw error;
  }

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: recipient,
    subject: "Reset your SocialGen AI password",
    text: `Use this link to reset your SocialGen AI password. It expires in 30 minutes: ${resetUrl}`,
    html: `<p>Use the link below to reset your SocialGen AI password.</p><p><a href="${resetUrl}">Reset password</a></p><p>This link expires in 30 minutes.</p>`,
  });
}

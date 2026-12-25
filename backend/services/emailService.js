import nodemailer from "nodemailer";
import { toEmailDeliveryError } from "./emailDeliveryErrors.js";

function getTransporter() {
  const user = process.env.EMAIL_USER || process.env.SMTP_USER;
  const pass = process.env.EMAIL_APP_PASSWORD || process.env.SMTP_PASS;
  const host = process.env.EMAIL_HOST || process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.EMAIL_PORT || process.env.SMTP_PORT || 465);
  if (!user || !pass) return null;

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function sender() {
  const address = process.env.EMAIL_USER || process.env.SMTP_USER;
  const name = process.env.EMAIL_FROM_NAME || "SocialGen AI";
  return { address, name, formatted: { name, address } };
}

export async function sendPasswordResetEmail({ recipient, resetUrl }) {
  const transporter = getTransporter();
  if (!transporter) {
    throw toEmailDeliveryError(new Error("Email service is not configured."));
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || sender().formatted,
      to: recipient,
      subject: "Reset your SocialGen AI password",
      text: `Use this link to reset your SocialGen AI password. It expires in 30 minutes: ${resetUrl}`,
      html: `<p>Use the link below to reset your SocialGen AI password.</p><p><a href="${resetUrl}">Reset password</a></p><p>This link expires in 30 minutes.</p>`,
    });
  } catch (error) {
    throw toEmailDeliveryError(error);
  }
}

export async function sendVerificationOtpEmail({ recipient, firstName, otp }) {
  const transporter = getTransporter();
  if (!transporter) {
    throw toEmailDeliveryError(new Error("Email service is not configured."));
  }

  const safeName = escapeHtml(firstName || "there");
  const safeOtp = escapeHtml(otp);
  const year = new Date().getFullYear();
  const expiryMinutes = Number(process.env.OTP_EXPIRY_MINUTES || 5);
  const from = sender().formatted;
  try {
    await transporter.sendMail({
      from,
      to: recipient,
      subject: "Verify Your Email Address | SocialGen AI",
      text: `Welcome to SocialGen AI, ${firstName || "there"}. Your verification code is ${otp}. It expires in ${expiryMinutes} minutes. If you did not create an account, ignore this email.`,
      html: `
        <div style="margin:0;background:#071426;padding:32px 16px;font-family:Arial,sans-serif;color:#e8eef8">
          <div style="max-width:560px;margin:0 auto;background:#0d2036;border:1px solid #263c5b;border-radius:18px;padding:32px">
            <div style="font-size:22px;font-weight:700;color:#ffffff">SocialGen AI</div>
            <div style="margin-top:8px;color:#9db0c8;font-size:13px">Marketing automation, made intelligent.</div>
            <h1 style="margin:28px 0 12px;color:#ffffff;font-size:26px">Verify Your Email</h1>
            <p style="color:#c0cee0;line-height:1.6">Welcome to SocialGen AI, ${safeName}. Enter the verification code below to confirm your email address.</p>
            <div style="margin:28px 0;padding:20px;text-align:center;border-radius:14px;background:#151d45;border:1px solid #a64cff55;color:#ffffff;font-size:34px;letter-spacing:8px;font-weight:800">${safeOtp}</div>
            <p style="color:#9db0c8;line-height:1.6">This code expires in ${expiryMinutes} minutes and can only be used once. For your security, do not share it with anyone.</p>
            <p style="color:#9db0c8;line-height:1.6">If you did not create a SocialGen AI account, you can safely ignore this email.</p>
            <p style="margin-top:28px;color:#c0cee0">Best regards,<br /><strong>SocialGen AI Team</strong></p>
            <div style="margin-top:28px;padding-top:18px;border-top:1px solid #263c5b;color:#70849e;font-size:12px">&copy; ${year} SocialGen AI. All rights reserved.</div>
          </div>
        </div>
      `,
    });
  } catch (error) {
    throw toEmailDeliveryError(error);
  }
}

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
  return { name, address };
}

function safePlainText(value, fallback = "") {
  return String(value || fallback).replace(/[\r\n\t]+/g, " ").trim();
}

function smtpCounts(info = {}) {
  return {
    acceptedCount: Array.isArray(info.accepted) ? info.accepted.length : 0,
    rejectedCount: Array.isArray(info.rejected) ? info.rejected.length : 0,
  };
}

function logSmtpAccepted(label, info) {
  console.info(`[email] ${label} SMTP submission accepted`, {
    ...smtpCounts(info),
    responseCode: Number.isInteger(info?.responseCode) ? info.responseCode : undefined,
  });
}

function logSmtpFailure(label, error) {
  console.warn(`[email] ${label} SMTP submission failed`, {
    code: error?.code || "UNKNOWN",
    responseCode: Number.isInteger(error?.responseCode) ? error.responseCode : undefined,
    acceptedCount: Array.isArray(error?.accepted) ? error.accepted.length : 0,
    rejectedCount: Array.isArray(error?.rejected) ? error.rejected.length : 0,
  });
}

async function sendMailOrThrow(transporter, label, message) {
  try {
    const info = await transporter.sendMail(message);
    if (Array.isArray(info?.rejected) && info.rejected.length > 0) {
      logSmtpFailure(label, info);
      throw toEmailDeliveryError(info);
    }
    logSmtpAccepted(label, info);
    return info;
  } catch (error) {
    if (error?.code === "EMAIL_RECIPIENT_REJECTED" || error?.code === "EMAIL_SERVICE_TEMPORARY_FAILURE") {
      throw error;
    }
    logSmtpFailure(label, error);
    throw toEmailDeliveryError(error);
  }
}

export async function sendPasswordResetEmail({ recipient, resetUrl }) {
  const transporter = getTransporter();
  if (!transporter) {
    throw toEmailDeliveryError(new Error("Email service is not configured."));
  }

  try {
    await sendMailOrThrow(transporter, "password-reset", {
      from: sender(),
      to: recipient,
      subject: "Reset your SocialGen AI password",
      text: `Use this link to reset your SocialGen AI password. It expires in 30 minutes: ${resetUrl}`,
      html: `<p>Use the link below to reset your SocialGen AI password.</p><p><a href="${resetUrl}">Reset password</a></p><p>This link expires in 30 minutes.</p>`,
    });
  } catch (error) {
    throw error;
  }
}

export function buildVerificationEmail({ firstName, otp, expiryMinutes = Number(process.env.OTP_EXPIRY_MINUTES || 5) }) {
  const safeName = escapeHtml(firstName || "there");
  const plainName = safePlainText(firstName, "there");
  const safeOtp = escapeHtml(otp);

  return {
    subject: "Your SocialGen AI verification code",
    text: `SocialGen AI\n\nVerify your email address\n\nHello ${plainName},\n\nUse the following verification code to complete your registration.\n\n${otp}\n\nThis code expires in ${expiryMinutes} minutes.\n\nIf you did not request this code, you can safely ignore this email.\n\nSocialGen AI Team`,
    html: `
      <div style="margin:0;background:#071426;padding:24px 12px;font-family:Arial,sans-serif;color:#e8eef8">
        <div style="max-width:480px;margin:0 auto;background:#0d2036;border:1px solid #263c5b;border-radius:12px;padding:24px">
          <div style="font-size:20px;font-weight:700;color:#ffffff">SocialGen AI</div>
          <h1 style="margin:24px 0 12px;color:#ffffff;font-size:23px">Verify your email address</h1>
          <p style="color:#c0cee0;line-height:1.5">Hello ${safeName},</p>
          <p style="color:#c0cee0;line-height:1.5">Use the following verification code to complete your registration.</p>
          <div style="margin:24px 0;padding:16px;text-align:center;border-radius:10px;background:#151d45;border:1px solid #6f6cff;color:#ffffff;font-size:30px;letter-spacing:7px;font-weight:700">${safeOtp}</div>
          <p style="color:#9db0c8;line-height:1.5">This code expires in ${expiryMinutes} minutes.</p>
          <p style="color:#9db0c8;line-height:1.5">If you did not request this code, you can safely ignore this email.</p>
          <p style="margin:24px 0 0;color:#c0cee0">SocialGen AI Team</p>
        </div>
      </div>
    `,
  };
}

export async function sendVerificationOtpEmail({ recipient, firstName, otp }) {
  const transporter = getTransporter();
  if (!transporter) {
    throw toEmailDeliveryError(new Error("Email service is not configured."));
  }

  try {
    await sendMailOrThrow(transporter, "verification", {
      from: sender(),
      to: recipient,
      ...buildVerificationEmail({ firstName, otp }),
    });
  } catch (error) {
    throw error;
  }
}

export async function sendSecurityOtpEmail({ recipient, firstName, otp }) {
  const transporter = getTransporter();
  if (!transporter) {
    throw toEmailDeliveryError(new Error("Email service is not configured."));
  }

  const safeName = escapeHtml(firstName || "there");
  const plainName = safePlainText(firstName, "there");
  const safeOtp = escapeHtml(otp);
  const expiryMinutes = Number(process.env.OTP_EXPIRY_MINUTES || 5);

  try {
    await sendMailOrThrow(transporter, "security", {
      from: sender(),
      to: recipient,
      subject: "Your SocialGen AI verification code",
      text: `SocialGen AI\n\nVerify your security action\n\nHello ${plainName},\n\nUse the following verification code to continue your SocialGen AI security action.\n\n${otp}\n\nThis code expires in ${expiryMinutes} minutes.\n\nIf you did not request this code, you can safely ignore this email.\n\nSocialGen AI Team`,
      html: `
        <div style="margin:0;background:#071426;padding:24px 12px;font-family:Arial,sans-serif;color:#e8eef8">
          <div style="max-width:480px;margin:0 auto;background:#0d2036;border:1px solid #263c5b;border-radius:12px;padding:24px">
            <div style="font-size:20px;font-weight:700;color:#ffffff">SocialGen AI</div>
            <h1 style="margin:24px 0 12px;color:#ffffff;font-size:23px">Verify your security action</h1>
            <p style="color:#c0cee0;line-height:1.5">Hello ${safeName},</p>
            <p style="color:#c0cee0;line-height:1.5">Use the following verification code to continue your SocialGen AI security action.</p>
            <div style="margin:24px 0;padding:16px;text-align:center;border-radius:10px;background:#151d45;border:1px solid #6f6cff;color:#ffffff;font-size:30px;letter-spacing:7px;font-weight:700">${safeOtp}</div>
            <p style="color:#9db0c8;line-height:1.5">This code expires in ${expiryMinutes} minutes.</p>
            <p style="color:#9db0c8;line-height:1.5">If you did not request this code, you can safely ignore this email.</p>
            <p style="margin:24px 0 0;color:#c0cee0">SocialGen AI Team</p>
          </div>
        </div>
      `,
    });
  } catch (error) {
    throw error;
  }
}

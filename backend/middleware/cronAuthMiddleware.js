import crypto from "node:crypto";

function bearerTokenFromHeader(authorization) {
  const match = /^Bearer\s+(.+)$/i.exec(String(authorization || "").trim());
  return match ? match[1] : "";
}

function secretsMatch(providedSecret, configuredSecret) {
  if (!providedSecret || !configuredSecret) return false;

  const provided = Buffer.from(String(providedSecret));
  const configured = Buffer.from(String(configuredSecret));
  return provided.length === configured.length && crypto.timingSafeEqual(provided, configured);
}

export function isValidCronAuthorization(req) {
  const configuredSecret = String(process.env.CRON_SECRET || "");
  const authorization = req.headers?.authorization || "";
  const providedSecret = bearerTokenFromHeader(authorization);
  const secretIsStrongEnough = configuredSecret.length >= 32;
  const credentialsMatch = secretIsStrongEnough && secretsMatch(providedSecret, configuredSecret);

  console.info(
    `[cron] auth: CRON_SECRET configured=${Boolean(configuredSecret)} ` +
    `authorization header present=${Boolean(String(authorization).trim())} ` +
    `credentials match=${credentialsMatch}`
  );

  return secretIsStrongEnough && credentialsMatch;
}

export function cronAuth(req, res, next) {
  console.info(`[cron] endpoint reached: ${req.method} ${req.baseUrl}${req.path}`);

  if (!isValidCronAuthorization(req)) {
    return res.status(401).json({
      success: false,
      message: "Cron authorization failed.",
    });
  }

  return next();
}

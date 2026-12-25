export function toEmailDeliveryError(error) {
  const explicitlyRejected = error?.code === "EENVELOPE"
    || (Array.isArray(error?.rejected) && error.rejected.length > 0)
    || (Number(error?.responseCode) >= 500 && Number(error?.responseCode) < 560);

  const mapped = new Error(
    explicitlyRejected
      ? "We couldn't send a verification code to this email address. Please check it and try again."
      : "Email verification is temporarily unavailable. Please try again later."
  );
  mapped.statusCode = explicitlyRejected ? 400 : 503;
  mapped.code = explicitlyRejected ? "EMAIL_RECIPIENT_REJECTED" : "EMAIL_SERVICE_TEMPORARY_FAILURE";
  return mapped;
}

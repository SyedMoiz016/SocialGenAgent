import dns from "node:dns/promises";

const TEMPORARY_DNS_CODES = new Set(["EAI_AGAIN", "ETIMEOUT", "ESERVFAIL", "EREFUSED", "ECONNREFUSED"]);

export async function validateEmailDomain(email) {
  const domain = String(email).split("@").pop().toLowerCase();
  let mxRecords = [];

  try {
    mxRecords = await dns.resolveMx(domain);
    if (mxRecords.some((record) => record.exchange === ".")) {
      return { status: "invalid", reason: "null-mx" };
    }
    if (mxRecords.length > 0) return { status: "valid" };
  } catch (error) {
    if (TEMPORARY_DNS_CODES.has(error.code)) return { status: "temporary", code: error.code };
    if (error.code !== "ENODATA" && error.code !== "ENOTFOUND" && error.code !== "NODATA") {
      return { status: "temporary", code: error.code || "DNS_ERROR" };
    }
  }

  try {
    await dns.lookup(domain);
    return { status: "valid", fallback: true };
  } catch (error) {
    if (TEMPORARY_DNS_CODES.has(error.code)) return { status: "temporary", code: error.code };
    return { status: "invalid", reason: "no-mail-host" };
  }
}

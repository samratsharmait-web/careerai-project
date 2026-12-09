const PASSWORD_HELP = "Use at least 15 characters and no more than 72 UTF-8 bytes.";

function text(value, max, min = 1) {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  return clean.length >= min && Buffer.byteLength(clean, "utf8") <= max ? clean : null;
}

function normalizeEmail(value) {
  const email = text(value, 254);
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.toLowerCase() : null;
}

function validNewPassword(value) {
  return typeof value === "string" && [...value].length >= 15 && Buffer.byteLength(value, "utf8") <= 72;
}

// Legacy passwords still authenticate. Stronger rules only apply when setting a new one.
function validExistingPassword(value) {
  return typeof value === "string" && value.length > 0 && Buffer.byteLength(value, "utf8") <= 1024;
}

function score(value) {
  if (typeof value !== "number" && (typeof value !== "string" || !/^\d+(?:\.\d+)?$/.test(value.trim()))) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 100 ? number : null;
}

function parseAnalysis(text, scoreKeys) {
  const result = JSON.parse(text.replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, "").trim());
  if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("Invalid analysis response");
  for (const key of scoreKeys) {
    const value = score(result[key]);
    if (value === null) throw new Error("Invalid analysis score");
    result[key] = value;
  }
  for (const [key, value] of Object.entries(result)) {
    if (scoreKeys.includes(key)) continue;
    if (typeof value !== "string" || Buffer.byteLength(value, "utf8") > 24000) delete result[key];
  }
  return result;
}

module.exports = { text, normalizeEmail, validNewPassword, validExistingPassword, PASSWORD_HELP, score, parseAnalysis };

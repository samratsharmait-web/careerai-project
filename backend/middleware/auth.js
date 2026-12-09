const jwt = require("jsonwebtoken");
const { createHash } = require("node:crypto");
const User = require("../models/user");
const RevokedSession = require("../models/revoked-session");

function tokenFingerprint(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function protect(req, res, next) {
  res.set("Cache-Control", "no-store");
  const invalid = () => res.status(401).json({ success: false, message: "Invalid or expired login token." });
  const header = req.headers.authorization;
  const match = typeof header === "string" && /^Bearer ([^\s]+)$/i.exec(header);
  if (!match || match[1].length > 4096) return invalid();

  let decoded;
  try {
    decoded = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof decoded?.id !== "string" || !/^[a-f0-9]{24}$/i.test(decoded.id) || !Number.isSafeInteger(decoded.exp)) {
      return invalid();
    }
  } catch {
    return invalid();
  }

  const fingerprint = tokenFingerprint(match[1]);
  try {
    const [user, revoked] = await Promise.all([
      User.findById(decoded.id).select("sessionVersion").lean(),
      RevokedSession.exists({ _id: fingerprint })
    ]);
    if (!user || revoked || (decoded.sv ?? 0) !== (user.sessionVersion ?? 0)) return invalid();
  } catch {
    return res.status(503).json({ success: false, message: "Authentication is temporarily unavailable." });
  }

  req.user = decoded;
  req.sessionFingerprint = fingerprint;
  next();
}

module.exports = protect;

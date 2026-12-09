const { createHmac, randomInt } = require("node:crypto");
const bcrypt = require("bcryptjs");
const { createRateLimiter } = require("./rate-limit");
const { normalizeEmail, validNewPassword, PASSWORD_HELP } = require("./validation");
const RECOVERY_RESPONSE = {
  success: true,
  message: "If an account exists for that email, a code will be sent."
};
const INVALID_CODE = {
  success: false,
  message: "Invalid or expired code. Request a new code if needed."
};

function createRecoveryHandlers({ User, attempts, sendCode, secret, expiryMinutes, now = Date.now }) {
  const takeLimit = createRateLimiter({ attempts, secret, now });
  function digest(purpose, value) {
    const key = secret();
    if (!key) throw new Error("Password recovery key is not configured");
    return createHmac("sha256", key).update(purpose).update("\0").update(value).digest("hex");
  }

  async function requestCode(req, res) {
    const email = normalizeEmail(req.body?.email);
    if (!email) return res.json({ success: false, message: "Enter a valid email address." });

    let allowed;
    try {
      allowed = await takeLimit("request-ip", req.ip, 12) && await takeLimit("request-email", email, 3);
    } catch {
      return res.status(503).json({ success: false, message: "Password recovery is unavailable. Try again later." });
    }

    // Keep account lookup and mail latency out of the public response.
    res.json(RECOVERY_RESPONSE);
    if (!allowed) return;

    try {
      const otp = String(randomInt(100000, 1000000));
      const resetOtpHash = digest("recovery-code", JSON.stringify([email, otp]));
      const minutes = expiryMinutes();
      const resetOtpExpires = new Date(now() + minutes * 60000);
      const user = await User.findOneAndUpdate({ email }, {
        $set: { resetOtpHash, resetOtpExpires },
        $unset: { resetOtp: 1 }
      });
      if (!user) return;
      try {
        await sendCode(user.email, otp, minutes);
      } catch {
        await User.updateOne({ _id: user._id, resetOtpHash }, { $unset: { resetOtpHash: 1, resetOtpExpires: 1 } });
        console.error("Password recovery email could not be delivered");
      }
    } catch {
      console.error("Password recovery request could not be processed");
    }
  }

  async function resetPassword(req, res) {
    const email = normalizeEmail(req.body?.email);
    const { otp, newPassword } = req.body || {};
    if (!email || typeof otp !== "string" || !/^\d{6}$/.test(otp.trim()) || typeof newPassword !== "string") {
      return res.json(INVALID_CODE);
    }
    if (!validNewPassword(newPassword)) {
      return res.json({ success: false, message: PASSWORD_HELP });
    }

    try {
      if (!await takeLimit("verify-ip", req.ip, 25) || !await takeLimit("verify-email", email, 5)) {
        return res.status(429).json({ success: false, message: "Too many verification attempts. Try again later." });
      }

      const resetOtpHash = digest("recovery-code", JSON.stringify([email, otp.trim()]));
      const match = () => ({ email, resetOtpHash, resetOtpExpires: { $gt: new Date(now()) } });
      if (!await User.exists(match())) return res.json(INVALID_CODE);

      const password = await bcrypt.hash(newPassword, 10);
      const updated = await User.updateOne(match(), {
        $set: { password },
        $inc: { sessionVersion: 1 },
        $unset: { resetOtp: 1, resetOtpHash: 1, resetOtpExpires: 1 }
      });
      if (!updated.modifiedCount) return res.json(INVALID_CODE);
      return res.json({ success: true, message: "Password reset successfully. Please login again." });
    } catch {
      return res.status(503).json({ success: false, message: "Password recovery is unavailable. Try again later." });
    }
  }

  return { requestCode, resetPassword };
}

module.exports = { createRecoveryHandlers };

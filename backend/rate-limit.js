const { createHmac } = require("node:crypto");

const WINDOW_MS = 15 * 60 * 1000;

function createRateLimiter({ attempts, secret, now = Date.now }) {
  return async function takeLimit(scope, value, maximum) {
    const bucket = Math.floor(now() / WINDOW_MS);
    const key = createHmac("sha256", secret())
      .update(JSON.stringify(["rate-limit", scope, value, bucket])).digest("hex");
    const filter = { _id: key, count: { $lt: maximum } };
    const update = {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date((bucket + 2) * WINDOW_MS) }
    };
    try {
      await attempts.findOneAndUpdate(filter, update, { upsert: true, returnDocument: "after" });
      return true;
    } catch (error) {
      if (error.code !== 11000) throw error;
      return Boolean(await attempts.findOneAndUpdate(filter, update, { returnDocument: "after" }));
    }
  };
}

module.exports = { createRateLimiter };

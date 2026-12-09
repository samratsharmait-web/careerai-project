const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },
    sessionVersion: { type: Number, default: 0 },
    // Retained only so legacy plaintext values can be unset during recovery.
    resetOtp: { type: String, select: false },
    resetOtpHash: { type: String, select: false },
    resetOtpExpires: { type: Date, select: false }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("User", userSchema);

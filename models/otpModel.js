import mongoose from "mongoose";

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true, lowercase: true, trim: true },
  phone: { type: String, required: true, trim: true },
  purpose: { type: String, enum: ["signup", "login", "reset"], required: true },
  otpHash: { type: String, required: true },
  payload: { type: Object, default: {} },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
});

const otpModel = mongoose.models.otp || mongoose.model("otp", otpSchema);

export default otpModel;

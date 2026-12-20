import mongoose from "mongoose";

const enquirySchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: "" },
    message: { type: String, required: true },
    seen: { type: Boolean, default: false },
    date: { type: Number, default: Date.now }
  },
  { timestamps: true }
);

const enquiryModel =
  mongoose.models.enquiry || mongoose.model("enquiry", enquirySchema);

export default enquiryModel;

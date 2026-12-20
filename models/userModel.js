import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  phone: { type: String, required: true, unique: true, trim: true },
  isVerified: { type: Boolean, default: true },
  image: { type: String, default: "" },
  cartData: { type: Object, default: {} },
  addresses: [
    {
      firstName: { type: String },
      lastName: { type: String },
      street: { type: String },
      city: { type: String },
      state: { type: String },
      zipcode: { type: String },
      country: { type: String },
      phone: { type: String },
      isDefault: { type: Boolean, default: false }
    }
  ],
}, { minimize: false, timestamps: true });

const userModel = mongoose.models.user || mongoose.model('user', userSchema);

export default userModel;

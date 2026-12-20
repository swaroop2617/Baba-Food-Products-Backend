import mongoose from 'mongoose';

const adminDeviceSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, unique: true },
    platform: { type: String, default: 'android' },
    updatedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

const adminDeviceModel =
  mongoose.models.adminDevice || mongoose.model('adminDevice', adminDeviceSchema);

export default adminDeviceModel;

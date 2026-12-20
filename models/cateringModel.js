import mongoose from 'mongoose';

const cateringSchema = new mongoose.Schema(
  {
    userId: { type: String, default: '' },
    name: { type: String, required: true },
    whatsapp: { type: String, required: true },
    address: { type: String, required: true },
    eventDate: { type: String, required: true },
    deliveryTime: { type: String, required: true },
    occasion: { type: String, default: '' },
    guestCount: { type: String, required: true },
    dietary: { type: String, required: true },
    notes: { type: String, default: '' },
    status: { type: String, default: 'New' },
    date: { type: Number, default: Date.now }
  },
  { timestamps: true }
);

const cateringModel =
  mongoose.models.catering || mongoose.model('catering', cateringSchema);

export default cateringModel;

import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    orderCode: { type: String, default: "" },
    userId: { type: String, required: true },
    items: { type: Array, required: true },
    amount: { type: Number, required: true },
    couponCode: { type: String, default: "" },
    discount: { type: Number, default: 0 },
    address: { type: Object, required: true },
    status: { type: String, required: true, default: 'Order Placed' },
    paymentMethod: { type: String, required: true },
    payment: { type: Boolean, required: true, default: false },
    paymentScreenshot: { type: String, default: "" },
    orderTime: { type: String, default: "" },
    date: { type: Number, required: true }
  },
  {
    timestamps: true
  }
);

orderSchema.index({ userId: 1, date: -1 });

const orderModel =
  mongoose.models.order || mongoose.model('order', orderSchema);

export default orderModel;

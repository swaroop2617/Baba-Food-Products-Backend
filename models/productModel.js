import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  image: { type: Array, required: true },
  category: { type: String, required: true },
  subCategory: { type: String, required: true },
  sellingType: { type: String, enum: ["grams", "packets"], default: "grams" },
  sizes: { type: Array, required: true },
  sizePrices: { type: Object, default: {} },
  bestseller: { type: Boolean },
  stockStatus: {
    type: String,
    enum: ["in_stock", "few_left", "out_of_stock"],
    default: "in_stock"
  },
  notifySubscribers: [
    {
      email: { type: String, required: true },
      name: { type: String, default: "" },
      userId: { type: String, default: "" },
      createdAt: { type: Number, default: Date.now }
    }
  ],
  reviews: [
    {
      userId: { type: String, required: true },
      userName: { type: String, required: true },
      rating: { type: Number, required: true, min: 1, max: 5 },
      comment: { type: String, required: true },
      date: { type: Number, default: Date.now }
    }
  ],
  date: { type: Number, required: true }
});

productSchema.index({ category: 1, bestseller: 1, date: -1 });
productSchema.index({ date: -1 });

const productModel = mongoose.models.product || mongoose.model("product", productSchema);

export default productModel;

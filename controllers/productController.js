import { cloudinary } from "../config/cloudinary.js";
import productModel from "../models/productModel.js";
import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import { broadcast } from "../utils/realtime.js";
import { catalogCache, invalidateCatalogCache } from "../utils/dsaCache.js";
import { sendBackInStockEmail } from "../utils/otpSender.js";
import validator from "validator";

// Add product
const addProduct = async (req, res) => {
  try {
    if (!req.files || !req.files.image1) {
      return res.json({ success: false, message: "No image uploaded" });
    }

    const { name, description, price, category, subCategory, sellingType, sizes, sizePrices, bestseller } = req.body;

    const image1 = req.files.image1?.[0];
    const image2 = req.files.image2?.[0];
    const image3 = req.files.image3?.[0];
    const image4 = req.files.image4?.[0];

    const images = await Promise.all(
      [image1, image2, image3, image4]
        .filter(Boolean)
        .map(async (file) => {
          const result = await cloudinary.uploader.upload(
            `data:${file.mimetype};base64,${file.buffer.toString("base64")}`,
            { folder: "cartly_products" }
          );
          return result.secure_url;
        })
    );

    const parsedSizes = typeof sizes === "string" ? JSON.parse(sizes || "[]") : (sizes || []);
    const parsedSizePrices = typeof sizePrices === "string" ? JSON.parse(sizePrices || "{}") : (sizePrices || {});
    const normalizedSellingType = sellingType === "packets" ? "packets" : "grams";

    const optionPrices = parsedSizes
      .map((s) => Number(parsedSizePrices[s]))
      .filter((n) => Number.isFinite(n) && n > 0);
    const basePrice = Number(price) || (optionPrices.length > 0 ? Math.min(...optionPrices) : 0);

    const productData = {
      name,
      description,
      price: basePrice,
      category,
      subCategory,
      sellingType: normalizedSellingType,
      sizes: parsedSizes,
      sizePrices: parsedSizePrices,
      bestseller: bestseller === "true" || bestseller === true,
      image: images,
      date: Date.now()
    };

    const product = new productModel(productData);
    await product.save();
    invalidateCatalogCache();
    broadcast('products_updated');

    res.json({ success: true, message: "Product Added" });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// List products (O(1) LRU-cached + lean query for high concurrency)
const listProduct = async (req, res) => {
  try {
    const cached = catalogCache.get('all_products');
    if (cached) {
      return res.json({ success: true, products: cached });
    }
    const products = await productModel.find({}).lean();
    catalogCache.set('all_products', products);
    res.json({ success: true, products });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Remove product
const removeProduct = async (req, res) => {
  try {
    await productModel.findByIdAndDelete(req.body.id);
    invalidateCatalogCache();
    broadcast('products_updated');
    res.json({ success: true, message: "Product Removed" });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// Single product info (O(1) LRU-cached)
const singleProduct = async (req, res) => {
  try {
    const { productId } = req.body;
    const cacheKey = `product:${productId}`;
    const cached = catalogCache.get(cacheKey);
    if (cached) {
      return res.json({ success: true, product: cached });
    }
    const product = await productModel.findById(productId).lean();
    if (product) catalogCache.set(cacheKey, product);
    res.json({ success: true, product });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Update product details
const updateProduct = async (req, res) => {
  try {
    const { id, name, description, price, category, subCategory, sellingType, sizes, sizePrices, bestseller, existingImages } = req.body;

    if (!id) {
      return res.json({ success: false, message: "Product ID is required" });
    }

    const existingProduct = await productModel.findById(id);
    if (!existingProduct) {
      return res.json({ success: false, message: "Product not found" });
    }

    const parsedSizes = typeof sizes === "string" ? JSON.parse(sizes || "[]") : (sizes || []);
    const parsedSizePrices = typeof sizePrices === "string" ? JSON.parse(sizePrices || "{}") : (sizePrices || {});
    const normalizedSellingType = sellingType === "packets" ? "packets" : "grams";

    const optionPrices = parsedSizes
      .map((s) => Number(parsedSizePrices[s]))
      .filter((n) => Number.isFinite(n) && n > 0);
    const basePrice = Number(price) || (optionPrices.length > 0 ? Math.min(...optionPrices) : 0);

    const updatedData = {
      name,
      description,
      price: basePrice,
      category,
      subCategory,
      sellingType: normalizedSellingType,
      sizes: parsedSizes,
      sizePrices: parsedSizePrices,
      bestseller: bestseller === "true" || bestseller === true,
    };

    const hasImagePayload = existingImages !== undefined || (req.files && Object.keys(req.files).length > 0);
    if (hasImagePayload) {
      const parsedExisting = typeof existingImages === "string"
        ? JSON.parse(existingImages || "[]")
        : Array.isArray(existingImages)
        ? existingImages
        : existingProduct.image || [];

      const slotUrls = await Promise.all(
        [0, 1, 2, 3].map(async (idx) => {
          const uploadedFile = req.files?.[`image${idx + 1}`]?.[0];
          if (uploadedFile) {
            const result = await cloudinary.uploader.upload(
              `data:${uploadedFile.mimetype};base64,${uploadedFile.buffer.toString("base64")}`,
              { folder: "cartly_products" }
            );
            return result.secure_url;
          }
          const kept = parsedExisting[idx];
          return typeof kept === "string" && kept.trim() ? kept : null;
        })
      );

      const finalImages = slotUrls.filter(Boolean);
      if (finalImages.length === 0) {
        return res.json({ success: false, message: "At least one product image is required" });
      }
      updatedData.image = finalImages;
    }

    const product = await productModel.findByIdAndUpdate(
      id,
      updatedData,
      { returnDocument: 'after' }
    );

    if (!product) {
      return res.json({ success: false, message: "Product not found" });
    }

    invalidateCatalogCache();
    broadcast('products_updated');
    res.json({ success: true, message: "Product Updated", product });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Check if logged-in user has a Delivered order for this product and whether they already reviewed it
const canReviewProduct = async (req, res) => {
  try {
    const userId = req.userId;
    const { productId } = req.body;

    const [deliveredOrder, product] = await Promise.all([
      orderModel.findOne({
        userId,
        status: "Delivered",
        "items._id": productId
      }),
      productModel.findById(productId).select("reviews")
    ]);

    const hasReviewed = Boolean(
      product?.reviews?.some((r) => r.userId === userId)
    );

    res.json({
      success: true,
      canReview: Boolean(deliveredOrder) && !hasReviewed,
      hasReviewed
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, canReview: false, hasReviewed: false, message: error.message });
  }
};

// Add a one-time verified-buyer review on a delivered product
const addProductReview = async (req, res) => {
  try {
    const userId = req.userId;
    const { productId, rating, comment } = req.body;

    if (!productId || !rating || !comment || !comment.trim()) {
      return res.json({ success: false, message: "Please select a rating and write your review." });
    }

    const numRating = Number(rating);
    if (numRating < 1 || numRating > 5) {
      return res.json({ success: false, message: "Rating must be between 1 and 5 stars." });
    }

    const deliveredOrder = await orderModel.findOne({
      userId,
      status: "Delivered",
      "items._id": productId
    });

    if (!deliveredOrder) {
      return res.json({
        success: false,
        message: "Only customers who have received this item (Delivered) can leave a review."
      });
    }

    const [product, user] = await Promise.all([
      productModel.findById(productId),
      userModel.findById(userId).select("name")
    ]);

    if (!product) {
      return res.json({ success: false, message: "Product not found" });
    }

    const reviews = product.reviews || [];
    const alreadyReviewed = reviews.some((r) => r.userId === userId);

    if (alreadyReviewed) {
      return res.json({
        success: false,
        message: "You have already reviewed this product."
      });
    }

    reviews.push({
      userId,
      userName: user?.name || "Verified Customer",
      rating: numRating,
      comment: comment.trim(),
      date: Date.now()
    });

    product.reviews = reviews;
    await product.save();
    invalidateCatalogCache();
    broadcast('products_updated');

    res.json({
      success: true,
      message: "Thank you for your review!",
      reviews: product.reviews
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Admin: update stock status ('in_stock' | 'few_left' | 'out_of_stock') and notify subscribers if back in stock
const updateStockStatus = async (req, res) => {
  try {
    const { id, stockStatus } = req.body;
    const allowed = new Set(["in_stock", "few_left", "out_of_stock"]);
    if (!id || !allowed.has(stockStatus)) {
      return res.json({ success: false, message: "Invalid product ID or stock status." });
    }

    const existing = await productModel.findById(id);
    if (!existing) {
      return res.json({ success: false, message: "Product not found." });
    }

    const prevStatus = existing.stockStatus || "in_stock";
    const subscribers = Array.isArray(existing.notifySubscribers) ? [...existing.notifySubscribers] : [];

    existing.stockStatus = stockStatus;
    if (prevStatus === "out_of_stock" && stockStatus !== "out_of_stock" && subscribers.length > 0) {
      existing.notifySubscribers = [];
    }
    await existing.save();

    invalidateCatalogCache();
    broadcast('products_updated');

    if (prevStatus === "out_of_stock" && stockStatus !== "out_of_stock" && subscribers.length > 0) {
      const uniqueEmails = new Map();
      for (const sub of subscribers) {
        const em = String(sub.email || "").trim().toLowerCase();
        if (em && !uniqueEmails.has(em)) {
          uniqueEmails.set(em, sub.name || "Valued Customer");
        }
      }
      void Promise.allSettled(
        Array.from(uniqueEmails.entries()).map(([email, name]) =>
          sendBackInStockEmail({
            product: existing,
            userEmail: email,
            userName: name,
            frontendUrl: "https://mvx4xlkm-5173.inc1.devtunnels.ms",
          })
        )
      );
    }

    res.json({ success: true, message: "Stock status updated.", stockStatus });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// User: subscribe for back-in-stock notification
const subscribeStockNotify = async (req, res) => {
  try {
    const { productId, email, name, userId } = req.body;
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!productId || !validator.isEmail(cleanEmail)) {
      return res.json({ success: false, message: "Please provide a valid email address." });
    }

    const product = await productModel.findById(productId);
    if (!product) {
      return res.json({ success: false, message: "Product not found." });
    }

    const list = Array.isArray(product.notifySubscribers) ? product.notifySubscribers : [];
    const exists = list.some((s) => String(s.email || "").trim().toLowerCase() === cleanEmail);
    if (!exists) {
      list.push({
        email: cleanEmail,
        name: String(name || "").trim(),
        userId: String(userId || "").trim(),
        createdAt: Date.now(),
      });
      product.notifySubscribers = list;
      await product.save();
    }

    res.json({
      success: true,
      message: `We'll email ${cleanEmail} as soon as ${product.name} is back in stock!`,
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

export {
  listProduct,
  addProduct,
  removeProduct,
  singleProduct,
  updateProduct,
  canReviewProduct,
  addProductReview,
  updateStockStatus,
  subscribeStockNotify,
};

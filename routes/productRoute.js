import express from "express";
import multer from "multer";
import { listProduct, addProduct, removeProduct, singleProduct, updateProduct, canReviewProduct, addProductReview, updateStockStatus, subscribeStockNotify } from "../controllers/productController.js";
import adminAuth from "../middleware/adminAuth.js";
import auth from "../middleware/auth.js";

const productRouter = express.Router();
const storage = multer.memoryStorage();
const upload = multer({ storage });

productRouter.post(
  '/add',
  adminAuth,
  upload.fields([
    { name: 'image1', maxCount: 1 },
    { name: 'image2', maxCount: 1 },
    { name: 'image3', maxCount: 1 },
    { name: 'image4', maxCount: 1 }
  ]),
  addProduct
);

productRouter.post('/remove', adminAuth, removeProduct);
productRouter.post(
  '/update',
  adminAuth,
  upload.fields([
    { name: 'image1', maxCount: 1 },
    { name: 'image2', maxCount: 1 },
    { name: 'image3', maxCount: 1 },
    { name: 'image4', maxCount: 1 }
  ]),
  updateProduct
);
productRouter.post('/single', singleProduct);
productRouter.get('/list', listProduct);
productRouter.post('/can-review', auth, canReviewProduct);
productRouter.post('/review', auth, addProductReview);
productRouter.post('/stock', adminAuth, updateStockStatus);
productRouter.post('/notify-stock', subscribeStockNotify);

export default productRouter;

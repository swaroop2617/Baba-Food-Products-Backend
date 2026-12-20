import express from 'express';
import multer from 'multer';
import {
  placeOrder,
  placeOrderOnline,
  allOrders,
  userOrders,
  updateStatus,
  verifyPaymentAdmin,
  getFirstOrderStatus,
  validateCoupon
} from '../controllers/orderController.js';
import adminAuth from '../middleware/adminAuth.js';
import authUser from '../middleware/auth.js';

const orderRouter = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// Admin Features
orderRouter.post('/list', adminAuth, allOrders);
orderRouter.post('/status', adminAuth, updateStatus);
orderRouter.post('/verify-payment', adminAuth, verifyPaymentAdmin);

// Payment Features (COD + Online Payment QR & Screenshot)
orderRouter.post('/place', authUser, placeOrder);
orderRouter.post('/online', authUser, upload.single('screenshot'), placeOrderOnline);

// User Feature
orderRouter.post('/userorders', authUser, userOrders);
orderRouter.post('/first-order-status', authUser, getFirstOrderStatus);
orderRouter.post('/validate-coupon', authUser, validateCoupon);

export default orderRouter;

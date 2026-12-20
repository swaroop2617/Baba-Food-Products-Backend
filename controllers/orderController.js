import orderModel from '../models/orderModel.js';
import userModel from '../models/userModel.js';
import { cloudinary } from '../config/cloudinary.js';
import crypto from 'crypto';
import { broadcast } from '../utils/realtime.js';
import { sendOrderStatusEmail } from '../utils/otpSender.js';
import { notifyAdminNewOrder } from '../utils/pushNotifier.js';

const formatOrderTimeIST = (timestamp) => {
  const ts = Number(timestamp || Date.now());
  return new Date(ts)
    .toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
    .toUpperCase();
};

const notifyOrderStatus = async ({ order, status, req }) => {
  try {
    if (!order) return;
    const user = order.userId
      ? await userModel.findById(order.userId).select('email name').lean()
      : null;
    const userEmail = order.address?.email || user?.email;
    if (!userEmail) return;
    const addrName = [order.address?.firstName, order.address?.lastName]
      .filter(Boolean)
      .join(' ')
      .trim();
    const userName = addrName || user?.name || 'Valued Customer';
    const frontendUrl = 'https://mvx4xlkm-5173.inc1.devtunnels.ms';
    await sendOrderStatusEmail({ order, userEmail, userName, status, frontendUrl });
  } catch (err) {
    console.error('notifyOrderStatus error:', err.message);
  }
};

const generateOrderCode = () => {
  return 'HB-' + crypto.randomBytes(3).toString('hex').toUpperCase();
};

const COD_EXTRA_FEE = 10;
const MIN_CHECKOUT_SUBTOTAL = 149;
const getDeliveryCharge = (itemsSubtotal) => (Number(itemsSubtotal || 0) > 500 ? 0 : 30);

const FIRST_ORDER_COUPONS = {
  BFPFIRST50: { minSubtotal: 249, discount: 50 },
  BFPFIRST100: { minSubtotal: 499, discount: 100 },
  BFPFIRST70: { minSubtotal: 249, discount: 50 },
  BFPFIRST150: { minSubtotal: 499, discount: 100 }
};

const computeItemsSubtotal = (items = []) => {
  return items.reduce((sum, item) => {
    return sum + Number(item?.price || 0) * Number(item?.quantity || 1);
  }, 0);
};

const countUserNonCancelledOrders = async (userId) => {
  const user = await userModel.findById(userId).select('email phone');
  const orConditions = [{ userId }];
  if (user?.email) orConditions.push({ 'address.email': user.email });
  if (user?.phone) orConditions.push({ 'address.phone': user.phone });
  return orderModel.countDocuments({
    $or: orConditions,
    status: { $ne: 'Cancelled' }
  });
};

const validateFirstOrderCoupon = async ({ userId, couponCode, subtotal }) => {
  const code = String(couponCode || '').trim().toUpperCase();
  if (!code) {
    return { valid: true, couponCode: '', discount: 0 };
  }

  const rule = FIRST_ORDER_COUPONS[code];
  if (!rule) {
    return { valid: false, message: 'Invalid coupon code.' };
  }

  if (!userId) {
    return { valid: false, message: 'Please login with a verified account to use this coupon.' };
  }

  const existingOrdersCount = await countUserNonCancelledOrders(userId);

  if (existingOrdersCount > 0) {
    return {
      valid: false,
      message: 'This offer is only valid on the 1st order for your account.'
    };
  }

  if (Number(subtotal) < rule.minSubtotal) {
    return {
      valid: false,
      message: `Order subtotal must be ₹${rule.minSubtotal} or more to apply ${code}.`
    };
  }

  return { valid: true, couponCode: code, discount: rule.discount };
};

// Check whether logged-in user is eligible for 1st-order coupons
const getFirstOrderStatus = async (req, res) => {
  try {
    const userId = req.userId;
    const existingOrdersCount = await countUserNonCancelledOrders(userId);
    res.json({ success: true, isFirstOrder: existingOrdersCount === 0 });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Validate coupon code for checkout preview
const validateCoupon = async (req, res) => {
  try {
    const userId = req.userId;
    const { couponCode, subtotal } = req.body;
    const result = await validateFirstOrderCoupon({ userId, couponCode, subtotal });
    if (!result.valid) {
      return res.json({ success: false, message: result.message });
    }
    res.json({
      success: true,
      couponCode: result.couponCode,
      discount: result.discount,
      message: `Coupon ${result.couponCode} applied! You save ₹${result.discount}.`
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Placing orders using COD Method
const placeOrder = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const { items, address, isBuyNow, couponCode } = req.body;

    const itemsSubtotal = computeItemsSubtotal(items);
    if (itemsSubtotal < MIN_CHECKOUT_SUBTOTAL) {
      return res.json({
        success: false,
        message: `Minimum order value for checkout is ₹${MIN_CHECKOUT_SUBTOTAL}. Add ₹${MIN_CHECKOUT_SUBTOTAL - itemsSubtotal} more or try our Value Combos!`
      });
    }
    const couponCheck = await validateFirstOrderCoupon({
      userId,
      couponCode,
      subtotal: itemsSubtotal
    });

    if (!couponCheck.valid) {
      return res.json({ success: false, message: couponCheck.message });
    }

    const deliveryCharge = getDeliveryCharge(itemsSubtotal);
    const finalAmount = Math.max(0, itemsSubtotal + deliveryCharge + COD_EXTRA_FEE - couponCheck.discount);

    const now = Date.now();
    const orderData = {
      orderCode: generateOrderCode(),
      userId,
      items,
      address,
      amount: finalAmount,
      couponCode: couponCheck.couponCode,
      discount: couponCheck.discount,
      paymentMethod: "COD",
      payment: false,
      orderTime: formatOrderTimeIST(now),
      date: now
    };

    const newOrder = new orderModel(orderData);
    await newOrder.save();

    if (!isBuyNow) {
      await userModel.findByIdAndUpdate(userId, { cartData: {} });
    }

    broadcast('orders_updated');
    void notifyOrderStatus({ order: newOrder, status: 'Order Placed', req });
    void notifyAdminNewOrder(newOrder);
    res.json({ success: true, message: "Order Placed Successfully" });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Placing orders using Online Payment (UPI QR + Payment Screenshot Upload)
const placeOrderOnline = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;

    if (!req.file) {
      return res.json({ success: false, message: "Please upload payment screenshot" });
    }

    const items = typeof req.body.items === 'string' ? JSON.parse(req.body.items) : req.body.items;
    const address = typeof req.body.address === 'string' ? JSON.parse(req.body.address) : req.body.address;
    const couponCode = req.body.couponCode || '';
    const isBuyNow = req.body.isBuyNow === 'true' || req.body.isBuyNow === true;

    const itemsSubtotal = computeItemsSubtotal(items);
    if (itemsSubtotal < MIN_CHECKOUT_SUBTOTAL) {
      return res.json({
        success: false,
        message: `Minimum order value for checkout is ₹${MIN_CHECKOUT_SUBTOTAL}. Add ₹${MIN_CHECKOUT_SUBTOTAL - itemsSubtotal} more or try our Value Combos!`
      });
    }
    const couponCheck = await validateFirstOrderCoupon({
      userId,
      couponCode,
      subtotal: itemsSubtotal
    });

    if (!couponCheck.valid) {
      return res.json({ success: false, message: couponCheck.message });
    }

    const deliveryCharge = getDeliveryCharge(itemsSubtotal);
    const finalAmount = Math.max(0, itemsSubtotal + deliveryCharge - couponCheck.discount);

    const uploadResult = await cloudinary.uploader.upload(
      `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`,
      { folder: "homebites_payments" }
    );

    const now = Date.now();
    const orderData = {
      orderCode: generateOrderCode(),
      userId,
      items,
      address,
      amount: finalAmount,
      couponCode: couponCheck.couponCode,
      discount: couponCheck.discount,
      paymentMethod: "Online Payment",
      payment: false,
      paymentScreenshot: uploadResult.secure_url,
      orderTime: formatOrderTimeIST(now),
      date: now
    };

    const newOrder = new orderModel(orderData);
    await newOrder.save();

    if (!isBuyNow) {
      await userModel.findByIdAndUpdate(userId, { cartData: {} });
    }

    broadcast('orders_updated');
    void notifyOrderStatus({ order: newOrder, status: 'Order Placed', req });
    void notifyAdminNewOrder(newOrder);
    res.json({
      success: true,
      message: "Payment Screenshot Uploaded & Order Placed!",
      orderId: newOrder._id
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// All orders data for admin panel (oldest-first so client .reverse() shows newest first)
const allOrders = async (req, res) => {
  try {
    const rawOrders = await orderModel.find({}).sort({ date: 1 }).lean();
    const orders = rawOrders.map((o) => ({
      ...o,
      orderTime: o.orderTime || formatOrderTimeIST(o.date)
    }));
    res.json({ success: true, orders });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// User Order Data for Frontend (newest first using { userId, date } index)
const userOrders = async (req, res) => {
  try {
    const orders = await orderModel
      .find({ userId: req.userId })
      .sort({ date: -1, createdAt: -1 })
      .lean();
    res.json({ success: true, orders });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Update Order Status for Admin Panel
const updateStatus = async (req, res) => {
  try {
    const { orderId, status } = req.body;
    const updatedOrder = await orderModel.findByIdAndUpdate(
      orderId,
      { status },
      { returnDocument: 'after' }
    ).lean();
    broadcast('orders_updated');
    if (updatedOrder) {
      void notifyOrderStatus({ order: updatedOrder, status, req });
    }
    res.json({ success: true, message: "Status Updated" });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Verify or unverify online payment screenshot for Admin Panel
const verifyPaymentAdmin = async (req, res) => {
  try {
    const { orderId, payment } = req.body;
    await orderModel.findByIdAndUpdate(orderId, { payment: Boolean(payment) });
    broadcast('orders_updated');
    res.json({
      success: true,
      message: payment ? "Payment Marked as Verified" : "Payment Marked as Pending"
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

export {
  placeOrder,
  placeOrderOnline,
  allOrders,
  userOrders,
  updateStatus,
  verifyPaymentAdmin,
  getFirstOrderStatus,
  validateCoupon
};

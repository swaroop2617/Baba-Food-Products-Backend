import userModel from "../models/userModel.js";
import otpModel from "../models/otpModel.js";
import enquiryModel from "../models/enquiryModel.js";
import adminDeviceModel from "../models/adminDeviceModel.js";
import bcrypt from "bcrypt";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import validator from "validator";
import { cloudinary } from "../config/cloudinary.js";
import { broadcast } from "../utils/realtime.js";
import { normalizePhone, sendEmailOtp } from "../utils/otpSender.js";

const createToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET);
};

const isValidIndianPhone = (digits) => /^[6-9]\d{9}$/.test(digits);

// Send Email OTP for Sign Up (checks unique email & unique phone)
const sendSignupOtp = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedPhone = normalizePhone(phone);

    if (!name || !normalizedEmail || !normalizedPhone || !password) {
      return res.json({ success: false, message: "Name, email, phone number, and password are required." });
    }
    if (!validator.isEmail(normalizedEmail)) {
      return res.json({ success: false, message: "Please enter a valid email address." });
    }
    if (!isValidIndianPhone(normalizedPhone)) {
      return res.json({ success: false, message: "Please enter a valid 10-digit mobile number." });
    }
    if (password.length < 8) {
      return res.json({ success: false, message: "Password must be at least 8 characters." });
    }

    const existingEmail = await userModel.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.json({ success: false, message: "An account with this email already exists." });
    }

    const existingPhone = await userModel.findOne({ phone: normalizedPhone });
    if (existingPhone) {
      return res.json({ success: false, message: "An account with this phone number already exists." });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    await otpModel.deleteMany({ email: normalizedEmail, purpose: "signup" });
    await otpModel.create({
      email: normalizedEmail,
      phone: normalizedPhone,
      purpose: "signup",
      otpHash,
      payload: { name: String(name).trim(), passwordHash },
      attempts: 0,
      expiresAt
    });

    const delivery = await sendEmailOtp({ email: normalizedEmail, otp });
    if (!delivery.sent) {
      await otpModel.deleteMany({ email: normalizedEmail, purpose: "signup" });
      return res.json({
        success: false,
        message: delivery.error || "Failed to send verification email. Please try again later."
      });
    }

    res.json({
      success: true,
      message: `Verification OTP sent to ${normalizedEmail}.`
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Verify Email OTP and create verified user account
const verifySignupOtp = async (req, res) => {
  try {
    const { email, phone, otp } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedPhone = normalizePhone(phone);
    const cleanOtp = String(otp || "").trim();

    if (!normalizedEmail || !normalizedPhone || !cleanOtp) {
      return res.json({ success: false, message: "Email, phone number, and OTP are required." });
    }

    const record = await otpModel.findOne({ email: normalizedEmail, phone: normalizedPhone, purpose: "signup" });
    if (!record || record.expiresAt < new Date()) {
      return res.json({ success: false, message: "OTP expired or not found. Please request a new OTP." });
    }

    if (record.attempts >= 5) {
      await otpModel.deleteOne({ _id: record._id });
      return res.json({ success: false, message: "Too many incorrect attempts. Please request a new OTP." });
    }

    const isMatch = await bcrypt.compare(cleanOtp, record.otpHash);
    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      return res.json({ success: false, message: "Invalid OTP. Please check your email and try again." });
    }

    const duplicate = await userModel.findOne({
      $or: [{ email: normalizedEmail }, { phone: normalizedPhone }]
    });
    if (duplicate) {
      await otpModel.deleteOne({ _id: record._id });
      return res.json({ success: false, message: "An account with this email or phone number already exists." });
    }

    const newUser = new userModel({
      name: record.payload.name,
      email: normalizedEmail,
      phone: normalizedPhone,
      password: record.payload.passwordHash,
      isVerified: true
    });

    const user = await newUser.save();
    await otpModel.deleteOne({ _id: record._id });

    const token = createToken(user._id);
    broadcast('users_updated');

    res.json({
      success: true,
      token,
      name: user.name,
      email: user.email,
      phone: user.phone
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Route for user Login (Email + Password)
const loginUser = async (req, res) => {
  try {
    const normalizedEmail = String(req.body.email || "").trim().toLowerCase();
    const { password } = req.body;

    if (!normalizedEmail || !password) {
      return res.json({ success: false, message: "Email and password are required" });
    }

    const user = await userModel.findOne({ email: normalizedEmail });

    if (!user) {
      return res.json({ success: false, message: "User does not exist" });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (isMatch) {
      const token = createToken(user._id);

      res.json({
        success: true,
        token,
        name: user.name,
        email: user.email,
        phone: user.phone
      });
    } else {
      res.json({ success: false, message: "Invalid credentials" });
    }
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Route for user register
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.json({ success: false, message: "All fields are required" });
    }

    const exists = await userModel.findOne({ email });
    if (exists) {
      return res.json({ success: false, message: "User already exists" });
    }

    if (!validator.isEmail(email)) {
      return res.json({ success: false, message: "Please enter a valid email" });
    }
    if (password.length < 8) {
      return res.json({ success: false, message: "Please enter a strong password (min 8 characters)" });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new userModel({
      name,
      email,
      password: hashedPassword
    });

    const user = await newUser.save();
    const token = createToken(user._id);
    broadcast('users_updated');

    res.json({
      success: true,
      token,
      name: user.name,
      email: user.email
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// Route for admin Login
const adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (email === process.env.ADMIN_EMAIL && password === process.env.ADMIN_PASSWORD) {
      const token = jwt.sign(
        { id: email + password },
        process.env.JWT_SECRET
      );
      res.json({ success: true, token });
    } else {
      res.json({ success: false, message: "Invalid credentials" });
    }
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// ================= ADDRESS FEATURES =================

const addAddress = async (req, res) => {
  try {
    const { address } = req.body;
    const user = await userModel.findById(req.userId);

    if (!user) {
      return res.json({ success: false, message: "User not found" });
    }

    const addresses = user.addresses || [];

    addresses.push({
      firstName: address?.firstName || "",
      lastName: address?.lastName || "",
      street: address?.street || "",
      city: address?.city || "",
      state: address?.state || "",
      zipcode: address?.zipcode || "",
      country: address?.country || "",
      phone: address?.phone || "",
      isDefault: addresses.length === 0
    });

    const updatedUser = await userModel.findByIdAndUpdate(
      req.userId,
      { addresses },
      { returnDocument: 'after' }
    );

    broadcast('user_profile_updated', { userId: req.userId });
    res.json({
      success: true,
      addresses: updatedUser.addresses
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const setDefaultAddress = async (req, res) => {
  try {
    const { addressId } = req.body;
    const userId = req.userId;

    const user = await userModel.findById(userId);
    if (!user) {
      return res.json({ success: false, message: "User not found" });
    }

    user.addresses = user.addresses.map(addr => ({
      ...addr._doc,
      isDefault: addr._id.toString() === addressId
    }));

    await user.save();
    broadcast('user_profile_updated', { userId });

    res.json({ success: true, addresses: user.addresses });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

const deleteAddress = async (req, res) => {
  try {
    const { addressId } = req.body;
    const userId = req.userId;

    const user = await userModel.findById(userId);
    if (!user) {
      return res.json({ success: false, message: "User not found" });
    }

    user.addresses = user.addresses.filter(
      addr => addr._id.toString() !== addressId
    );

    await user.save();
    broadcast('user_profile_updated', { userId });

    res.json({ success: true, addresses: user.addresses });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

const getAddresses = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId);
    if (!user) {
      return res.json({ success: false, message: "User not found" });
    }

    res.json({
      success: true,
      addresses: user.addresses || []
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

const getUserProfile = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId).select("-password");

    if (!user) {
      return res.json({ success: false, message: "User not found" });
    }

    res.json({ success: true, user });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const updateUserProfile = async (req, res) => {
  try {
    const { name, phone } = req.body;
    const updateFields = {};

    if (name !== undefined) updateFields.name = name;
    if (phone !== undefined) {
      const normalizedPhone = normalizePhone(phone);
      if (!isValidIndianPhone(normalizedPhone)) {
        return res.json({ success: false, message: "Please enter a valid 10-digit mobile number." });
      }
      const phoneInUse = await userModel.findOne({ phone: normalizedPhone, _id: { $ne: req.userId } });
      if (phoneInUse) {
        return res.json({ success: false, message: "This phone number is already linked to another account." });
      }
      updateFields.phone = normalizedPhone;
    }

    if (req.file) {
      const uploadRes = await cloudinary.uploader.upload(
        `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`,
        { folder: "homebites_users" }
      );
      updateFields.image = uploadRes.secure_url;
    }

    const user = await userModel.findByIdAndUpdate(
      req.userId,
      updateFields,
      { returnDocument: 'after' }
    ).select("-password");

    broadcast('user_profile_updated', { userId: req.userId });
    res.json({ success: true, user });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const submitUserEnquiry = async (req, res) => {
  try {
    const cleanMessage = String(req.body.message || "").trim();
    if (!cleanMessage) {
      return res.json({ success: false, message: "Please write your question before sending." });
    }

    const user = await userModel.findById(req.userId).select("name email phone");
    if (!user) {
      return res.json({ success: false, message: "Please login to send a question." });
    }

    await enquiryModel.create({
      userId: String(req.userId),
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      message: cleanMessage,
      seen: false,
      date: Date.now()
    });

    broadcast('enquiries_updated');

    res.json({
      success: true,
      message: "Thanks! Your question has been sent to our team. We will get back to you shortly."
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const listEnquiries = async (req, res) => {
  try {
    const enquiries = await enquiryModel.find({}).sort({ date: -1 });
    const unseenCount = enquiries.filter((e) => !e.seen).length;
    res.json({ success: true, enquiries, unseenCount });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const markEnquiriesSeen = async (req, res) => {
  try {
    await enquiryModel.updateMany({ seen: false }, { $set: { seen: true } });
    broadcast('enquiries_updated');
    res.json({ success: true });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// ================= FORGOT PASSWORD (EMAIL OTP) =================

const sendResetOtp = async (req, res) => {
  try {
    const normalizedEmail = String(req.body.email || "").trim().toLowerCase();
    if (!normalizedEmail || !validator.isEmail(normalizedEmail)) {
      return res.json({ success: false, message: "Please enter a valid registered email address." });
    }

    const user = await userModel.findOne({ email: normalizedEmail }).select("email phone");
    if (!user) {
      return res.json({ success: false, message: "No account found with this email address." });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await otpModel.deleteMany({ email: normalizedEmail, purpose: "reset" });
    await otpModel.create({
      email: normalizedEmail,
      phone: user.phone || "reset",
      purpose: "reset",
      otpHash,
      attempts: 0,
      expiresAt
    });

    const delivery = await sendEmailOtp({ email: normalizedEmail, otp });
    if (!delivery.sent) {
      await otpModel.deleteMany({ email: normalizedEmail, purpose: "reset" });
      return res.json({
        success: false,
        message: delivery.error || "Failed to send OTP email. Please try again later."
      });
    }

    res.json({
      success: true,
      message: `Password reset OTP sent to ${normalizedEmail}. Check your Gmail/inbox.`
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const verifyResetOtp = async (req, res) => {
  try {
    const normalizedEmail = String(req.body.email || "").trim().toLowerCase();
    const cleanOtp = String(req.body.otp || "").trim();

    if (!normalizedEmail || !cleanOtp) {
      return res.json({ success: false, message: "Email and 6-digit OTP are required." });
    }

    const record = await otpModel.findOne({ email: normalizedEmail, purpose: "reset" });
    if (!record || record.expiresAt < new Date()) {
      return res.json({ success: false, message: "OTP expired or not found. Please request a new OTP." });
    }

    if (record.attempts >= 5) {
      await otpModel.deleteOne({ _id: record._id });
      return res.json({ success: false, message: "Too many incorrect attempts. Please request a new OTP." });
    }

    const isMatch = await bcrypt.compare(cleanOtp, record.otpHash);
    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      return res.json({ success: false, message: "Invalid OTP. Please check your email and try again." });
    }

    await otpModel.deleteOne({ _id: record._id });

    const resetToken = jwt.sign(
      { email: normalizedEmail, purpose: "password_reset" },
      process.env.JWT_SECRET,
      { expiresIn: "10m" }
    );

    res.json({
      success: true,
      resetToken,
      message: "OTP verified! Please create your new password."
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { resetToken, newPassword, confirmPassword } = req.body;
    if (!resetToken) {
      return res.json({ success: false, message: "Verification session expired. Please verify OTP again." });
    }
    if (!newPassword || newPassword.length < 8) {
      return res.json({ success: false, message: "New password must be at least 8 characters." });
    }
    if (newPassword !== confirmPassword) {
      return res.json({ success: false, message: "Passwords do not match." });
    }

    const decoded = jwt.verify(resetToken, process.env.JWT_SECRET);
    if (decoded?.purpose !== "password_reset" || !decoded?.email) {
      return res.json({ success: false, message: "Invalid reset session. Please try again." });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    const updated = await userModel.findOneAndUpdate(
      { email: decoded.email },
      { password: hashedPassword }
    );
    if (!updated) {
      return res.json({ success: false, message: "Account not found." });
    }

    res.json({
      success: true,
      message: "Password updated successfully! Please sign in with your new password."
    });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: "Reset link/session expired. Please verify OTP again." });
  }
};

const registerAdminFcmToken = async (req, res) => {
  try {
    const fcmToken = String(req.body?.fcmToken || '').trim();
    const platform = String(req.body?.platform || 'android').trim();
    if (!fcmToken) {
      return res.json({ success: false, message: 'FCM token is required' });
    }
    await adminDeviceModel.findOneAndUpdate(
      { token: fcmToken },
      { token: fcmToken, platform, updatedAt: new Date() },
      { upsert: true, returnDocument: 'after' }
    );
    res.json({ success: true });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

export {
  loginUser,
  registerUser,
  sendSignupOtp,
  verifySignupOtp,
  sendResetOtp,
  verifyResetOtp,
  resetPassword,
  adminLogin,
  addAddress,
  setDefaultAddress,
  deleteAddress,
  getAddresses,
  getUserProfile,
  updateUserProfile,
  submitUserEnquiry,
  listEnquiries,
  markEnquiriesSeen,
  registerAdminFcmToken
};

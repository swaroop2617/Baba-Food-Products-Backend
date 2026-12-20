import express from "express";
import multer from "multer";
import {
  addAddress,
  setDefaultAddress,
  deleteAddress,
  getAddresses,
  loginUser,
  registerUser,
  sendSignupOtp,
  verifySignupOtp,
  sendResetOtp,
  verifyResetOtp,
  resetPassword,
  adminLogin,
  getUserProfile,
  updateUserProfile,
  submitUserEnquiry,
  listEnquiries,
  markEnquiriesSeen,
  registerAdminFcmToken
} from "../controllers/userController.js";
import auth from "../middleware/auth.js";
import adminAuth from "../middleware/adminAuth.js";

const userRouter = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

userRouter.post('/register', registerUser);
userRouter.post('/login', loginUser);
userRouter.post('/send-signup-otp', sendSignupOtp);
userRouter.post('/verify-signup-otp', verifySignupOtp);
userRouter.post('/send-reset-otp', sendResetOtp);
userRouter.post('/verify-reset-otp', verifyResetOtp);
userRouter.post('/reset-password', resetPassword);
userRouter.post('/admin', adminLogin);
userRouter.post('/add-address', auth, addAddress);
userRouter.post('/set-default-address', auth, setDefaultAddress);
userRouter.post('/delete-address', auth, deleteAddress);
userRouter.post('/get-addresses', auth, getAddresses);
userRouter.post('/profile', auth, getUserProfile);
userRouter.post('/update-profile', auth, upload.single('image'), updateUserProfile);
userRouter.post('/enquiry', auth, submitUserEnquiry);
userRouter.post('/enquiries/list', adminAuth, listEnquiries);
userRouter.post('/enquiries/mark-seen', adminAuth, markEnquiriesSeen);
userRouter.post('/admin-fcm-token', adminAuth, registerAdminFcmToken);

export default userRouter;

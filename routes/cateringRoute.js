import express from 'express';
import {
  submitCateringInquiry,
  listCateringInquiries,
  listUserCateringInquiries,
  updateCateringStatus
} from '../controllers/cateringController.js';
import adminAuth from '../middleware/adminAuth.js';
import auth from '../middleware/auth.js';

const cateringRouter = express.Router();

cateringRouter.post('/submit', auth, submitCateringInquiry);
cateringRouter.post('/user', auth, listUserCateringInquiries);
cateringRouter.post('/list', adminAuth, listCateringInquiries);
cateringRouter.post('/status', adminAuth, updateCateringStatus);

export default cateringRouter;

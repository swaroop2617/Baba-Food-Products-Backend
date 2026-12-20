import cateringModel from '../models/cateringModel.js';
import { broadcast } from '../utils/realtime.js';
import { notifyAdminNewEvent } from '../utils/pushNotifier.js';

const submitCateringInquiry = async (req, res) => {
  try {
    const { name, whatsapp, address, eventDate, deliveryTime, guestCount, dietary, notes } = req.body;

    if (!name || !whatsapp || !address || !eventDate || !deliveryTime) {
      return res.json({ success: false, message: 'Please fill in all required fields including full address.' });
    }

    const inquiry = new cateringModel({
      userId: req.userId || '',
      name,
      whatsapp,
      address,
      eventDate,
      deliveryTime,
      guestCount,
      dietary,
      notes: notes || '',
      date: Date.now()
    });

    await inquiry.save();
    broadcast('catering_updated');
    void notifyAdminNewEvent(inquiry);
    res.json({ success: true, message: 'Catering inquiry saved!', inquiry });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const listCateringInquiries = async (req, res) => {
  try {
    const inquiries = await cateringModel.find({}).sort({ date: -1 });
    res.json({ success: true, inquiries });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const updateCateringStatus = async (req, res) => {
  try {
    const { id, status } = req.body;
    await cateringModel.findByIdAndUpdate(id, { status });
    broadcast('catering_updated');
    res.json({ success: true, message: 'Catering status updated' });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

const listUserCateringInquiries = async (req, res) => {
  try {
    const inquiries = await cateringModel.find({ userId: req.userId }).sort({ date: -1 });
    res.json({ success: true, inquiries });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

export { submitCateringInquiry, listCateringInquiries, listUserCateringInquiries, updateCateringStatus };

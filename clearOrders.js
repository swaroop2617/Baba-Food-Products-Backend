import 'dotenv/config';
import mongoose from 'mongoose';
import dns from 'dns';
import orderModel from './models/orderModel.js';

const clearOrders = async () => {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(process.env.MONGODB_URI, { dbName: 'e-commerce' });
    const res = await orderModel.deleteMany({});
    console.log(`Deleted ${res.deletedCount} previous orders from MongoDB.`);
    process.exit(0);
  } catch (error) {
    console.error('Error clearing orders:', error.message);
    process.exit(1);
  }
};

clearOrders();

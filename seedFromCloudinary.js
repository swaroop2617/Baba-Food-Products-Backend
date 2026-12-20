import 'dotenv/config';
import mongoose from 'mongoose';
import dns from 'dns';
import { cloudinary, connectCloudinary } from './config/cloudinary.js';
import productModel from './models/productModel.js';

const productTemplates = [
  { name: 'Men Round Neck Pure Cotton T-Shirt', category: 'Men', subCategory: 'Topwear', price: 499 },
  { name: 'Women Round Neck Cotton Top', category: 'Women', subCategory: 'Topwear', price: 599 },
  { name: 'Kids Printed Cotton T-Shirt', category: 'Kids', subCategory: 'Topwear', price: 399 },
  { name: 'Men Tapered Fit Flat-Front Trousers', category: 'Men', subCategory: 'Bottomwear', price: 899 },
  { name: 'Women Palazzo Pants with Waist Belt', category: 'Women', subCategory: 'Bottomwear', price: 799 },
  { name: 'Kids Tapered Slim Fit Trousers', category: 'Kids', subCategory: 'Bottomwear', price: 549 },
  { name: 'Men Slim Fit Relaxed Denim Jacket', category: 'Men', subCategory: 'Winterwear', price: 1299 },
  { name: 'Women Zip-Front Relaxed Fit Jacket', category: 'Women', subCategory: 'Winterwear', price: 1199 },
  { name: 'Kids Cozy Fleece Hoodie', category: 'Kids', subCategory: 'Winterwear', price: 699 },
  { name: 'Men Printed Plain Cotton Shirt', category: 'Men', subCategory: 'Topwear', price: 749 },
  { name: 'Women Casual Relaxed Kurta Top', category: 'Women', subCategory: 'Topwear', price: 649 },
  { name: 'Kids Casual Graphic Sweatshirt', category: 'Kids', subCategory: 'Winterwear', price: 599 },
];

const seedFromCloudinary = async () => {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(process.env.MONGODB_URI, { dbName: 'e-commerce' });
    console.log('DB Connected');

    await connectCloudinary();

    let res = await cloudinary.api.resources({
      type: 'upload',
      prefix: 'cartly_products',
      max_results: 100,
    });

    if (!res.resources || res.resources.length === 0) {
      res = await cloudinary.api.resources({
        type: 'upload',
        max_results: 100,
      });
    }

    const resources = res.resources || [];
    console.log(`Found ${resources.length} images in Cloudinary.`);

    if (resources.length === 0) {
      console.log('No images found in Cloudinary.');
      process.exit(0);
    }

    const existingProducts = await productModel.find({});
    const existingByUrl = new Map();
    existingProducts.forEach((p) => {
      (p.image || []).forEach((url) => existingByUrl.set(url, p));
    });

    let addedCount = 0;
    let updatedCount = 0;

    for (let i = 0; i < resources.length; i++) {
      const url = resources[i].secure_url;
      const tpl = productTemplates[i % productTemplates.length];

      const existing = existingByUrl.get(url);
      if (existing) {
        // Fix previously seeded random-ID names if present
        if (/\b[A-Za-z0-9]{15,}\b/.test(existing.name)) {
          await productModel.findByIdAndUpdate(existing._id, {
            name: tpl.name,
            category: tpl.category,
            subCategory: tpl.subCategory,
            price: tpl.price,
          });
          updatedCount++;
        }
        continue;
      }

      await productModel.create({
        name: tpl.name,
        description:
          'Premium-quality fabric crafted for all-day comfort, breathability, and modern everyday style.',
        price: tpl.price,
        image: [url],
        category: tpl.category,
        subCategory: tpl.subCategory,
        sizes: ['S', 'M', 'L', 'XL'],
        bestseller: i < 5,
        date: Date.now() - i * 1000,
      });

      addedCount++;
    }

    console.log(`Done: ${addedCount} added, ${updatedCount} updated with clean product names.`);
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error.message);
    process.exit(1);
  }
};

seedFromCloudinary();

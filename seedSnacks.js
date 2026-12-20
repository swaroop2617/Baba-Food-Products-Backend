import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dns from 'dns';
import { cloudinary, connectCloudinary } from './config/cloudinary.js';
import productModel from './models/productModel.js';

const artifactDir = 'C:\\Users\\swaro\\.gemini\\antigravity\\brain\\09988772-5a62-48c3-a04a-d9f26533d31d';
const frontendAssetsDir = 'C:\\Users\\swaro\\.gemini\\antigravity\\scratch\\WearOn\\frontend\\src\\assets';
const adminAssetsDir = 'C:\\Users\\swaro\\.gemini\\antigravity\\scratch\\WearOn\\admin\\src\\assets';

const assetCopies = [
  { src: 'hero_img_1795687798577.jpg', dests: [path.join(frontendAssetsDir, 'hero_img.png')] },
  { src: 'festive_sweets_namkeen_banner_1795687779424.jpg', dests: [path.join(frontendAssetsDir, 'banner.png')] },
  {
    src: 'homebites_logo_1795687780095.jpg',
    dests: [path.join(frontendAssetsDir, 'logo.png'), path.join(adminAssetsDir, 'logo.png')],
  },
  { src: 'category_savory_snacks_1795687788559.jpg', dests: [path.join(frontendAssetsDir, 'Category_Men.jpg')] },
  { src: 'category_homemade_sweets_1795687803206.jpg', dests: [path.join(frontendAssetsDir, 'Category_Women.jpg')] },
  { src: 'category_healthy_roasted_1795687816078.jpg', dests: [path.join(frontendAssetsDir, 'Category_Kids.jpg')] },
  { src: 'about_img_1795687800299.jpg', dests: [path.join(frontendAssetsDir, 'about_img.png')] },
  { src: 'contact_img_1795687812213.jpg', dests: [path.join(frontendAssetsDir, 'contact_img.png')] },
];

const snackProducts = [
  {
    file: 'chakli_1795687802527.jpg',
    name: 'Crispy Homemade Butter Chakli',
    description: 'Crunchy spiral rice-flour and butter chakli seasoned with roasted sesame seeds and mild spices.',
    price: 199,
    category: 'Savory',
    subCategory: 'Namkeen',
    sizes: ['100g', '250g', '500g', '1kg'],
    bestseller: true,
  },
  {
    file: 'besan_laddu_1795687814236.jpg',
    name: 'Pure Ghee Besan Laddu',
    description: 'Slow-roasted gram flour laddus crafted with pure cow ghee, cardamom, and slivered pistachios.',
    price: 299,
    category: 'Sweets',
    subCategory: 'Laddus & Sweets',
    sizes: ['250g', '500g', '1kg'],
    bestseller: true,
  },
  {
    file: 'roasted_makhana_1795687804527.jpg',
    name: 'Roasted Peri-Peri Makhana',
    description: 'Guilt-free popped lotus seeds slow-roasted in olive oil and tossed in tangy peri-peri spices.',
    price: 179,
    category: 'Healthy',
    subCategory: 'Roasted & Baked',
    sizes: ['100g', '250g', '500g'],
    bestseller: true,
  },
  {
    file: 'methi_mathri_1795687817729.jpg',
    name: 'Crispy Methi Masala Mathri',
    description: 'Flaky, golden tea-time crackers kneaded with dried fenugreek leaves, ajwain, and cracked black pepper.',
    price: 169,
    category: 'Savory',
    subCategory: 'Namkeen',
    sizes: ['100g', '250g', '500g', '1kg'],
    bestseller: true,
  },
  {
    file: 'category_savory_snacks_1795687788559.jpg',
    name: 'Classic South Indian Mixture & Sev',
    description: 'Crunchy homemade namkeen blend of boondi, roasted peanuts, curry leaves, and crispy sev.',
    price: 219,
    category: 'Savory',
    subCategory: 'Namkeen',
    sizes: ['250g', '500g', '1kg'],
    bestseller: true,
  },
  {
    file: 'category_homemade_sweets_1795687803206.jpg',
    name: 'Royal Homemade Sweets Platter',
    description: 'Assorted box of pure ghee Mysore Pak, diamond Kaju Katli, and pistachio Besan Laddu.',
    price: 499,
    category: 'Sweets',
    subCategory: 'Laddus & Sweets',
    sizes: ['250g', '500g', '1kg'],
    bestseller: false,
  },
  {
    file: 'category_healthy_roasted_1795687816078.jpg',
    name: 'Roasted Almonds & Trail Mix',
    description: 'Protein-rich blend of dry-roasted California almonds, cashews, pumpkin seeds, and fox nuts.',
    price: 349,
    category: 'Healthy',
    subCategory: 'Roasted & Baked',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    file: 'festive_sweets_namkeen_banner_1795687779424.jpg',
    name: 'Grand Festive Snack & Sweet Hamper',
    description: 'Complete family celebration pack featuring crunchy savory namkeen and traditional homemade sweets.',
    price: 699,
    category: 'Sweets',
    subCategory: 'Laddus & Sweets',
    sizes: ['500g', '1kg'],
    bestseller: false,
  },
];

const run = async () => {
  try {
    // 1. Copy generated brand & category images to frontend & admin assets
    for (const item of assetCopies) {
      const srcPath = path.join(artifactDir, item.src);
      if (fs.existsSync(srcPath)) {
        for (const destPath of item.dests) {
          fs.copyFileSync(srcPath, destPath);
          console.log(`Copied ${item.src} -> ${destPath}`);
        }
      } else {
        console.warn(`Missing generated asset: ${srcPath}`);
      }
    }

    // 2. Connect to MongoDB & Cloudinary
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(process.env.MONGODB_URI, { dbName: 'e-commerce' });
    console.log('DB Connected');

    await connectCloudinary();

    // 3. Delete all old clothing products
    const deleted = await productModel.deleteMany({});
    console.log(`Deleted ${deleted.deletedCount} old products from MongoDB.`);

    // 4. Upload snack images to Cloudinary & insert new snack products
    for (let i = 0; i < snackProducts.length; i++) {
      const item = snackProducts[i];
      const imgPath = path.join(artifactDir, item.file);

      if (!fs.existsSync(imgPath)) {
        console.warn(`Skipping ${item.name} — image not found: ${imgPath}`);
        continue;
      }

      const uploadRes = await cloudinary.uploader.upload(imgPath, {
        folder: 'homebites_snacks',
      });

      await productModel.create({
        name: item.name,
        description: item.description,
        price: item.price,
        image: [uploadRes.secure_url],
        category: item.category,
        subCategory: item.subCategory,
        sizes: item.sizes,
        bestseller: item.bestseller,
        date: Date.now() - i * 1000,
      });

      console.log(`Uploaded & seeded: ${item.name}`);
    }

    console.log('All homemade snacks seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
};

run();

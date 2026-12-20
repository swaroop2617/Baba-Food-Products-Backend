import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import connectDb from '../config/mongodb.js';
import { cloudinary, connectCloudinary } from '../config/cloudinary.js';
import productModel from '../models/productModel.js';

const FOLDER = 'C:\\Users\\swaro\\OneDrive\\Desktop\\products';

// Explicit mapping for products whose DB name differs slightly in spelling/spacing from filename
const NAME_ALIASES = {
  'Idli Podi (Classic Gunpowder)': 'idly podi ( classic gun powder)',
  'Baadusha': 'Badusha',
  'Javvarisi Vattal': 'Javvarisi Vathal',
  'Rice Vattal': 'Rice Vathal',
  'Pumpkin Vattal': 'Pumpkin Vathal',
  'Onion Vattal': 'Onion Vathal',
};

const CATEGORY_COMMON_IMAGE = {
  Podis: 'podi packets.png',
  Thokkus: 'thokku bottles.png',
  Sweets: 'sweets box.png',
  Savouries: 'savouries packet.png',
};

const findImageFile = (allFiles, baseName, isSecond = false) => {
  const target = isSecond ? `${baseName} 1` : baseName;
  const targetLower = target.toLowerCase();
  const match = allFiles.find((file) => {
    const ext = path.extname(file);
    const stem = file.slice(0, file.length - ext.length).toLowerCase();
    return stem === targetLower;
  });
  return match || null;
};

async function run() {
  await connectDb();
  await connectCloudinary();

  const allFiles = fs.readdirSync(FOLDER);
  const uploadCache = new Map();

  const uploadOnce = async (filename) => {
    if (!filename) return null;
    if (uploadCache.has(filename)) return uploadCache.get(filename);

    const fullPath = path.join(FOLDER, filename);
    if (!fs.existsSync(fullPath)) return null;

    const ext = path.extname(filename);
    const publicId =
      'desktop_' +
      filename
        .slice(0, filename.length - ext.length)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');

    const res = await cloudinary.uploader.upload(fullPath, {
      folder: 'babafood_products',
      public_id: publicId,
      overwrite: true,
    });
    uploadCache.set(filename, res.secure_url);
    return res.secure_url;
  };

  // Pre-upload common category 3rd images
  const commonUrlByCategory = {};
  for (const [cat, filename] of Object.entries(CATEGORY_COMMON_IMAGE)) {
    const url = await uploadOnce(filename);
    if (url) {
      commonUrlByCategory[cat] = url;
      console.log(`COMMON [${cat}]: ${filename} -> ${url}`);
    }
  }

  const products = await productModel.find({});
  let updatedCount = 0;

  for (const prod of products) {
    const baseName = NAME_ALIASES[prod.name] || prod.name;
    const file1 = findImageFile(allFiles, baseName, false);
    const file2 = findImageFile(allFiles, baseName, true);

    const url1 = await uploadOnce(file1);
    const url2 = await uploadOnce(file2);
    const url3 = commonUrlByCategory[prod.category] || null;

    const finalImages = [url1, url2, url3].filter(Boolean);
    if (finalImages.length > 0) {
      await productModel.findByIdAndUpdate(prod._id, { $set: { image: finalImages } });
      updatedCount++;
      console.log(`UPDATED [${prod.category}] ${prod.name}: ${finalImages.length} images (${file1 || '-'}, ${file2 || 'none'}, ${url3 ? CATEGORY_COMMON_IMAGE[prod.category] : 'none'})`);
    } else {
      console.log(`SKIPPED (no matching files): ${prod.name}`);
    }
  }

  console.log({ totalProducts: products.length, updatedCount, uniqueFilesUploaded: uploadCache.size });
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('UPLOAD ERROR:', err);
  process.exit(1);
});

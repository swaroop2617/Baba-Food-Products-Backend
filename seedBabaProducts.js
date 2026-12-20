import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dns from 'dns';
import { cloudinary, connectCloudinary } from './config/cloudinary.js';
import productModel from './models/productModel.js';

const frontendAssetsDir = 'C:\\Users\\swaro\\.gemini\\antigravity\\scratch\\WearOn\\frontend\\src\\assets';

const wikiUrl = (fileName) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName)}?width=900`;

const downloadBuffer = async (url) => {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'BabaFoodProductsSeeder/1.0 (https://babafoodproducts.local)' },
    redirect: 'follow',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
};

const siteImages = [
  { file: 'Food_served_on_Banana_Leaf.jpg', dest: path.join(frontendAssetsDir, 'hero_img.png') },
  { file: 'Prasadam_on_banana_leaves.jpg', dest: path.join(frontendAssetsDir, 'banner.png') },
  { file: 'Idli_podi.jpg', dest: path.join(frontendAssetsDir, 'Category_Men.jpg') },
  { file: 'Gongura_Pickle.jpg', dest: path.join(frontendAssetsDir, 'Category_Women.jpg') },
  { file: 'Assorted_Indian_Papad_and_Fryums.jpg', dest: path.join(frontendAssetsDir, 'Category_Kids.jpg') },
  { file: 'Banana_leaf_lunch.jpg', dest: path.join(frontendAssetsDir, 'about_img.png') },
  { file: 'Sakkarai_pongal_in_banana_leaf.jpg', dest: path.join(frontendAssetsDir, 'contact_img.png') },
];

const babaProducts = [
  // Category A: Homemade Podis
  {
    wikiFile: 'Idli_podi.jpg',
    name: 'Idli Podi (Classic Gunpowder)',
    description:
      'The quintessential South Indian tiffin companion made from slow-roasted urad dal, chana dal, dried red chillies, and aromatic spices. Coarse, nutty, and perfectly spiced. Best With: Soft idlis, crispy dosas, and uthappam drizzled with sesame oil or ghee.',
    price: 140,
    category: 'Podis',
    subCategory: 'Idli & Dosa',
    sizes: ['100g', '250g', '500g'],
    bestseller: true,
  },
  {
    wikiFile: 'Picture_of_Idli_milagai_podi_for_idli_and_dosa.JPG',
    name: 'Curry Leaves Podi (Karuveppilai Podi)',
    description:
      'Shade-dried, crisp green curry leaves dry-roasted with lentils, pepper, and mild spices. Packed with earthy aroma and traditional goodness. Best With: Hot rice and ghee, curd rice, or sprinkled over plain dosa.',
    price: 150,
    category: 'Podis',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: true,
  },
  {
    wikiFile: 'Idly_with_Podi.jpg',
    name: 'Drumstick Leaves Podi (Murungai Keerai Podi)',
    description:
      'Nutrient-rich moringa (drumstick) leaves carefully dried and blended with roasted dals and mild spices for a wholesome, everyday health boost. Best With: Warm rice and ghee as a nourishing first course, or mixed into chapati dough.',
    price: 160,
    category: 'Podis',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    wikiFile: 'Podi_Idli_-_Mini_Idli_dipped_in_Podi.jpg',
    name: 'Sesame Podi (Ellu Podi)',
    description:
      'Nutty, fragrant roasted sesame seeds ground with roasted lentils, red chillies, and asafoetida. Rich, earthy, and deeply satisfying. Best With: Hot rice with sesame oil, idli, or sprinkled over stir-fried vegetables.',
    price: 160,
    category: 'Podis',
    subCategory: 'Idli & Dosa',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    wikiFile: 'Idli_podi.jpg',
    name: 'Horsegram Podi (Kollu Podi)',
    description:
      'Traditional protein-rich roasted horsegram blended with black pepper, cumin, garlic, and red chillies. Bold, warming, and aromatic. Best With: Steaming hot rice and ghee, especially comforting on rainy days.',
    price: 155,
    category: 'Podis',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    wikiFile: 'Picture_of_Idli_milagai_podi_for_idli_and_dosa.JPG',
    name: 'Coriander Podi (Kothamalli Podi)',
    description:
      'Fresh coriander leaves and roasted coriander seeds blended with lentils and mild spices for a bright, herbaceous flavor. Best With: Hot rice and ghee, dosa, or upma.',
    price: 145,
    category: 'Podis',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    wikiFile: 'Idly_with_Podi.jpg',
    name: 'Mint Podi (Pudina Podi)',
    description:
      'Sun-dried garden mint leaves roasted with dals, black pepper, and tangy spices for a refreshing, zesty twist on traditional rice podis. Best With: Hot rice and ghee, or stirred into fresh curd for an instant raita.',
    price: 150,
    category: 'Podis',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    wikiFile: 'Podi_Idli_-_Mini_Idli_dipped_in_Podi.jpg',
    name: 'Gram Pepper Podi (Paruppu Milagu Podi)',
    description:
      "Comforting roasted toor and chana dals spiced generously with whole black peppercorns and cumin. Mild on chillies, rich in warm peppery flavor. Best With: Kids' lunchboxes, hot rice with ghee, and simple weekday meals.",
    price: 140,
    category: 'Podis',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    wikiFile: 'Idli_podi.jpg',
    name: 'Garlic Podi (Poondu Podi)',
    description:
      'Bold, savory blend of golden-roasted garlic cloves, lentils, and fiery red chillies. Rich aroma that elevates even the simplest meal. Best With: Idli, dosa, hot rice with sesame oil, or spread over warm chapatis.',
    price: 165,
    category: 'Podis',
    subCategory: 'Idli & Dosa',
    sizes: ['100g', '250g', '500g'],
    bestseller: true,
  },

  // Category B: Homemade Thokkus
  {
    wikiFile: 'Indian_Pickles_28.jpg',
    name: 'Tomato Thokku (Thakkali Thokku)',
    description:
      'Ripe, juicy tomatoes slow-cooked with tamarind, red chillies, fenugreek, and mustard tempering in pure sesame oil until thick and glossy. Best With: Idli, dosa, chapati, curd rice, and travel meals.',
    price: 180,
    category: 'Thokkus',
    subCategory: 'Idli & Dosa',
    sizes: ['100g', '250g', '500g'],
    bestseller: true,
  },
  {
    wikiFile: 'Indian-pickle.jpg',
    name: 'Puliyogare Thokku (Tamarind Rice Paste)',
    description:
      'Temple-style tamarind concentrate simmered with roasted peanuts, sesame seeds, curry leaves, jaggery, and freshly ground spices. Best With: Mix directly with warm cooked rice and a spoon of sesame oil for instant, authentic Puliyodharai.',
    price: 190,
    category: 'Thokkus',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: true,
  },
  {
    wikiFile: 'Gongura_Pickle.jpg',
    name: 'Gongura Thokku (Pulicha Keerai Thokku)',
    description:
      'Tangy sorrel leaves (gongura) slow-cooked with roasted spices, garlic, and sesame oil for a bold, mouthwatering sour-and-spicy relish. Best With: Hot steamed rice with ghee, dosa, and millet rotis.',
    price: 195,
    category: 'Thokkus',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    wikiFile: 'Gongura_Chutney.JPG',
    name: 'Sundakkai Thokku (Turkey Berry Relish)',
    description:
      'Traditional South Indian medicinal delicacy made with tender/dried turkey berries (sundakkai) simmered in a tangy tamarind-spice gravy. Known for aiding digestion. Best With: Hot rice and ghee, or alongside curd rice.',
    price: 210,
    category: 'Thokkus',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    wikiFile: 'Gongura_Pickle_with_Garlic.jpg',
    name: 'Manathakkali Thokku (Black Nightshade Berry Relish)',
    description:
      'Classic Tamil home remedy turned comfort condiment—manathakkali berries cooked slowly in tamarind and aromatic spices. Soothing, tangy, and deeply flavorful. Best With: Steaming hot rice and sesame oil, or curd rice.',
    price: 210,
    category: 'Thokkus',
    subCategory: 'Rice & Ghee',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },
  {
    wikiFile: 'Indian_Pickles_28.jpg',
    name: 'Small Onion Thokku (Chinna Vengayam Thokku)',
    description:
      'Sweet, caramelized shallots (pearl onions) slow-cooked in tamarind pulp, red chillies, and pure gingelly oil for a rich, mildly sweet-and-tangy relish. Best With: Curd rice, chapati, dosa, and plain paratha.',
    price: 195,
    category: 'Thokkus',
    subCategory: 'Idli & Dosa',
    sizes: ['100g', '250g', '500g'],
    bestseller: false,
  },

  // Category C: Traditional Sun-Dried Vattals
  {
    wikiFile: 'Assorted_Indian_Papad_and_Fryums.jpg',
    name: 'Homemade Vattal / Vadiyaalu Assortment',
    description:
      'Crispy, sun-dried traditional fryums crafted from seasoned rice/lentil batters and garden vegetables. Puffs up light and airy in seconds when fried in hot oil. Best With: Essential crunchy accompaniment for sambar rice, rasam rice, curd rice, and festive meals.',
    price: 175,
    category: 'Vattals',
    subCategory: 'Travel & Fryums',
    sizes: ['100g', '250g', '500g'],
    bestseller: true,
  },
];

const run = async () => {
  try {
    // 1. Download authentic Wikimedia South Indian food images for frontend UI assets
    console.log('Downloading South Indian food images for frontend assets...');
    const bufferCache = new Map();

    for (const item of siteImages) {
      const url = wikiUrl(item.file);
      const buf = await downloadBuffer(url);
      bufferCache.set(item.file, buf);
      fs.writeFileSync(item.dest, buf);
      console.log(`Saved ${item.file} -> ${item.dest}`);
    }

    // 2. Connect to MongoDB & Cloudinary
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(process.env.MONGODB_URI, { dbName: 'e-commerce' });
    console.log('DB Connected');

    await connectCloudinary();

    // 3. Clear old products
    const deleted = await productModel.deleteMany({});
    console.log(`Cleared ${deleted.deletedCount} old products.`);

    // 4. Upload unique product images to Cloudinary (cache URLs by wikiFile)
    const cloudUrlCache = new Map();

    for (let i = 0; i < babaProducts.length; i++) {
      const p = babaProducts[i];
      let cloudUrl = cloudUrlCache.get(p.wikiFile);

      if (!cloudUrl) {
        let buf = bufferCache.get(p.wikiFile);
        if (!buf) {
          buf = await downloadBuffer(wikiUrl(p.wikiFile));
          bufferCache.set(p.wikiFile, buf);
        }
        const uploadRes = await cloudinary.uploader.upload(
          `data:image/jpeg;base64,${buf.toString('base64')}`,
          { folder: 'babafood_products' }
        );
        cloudUrl = uploadRes.secure_url;
        cloudUrlCache.set(p.wikiFile, cloudUrl);
      }

      await productModel.create({
        name: p.name,
        description: p.description,
        price: p.price,
        image: [cloudUrl],
        category: p.category,
        subCategory: p.subCategory,
        sizes: p.sizes,
        bestseller: p.bestseller,
        date: Date.now() - i * 1000,
      });

      console.log(`Seeded (${i + 1}/${babaProducts.length}): ${p.name}`);
    }

    console.log('All 16 Baba Food Products seeded & uploaded to Cloudinary!');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error.message);
    process.exit(1);
  }
};

run();

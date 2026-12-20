import 'dotenv/config';
import mongoose from 'mongoose';
import connectDb from '../config/mongodb.js';
import productModel from '../models/productModel.js';

const SWEETS_AND_SAVOURIES = [
  // SWEETS: 250g = ₹200, 500g = ₹350, 1kg = ₹700
  {
    name: 'Mysore Pak',
    description:
      'Rich, melt-in-the-mouth traditional South Indian Ghee Mysore Pak crafted in small homemade batches with pure gram flour and aromatic ghee.',
    price: 200,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481444/babafood_products/mysore-pak.jpg'],
    category: 'Sweets',
    subCategory: 'Festive & Ghee Sweets',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 200, '500g': 350, '1kg': 700 },
    bestseller: true,
  },
  {
    name: 'Boondhi Laddu',
    description:
      'Golden, soft homemade Boondhi Laddu studded with roasted cashews, raisins, and fragrant cardamom — ideal for poojas and celebrations.',
    price: 200,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481446/babafood_products/boondhi-laddu.jpg'],
    category: 'Sweets',
    subCategory: 'Festive & Ghee Sweets',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 200, '500g': 350, '1kg': 700 },
    bestseller: true,
  },
  {
    name: 'Baadusha',
    description:
      'Flaky outside and juicy inside, our homemade Baadusha is slow-fried to golden perfection and delicately glazed with cardamom syrup.',
    price: 200,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481448/babafood_products/baadusha.jpg'],
    category: 'Sweets',
    subCategory: 'Festive & Ghee Sweets',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 200, '500g': 350, '1kg': 700 },
    bestseller: false,
  },
  {
    name: 'Athirasam',
    description:
      'Authentic temple-style South Indian Athirasam made with fermented raw rice flour, pure jaggery, cardamom, and a hint of dry ginger.',
    price: 200,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481451/babafood_products/athirasam.jpg'],
    category: 'Sweets',
    subCategory: 'Festive & Ghee Sweets',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 200, '500g': 350, '1kg': 700 },
    bestseller: true,
  },
  {
    name: 'Coconut Burfi',
    description:
      'Soft, freshly grated Thengai (Coconut) Burfi infused with pure cardamom and milk solids — 100% homemade with zero preservatives.',
    price: 200,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481453/babafood_products/coconut-burfi.jpg'],
    category: 'Sweets',
    subCategory: 'Festive & Ghee Sweets',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 200, '500g': 350, '1kg': 700 },
    bestseller: false,
  },

  // SAVOURIES: 250g = ₹170, 500g = ₹300, 1kg = ₹600 (100% NO GARLIC)
  {
    name: 'Murukku',
    description:
      'Crunchy, hand-spun South Indian Rice & Urad Dal Murukku with sesame and cumin. Prepared 100% homemade without garlic (No Garlic / Pure Veg).',
    price: 170,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481456/babafood_products/murukku.jpg'],
    category: 'Savouries',
    subCategory: 'No-Garlic Crispy Snacks',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 170, '500g': 300, '1kg': 600 },
    bestseller: true,
  },
  {
    name: 'Thattai',
    description:
      'Crisp, thin golden rice crackers dotted with roasted chana dal and fresh curry leaves. Prepared 100% homemade without garlic (No Garlic / Pure Veg).',
    price: 170,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481459/babafood_products/thattai.jpg'],
    category: 'Savouries',
    subCategory: 'No-Garlic Crispy Snacks',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 170, '500g': 300, '1kg': 600 },
    bestseller: false,
  },
  {
    name: 'Mixture',
    description:
      'Classic Madras-style crispy Mixture blending fine sev, boondhi, roasted peanuts, and curry leaves. Prepared 100% homemade without garlic (No Garlic / Pure Veg).',
    price: 170,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481463/babafood_products/mixture.jpg'],
    category: 'Savouries',
    subCategory: 'No-Garlic Crispy Snacks',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 170, '500g': 300, '1kg': 600 },
    bestseller: true,
  },
  {
    name: 'Kaara Boondhi',
    description:
      'Spiced, crunchy gram-flour pearls tossed with roasted peanuts and crisp curry leaves. Prepared 100% homemade without garlic (No Garlic / Pure Veg).',
    price: 170,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481466/babafood_products/kaara-boondhi.jpg'],
    category: 'Savouries',
    subCategory: 'No-Garlic Crispy Snacks',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 170, '500g': 300, '1kg': 600 },
    bestseller: false,
  },
  {
    name: 'Ribbon Pakoda',
    description:
      'Light, airy, crispy Ribbon Pakoda ribbons seasoned gently with hing and red chilli. Prepared 100% homemade without garlic (No Garlic / Pure Veg).',
    price: 170,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796481469/babafood_products/ribbon-pakoda.jpg'],
    category: 'Savouries',
    subCategory: 'No-Garlic Crispy Snacks',
    sellingType: 'grams',
    sizes: ['250g', '500g', '1kg'],
    sizePrices: { '250g': 170, '500g': 300, '1kg': 600 },
    bestseller: false,
  },
];

async function run() {
  await connectDb();
  let inserted = 0;
  let updated = 0;

  for (const item of SWEETS_AND_SAVOURIES) {
    const existing = await productModel.findOne({ name: item.name });
    if (existing) {
      await productModel.findByIdAndUpdate(existing._id, {
        ...item,
        date: existing.date || Date.now(),
      });
      updated++;
    } else {
      await productModel.create({
        ...item,
        reviews: [],
        date: Date.now() - inserted * 1000,
      });
      inserted++;
    }
  }

  const total = await productModel.countDocuments();
  console.log({ inserted, updated, totalProducts: total });
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('SEED SWEETS/SAVOURIES ERROR:', err);
  process.exit(1);
});

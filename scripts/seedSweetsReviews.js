import 'dotenv/config';
import mongoose from 'mongoose';
import connectDb from '../config/mongodb.js';
import userModel from '../models/userModel.js';
import productModel from '../models/productModel.js';

const SWEET_COMMENTS = [
  'Melt-in-mouth ghee flavour! Tastes just like traditional homemade festive sweets.',
  'Fresh batch with pure ingredients and balanced sweetness, not overly sugary.',
  'Ordered 500g for a family pooja — everyone loved the authentic texture and aroma.',
  'Soft, rich, and packed neatly so it arrived completely intact.',
  'Feels genuinely homemade with pure ghee and cardamom. Will reorder for festivals!',
  'Perfect sweetness and fresh taste. Kids and elders both enjoyed it.',
  'Great quality and stays fresh in an airtight container. Highly recommended!',
  'Authentic South Indian sweet taste without any artificial essence.',
];

const SAVOURY_COMMENTS = [
  'Super crispy and light! Love that it is 100% garlic-free for pooja days and elders.',
  'Very crunchy and fresh — zero oiliness and clean homemade taste without garlic.',
  'Ordered the 500g pack; stays crisp for days and pairs great with evening filter coffee.',
  'Authentic South Indian savoury crunch! Really appreciate the strict no-garlic preparation.',
  'Perfect spice level and fresh curry leaf aroma. Great for family snacking.',
  'Tried the combo and every savoury was crisp, fresh, and completely garlic-free.',
  'Clean packing and zero broken pieces. Tastes like grandmother’s kitchen.',
  'Light on the stomach since no garlic is used, yet full of traditional flavour!',
];

async function run() {
  await connectDb();
  const users = await userModel.find({}).limit(30);
  const products = await productModel.find({
    category: { $in: ['Sweets', 'Savouries'] },
  });

  if (users.length === 0 || products.length === 0) {
    console.log('Missing users or Sweets/Savouries products.');
    process.exit(1);
  }

  const now = Date.now();
  let reviewsAdded = 0;

  for (let pIdx = 0; pIdx < products.length; pIdx++) {
    const prod = products[pIdx];
    const existingUserIds = new Set((prod.reviews || []).map((r) => String(r.userId)));
    const targetCount = 7 + (pIdx % 5); // 7 to 11 reviews per product
    const pool = prod.category === 'Sweets' ? SWEET_COMMENTS : SAVOURY_COMMENTS;

    const newReviews = [];
    for (let i = 0; i < users.length && existingUserIds.size + newReviews.length < targetCount; i++) {
      const u = users[(pIdx * 3 + i) % users.length];
      const uid = String(u._id);
      if (existingUserIds.has(uid)) continue;

      const roll = (pIdx + i) % 10;
      const rating = roll <= 3 ? 4 : 5;
      const comment = pool[(pIdx + i) % pool.length];
      const date = now - (i + 1) * 36 * 60 * 60 * 1000;

      newReviews.push({
        userId: uid,
        userName: u.name,
        rating,
        comment,
        date,
      });
      existingUserIds.add(uid);
      reviewsAdded++;
    }

    if (newReviews.length > 0) {
      await productModel.findByIdAndUpdate(prod._id, {
        $push: { reviews: { $each: newReviews } },
      });
    }
  }

  const updated = await productModel.find({ category: { $in: ['Sweets', 'Savouries'] } });
  console.log({
    productsUpdated: updated.length,
    reviewsAdded,
    minReviews: Math.min(...updated.map((p) => p.reviews?.length || 0)),
    maxReviews: Math.max(...updated.map((p) => p.reviews?.length || 0)),
  });

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('SEED SWEETS REVIEWS ERROR:', err);
  process.exit(1);
});

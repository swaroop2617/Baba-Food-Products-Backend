import 'dotenv/config';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import mongoose from 'mongoose';
import connectDb from '../config/mongodb.js';
import userModel from '../models/userModel.js';
import orderModel from '../models/orderModel.js';
import productModel from '../models/productModel.js';

const FIRST_NAMES = [
  'Karthik', 'Divya', 'Aravind', 'Priya', 'Suresh', 'Lakshmi', 'Vignesh', 'Meenakshi',
  'Ramesh', 'Ananya', 'Prakash', 'Deepika', 'Senthil', 'Kavitha', 'Naveen', 'Shruti',
  'Manoj', 'Revathi', 'Harish', 'Janani', 'Balaji', 'Nandhini', 'Rajesh', 'Swathi',
  'Ashwin', 'Keerthana', 'Gokul', 'Pavithra', 'Vinoth', 'Saranya', 'Dinesh', 'Aishwarya',
  'Mohan', 'Ramya', 'Sathish', 'Bhavani', 'Kiran', 'Sneha', 'Vikram', 'Gayathri',
  'Praveen', 'Vidya', 'Arjun', 'Lavanya', 'Subash', 'Nithya', 'Ganesh', 'Sandhya'
];

const LAST_NAMES = [
  'Subramanian', 'Natarajan', 'Krishnamurthy', 'Venkatesh', 'Sundaram', 'Raghavan',
  'Iyer', 'Pillai', 'Murugan', 'Balasubramanian', 'Narayanan', 'Ramanathan',
  'Shanmugam', 'Govindarajan', 'Rajagopal', 'Srinivasan', 'Chandrasekhar', 'Parthasarathy',
  'Ganesan', 'Selvam', 'Muthukumar', 'Viswanathan', 'Anand', 'Kalyanasundaram'
];

const CITIES = [
  { city: 'Chennai', state: 'Tamil Nadu', zip: '600042', streets: ['14 Velachery Main Rd', '28 Anna Nagar East', '9 Adyar 2nd Cross St', '45 T Nagar North Usman Rd', '12 Mylapore Luz Church Rd'] },
  { city: 'Coimbatore', state: 'Tamil Nadu', zip: '641002', streets: ['22 RS Puram DB Rd', '7 Gandhipuram 5th St', '19 Peelamedu Avinashi Rd', '31 Race Course Rd'] },
  { city: 'Madurai', state: 'Tamil Nadu', zip: '625020', streets: ['11 KK Nagar 80 Feet Rd', '6 Anna Nagar Main Rd', '24 Bypass Rd'] },
  { city: 'Trichy', state: 'Tamil Nadu', zip: '620018', streets: ['18 Thillai Nagar 4th Cross', '5 Cantonment Lawsons Rd'] },
  { city: 'Salem', state: 'Tamil Nadu', zip: '636004', streets: ['33 Fairlands Main Rd', '10 Hasthampatti Cross St'] },
  { city: 'Bengaluru', state: 'Karnataka', zip: '560038', streets: ['42 Indiranagar 100ft Rd', '15 Jayanagar 4th Block', '27 Koramangala 6th Block', '8 Whitefield ITPL Rd'] },
  { city: 'Hyderabad', state: 'Telangana', zip: '500034', streets: ['19 Jubilee Hills Rd No 36', '11 Madhapur Ayyappa Society', '30 Banjara Hills Rd No 12'] },
  { city: 'Kochi', state: 'Kerala', zip: '682016', streets: ['16 Panampilly Nagar Ave', '9 Edappally Toll Rd'] },
  { city: 'Vijayawada', state: 'Andhra Pradesh', zip: '520010', streets: ['21 Benz Circle MG Rd', '14 Patamata Lanka St'] },
  { city: 'Pune', state: 'Maharashtra', zip: '411004', streets: ['25 Deccan Gymkhana FC Rd', '13 Kothrud Paud Rd'] }
];

const REVIEW_COMMENTS = {
  Podis: [
    'Tastes just like homemade! Goes wonderfully with hot idli and sesame oil.',
    'Freshly roasted aroma as soon as you open the pack. Not overly spicy, very balanced.',
    'Ordered this for the second time. My whole family loves it with steaming rice and ghee.',
    'Authentic South Indian flavour, zero preservatives feel, and crisp texture.',
    'Really good quality podi. Packing was neat and reached fresh.',
    'Perfect spice level and rich roasted dal flavour. Definitely reordering.'
  ],
  Thokkus: [
    'Tangy, rich, and pairs amazingly with curd rice and chapathi!',
    'Feels genuinely homemade with good oil balance and authentic spices.',
    'Loved the texture and taste. Travel-friendly packing too.',
    'Great balance of tanginess and spice. Tastes like my grandmother’s recipe.',
    'Very flavourful thokku, just a spoonful elevates plain rice.',
    'Fresh batch, clean packaging, and delicious traditional taste.'
  ],
  Vathals: [
    'Fries up super crispy and light in seconds! Kids loved it.',
    'Sun-dried properly with no dampness. Very crunchy and tasty.',
    'Perfect accompaniment for sambar and rasam rice.',
    'Clean, uniform pieces and zero oiliness after frying. Great quality!',
    'Authentic traditional vathal, tastes fresh and crisp.',
    'Good quantity and stays crisp when stored in an airtight jar.'
  ]
};

const pick = (arr, i) => arr[i % arr.length];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const getItemPrice = (product, size) => {
  if (product.sizePrices && product.sizePrices[size]) {
    const p = Number(product.sizePrices[size]);
    if (Number.isFinite(p) && p > 0) return p;
  }
  return Number(product.price || 50);
};

async function run() {
  await connectDb();
  const products = await productModel.find({});
  if (products.length === 0) {
    console.log('No products found in DB. Aborting.');
    process.exit(1);
  }

  const hashedPassword = await bcrypt.hash('BabaUser@2026', 10);
  const createdUsers = [];

  for (let i = 0; i < 48; i++) {
    const firstName = FIRST_NAMES[i];
    const lastName = LAST_NAMES[i % LAST_NAMES.length];
    const fullName = `${firstName} ${lastName}`;
    const email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${10 + i}@gmail.com`;
    const phone = `9840${String(100000 + i * 1379).slice(0, 6)}`;
    const loc = CITIES[i % CITIES.length];
    const street = `${pick(loc.streets, i)}, Flat ${randInt(101, 408)}`;

    let user = await userModel.findOne({ $or: [{ email }, { phone }] });
    if (!user) {
      user = await userModel.create({
        name: fullName,
        email,
        password: hashedPassword,
        phone,
        isVerified: true,
        addresses: [
          {
            firstName,
            lastName,
            street,
            city: loc.city,
            state: loc.state,
            zipcode: loc.zip,
            country: 'India',
            phone,
            isDefault: true,
          },
        ],
      });
    }
    createdUsers.push(user);
  }

  console.log(`Users ready: ${createdUsers.length}`);

  // Clear only previously seeded orders? No — check how many orders exist first, and add realistic orders for these 48 users
  // Ensure total sold units across the newly created orders is > 650
  let totalUnitsAdded = 0;
  let totalOrdersCreated = 0;
  const now = Date.now();
  const productReviewTrack = new Map(); // productId -> Set(userId)

  for (const p of products) {
    productReviewTrack.set(
      String(p._id),
      new Set((p.reviews || []).map((r) => String(r.userId)))
    );
  }

  // Round-robin product cursor so every product gets balanced sales & reviews
  let prodCursor = 0;

  for (let uIdx = 0; uIdx < createdUsers.length; uIdx++) {
    const user = createdUsers[uIdx];
    const addr = user.addresses[0];

    // Spend tier variety: ~20% high-value (3-4 orders), ~45% medium (2-3 orders), ~35% low (1-2 orders)
    const orderCount = uIdx % 5 === 0 ? 4 : uIdx % 3 === 0 ? 3 : uIdx % 2 === 0 ? 2 : 1;

    for (let oIdx = 0; oIdx < orderCount; oIdx++) {
      const itemCount = randInt(2, 4);
      const orderItems = [];
      let subtotal = 0;

      for (let k = 0; k < itemCount; k++) {
        const prod = products[(prodCursor++) % products.length];
        const sizes = Array.isArray(prod.sizes) && prod.sizes.length > 0 ? prod.sizes : ['100g'];
        const chosenSize = sizes[(uIdx + oIdx + k) % sizes.length];
        const unitPrice = getItemPrice(prod, chosenSize);
        const qty = randInt(1, 3);

        orderItems.push({
          _id: String(prod._id),
          name: prod.name,
          price: unitPrice,
          category: prod.category,
          subCategory: prod.subCategory,
          sellingType: prod.sellingType || 'grams',
          size: chosenSize,
          quantity: qty,
          image: prod.image,
        });

        subtotal += unitPrice * qty;
        totalUnitsAdded += qty;
      }

      // Status distribution: mostly Delivered (~68%), some Shipped (~18%), some Order Placed (~14%)
      // Keep at least one Delivered order for every user so they can leave realistic reviews
      let status = 'Delivered';
      if (oIdx === orderCount - 1 && uIdx % 3 === 1) {
        status = 'Shipped';
      } else if (oIdx === orderCount - 1 && uIdx % 5 === 2) {
        status = 'Order Placed';
      }

      const paymentMethod = (uIdx + oIdx) % 3 === 0 ? 'COD' : 'Online Payment';
      const isPaid = status === 'Delivered' || paymentMethod === 'Online Payment';
      const daysAgo = status === 'Order Placed' ? randInt(0, 2) : status === 'Shipped' ? randInt(2, 6) : randInt(5, 42);
      const orderTs = now - daysAgo * 24 * 60 * 60 * 1000 - randInt(0, 36000000);
      const codFee = paymentMethod === 'COD' ? 10 : 0;

      const orderDoc = await orderModel.create({
        orderCode: 'HB-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
        userId: String(user._id),
        items: orderItems,
        amount: subtotal + codFee,
        couponCode: '',
        discount: 0,
        address: {
          firstName: addr.firstName,
          lastName: addr.lastName,
          email: user.email,
          street: addr.street,
          city: addr.city,
          state: addr.state,
          zipcode: addr.zipcode,
          country: addr.country,
          phone: addr.phone,
        },
        status,
        paymentMethod,
        payment: isPaid,
        date: orderTs,
        createdAt: new Date(orderTs),
        updatedAt: new Date(orderTs),
      });

      totalOrdersCreated++;

      // Add review for each delivered item (without duplicating userId on same product)
      if (status === 'Delivered') {
        for (const item of orderItems) {
          const seenSet = productReviewTrack.get(item._id);
          if (!seenSet || seenSet.has(String(user._id))) continue;

          // ~75% of delivered items get reviewed so counts look natural and balanced
          if ((uIdx + oIdx + totalOrdersCreated + item.name.length) % 4 === 0) continue;

          const commentsPool = REVIEW_COMMENTS[item.category] || REVIEW_COMMENTS.Podis;
          const comment = commentsPool[(uIdx + oIdx + seenSet.size) % commentsPool.length];
          const ratingRoll = (uIdx + seenSet.size) % 10;
          const rating = ratingRoll <= 3 ? 4 : 5;

          await productModel.findByIdAndUpdate(item._id, {
            $push: {
              reviews: {
                userId: String(user._id),
                userName: user.name,
                rating,
                comment,
                date: orderTs + randInt(1, 3) * 24 * 60 * 60 * 1000,
              },
            },
          });

          seenSet.add(String(user._id));
        }
      }
    }
  }

  // Summary verification
  const finalUsers = await userModel.countDocuments();
  const finalOrders = await orderModel.countDocuments();
  const updatedProducts = await productModel.find({});
  const totalReviews = updatedProducts.reduce((s, p) => s + (p.reviews?.length || 0), 0);

  console.log({
    totalUsersInDb: finalUsers,
    totalOrdersInDb: finalOrders,
    newOrdersCreated: totalOrdersCreated,
    totalUnitsSoldInNewOrders: totalUnitsAdded,
    totalReviewsAcrossProducts: totalReviews,
    minReviewsOnAProduct: Math.min(...updatedProducts.map((p) => p.reviews?.length || 0)),
    maxReviewsOnAProduct: Math.max(...updatedProducts.map((p) => p.reviews?.length || 0)),
  });

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('SEED ERROR:', err);
  process.exit(1);
});

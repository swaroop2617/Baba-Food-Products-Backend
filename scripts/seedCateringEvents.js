import 'dotenv/config';
import mongoose from 'mongoose';
import connectDb from '../config/mongodb.js';
import userModel from '../models/userModel.js';
import cateringModel from '../models/cateringModel.js';

const POOJA_EVENTS = [
  {
    occasion: 'Ganapathi Homam & Grihapravesam',
    daysOffset: 4,
    deliveryTime: '6:30 AM',
    guestCount: '50–75',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Sweet Pongal (4 kg - ₹2800), Puliyodharai (3 kg - ₹1950), Curd Rice (3 kg - ₹1800) | Est. Total: ₹6550 (Serves ~90 guests)',
    status: 'Confirmed',
  },
  {
    occasion: 'Satyanarayana Pooja',
    daysOffset: 7,
    deliveryTime: '10:30 AM',
    guestCount: '25–50',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Kesari (2 kg - ₹1400), Lemon Rice (2 kg - ₹1200), Curd Rice (2 kg - ₹1200) | Est. Total: ₹3800 (Serves ~54 guests)',
    status: 'Confirmed',
  },
  {
    occasion: 'Varalakshmi Vratham Pooja',
    daysOffset: 10,
    deliveryTime: '8:00 AM',
    guestCount: '25–50',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Sweet Pongal (2 kg - ₹1400), Semiya Javvarisi Paayasam (2 kg - ₹1300), Ellu Saadham (2 kg - ₹1200) | Est. Total: ₹3900 (Serves ~54 guests)',
    status: 'New',
  },
  {
    occasion: 'Ayushya Homam',
    daysOffset: 12,
    deliveryTime: '7:30 AM',
    guestCount: '50–75',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Moong Dal Paayasam (3 kg - ₹1950), Sambhar Sadham (4 kg - ₹2800), Curd Rice (2 kg - ₹1200) | Est. Total: ₹5950 (Serves ~81 guests)',
    status: 'Contacted',
  },
  {
    occasion: 'Navaratri Golu Pooja',
    daysOffset: 15,
    deliveryTime: '5:30 PM',
    guestCount: '25–50',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Puliyodharai (2 kg - ₹1300), Lemon Rice (2 kg - ₹1200), Semiya Kesari (2 kg - ₹1300) | Est. Total: ₹3800 (Serves ~54 guests)',
    status: 'New',
  },
  {
    occasion: 'Seemantham & Pooja Lunch',
    daysOffset: 18,
    deliveryTime: '11:00 AM',
    guestCount: '75–100',
    dietary: 'Pure Veg Traditional',
    notes: 'Lemon Rice (3 kg - ₹1800), Tomato Rice (3 kg - ₹1800), Curd Rice (3 kg - ₹1800), Sweet Pongal (2 kg - ₹1400) | Est. Total: ₹6800 (Serves ~99 guests)',
    status: 'Confirmed',
  },
  {
    occasion: 'Rudra Ekadashi Pooja',
    daysOffset: -5,
    deliveryTime: '9:00 AM',
    guestCount: '25–50',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Sweet Pongal (2 kg - ₹1400), Pudhina Rice (2 kg - ₹1200), Curd Rice (2 kg - ₹1200) | Est. Total: ₹3800 (Serves ~54 guests)',
    status: 'Completed',
  },
  {
    occasion: 'Lakshmi Kubera Pooja',
    daysOffset: -10,
    deliveryTime: '6:00 PM',
    guestCount: '15–25',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Kesari (1 kg - ₹700), Puliyodharai (1 kg - ₹650), Curd Rice (1 kg - ₹600) | Est. Total: ₹1950 (Serves ~27 guests)',
    status: 'Completed',
  },
  {
    occasion: 'Upanayanam Morning Pooja',
    daysOffset: 22,
    deliveryTime: '7:00 AM',
    guestCount: '75–100',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Sweet Pongal (4 kg - ₹2800), Sambhar Sadham (4 kg - ₹2800), Moong Dal Paayasam (3 kg - ₹1950) | Est. Total: ₹7550 (Serves ~99 guests)',
    status: 'New',
  },
  {
    occasion: 'Sashtiabdapoorthi Pooja',
    daysOffset: 26,
    deliveryTime: '8:30 AM',
    guestCount: '100+',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Puliyodharai (4 kg - ₹2600), Curd Rice (4 kg - ₹2400), Semiya Javvarisi Paayasam (4 kg - ₹2600) | Est. Total: ₹7600 (Serves ~108 guests)',
    status: 'Contacted',
  },
  {
    occasion: 'Vastu Shanti Pooja',
    daysOffset: -3,
    deliveryTime: '8:00 AM',
    guestCount: '25–50',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Coriander Leaves Rice (2 kg - ₹1200), Lemon Rice (2 kg - ₹1200), Kesari (1 kg - ₹700) | Est. Total: ₹3100 (Serves ~45 guests)',
    status: 'Completed',
  },
  {
    occasion: 'Karthigai Deepam Pooja',
    daysOffset: 30,
    deliveryTime: '5:00 PM',
    guestCount: '25–50',
    dietary: 'No Onion–No Garlic Sattvic',
    notes: 'Sweet Pongal (3 kg - ₹2100), Ellu Saadham (2 kg - ₹1200) | Est. Total: ₹3300 (Serves ~45 guests)',
    status: 'New',
  },
];

const formatDate = (daysOffset) => {
  const d = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
  return d.toISOString().split('T')[0];
};

async function run() {
  await connectDb();
  const users = await userModel.find({ 'addresses.0': { $exists: true } }).limit(20);
  if (users.length === 0) {
    console.log('No users with addresses found.');
    process.exit(1);
  }

  let createdCount = 0;
  for (let i = 0; i < POOJA_EVENTS.length; i++) {
    const ev = POOJA_EVENTS[i];
    const user = users[i % users.length];
    const addr = user.addresses[0];
    const fullAddress = `${addr.street}, ${addr.city}, ${addr.state} - ${addr.zipcode}`;
    const eventDate = formatDate(ev.daysOffset);

    const existing = await cateringModel.findOne({
      userId: String(user._id),
      eventDate,
      occasion: ev.occasion,
    });
    if (existing) continue;

    const regTs = Date.now() - (i + 1) * 18 * 60 * 60 * 1000;
    await cateringModel.create({
      userId: String(user._id),
      name: user.name,
      whatsapp: user.phone,
      address: fullAddress,
      eventDate,
      deliveryTime: ev.deliveryTime,
      occasion: ev.occasion,
      guestCount: ev.guestCount,
      dietary: ev.dietary,
      notes: `${ev.occasion} — ${ev.notes}`,
      status: ev.status,
      date: regTs,
    });
    createdCount++;
  }

  const totalEvents = await cateringModel.countDocuments();
  console.log({ newEventsCreated: createdCount, totalEventsInDb: totalEvents });
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('SEED EVENTS ERROR:', err);
  process.exit(1);
});

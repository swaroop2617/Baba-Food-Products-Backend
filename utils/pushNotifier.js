import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import fs from 'fs';
import path from 'path';
import adminDeviceModel from '../models/adminDeviceModel.js';

let firebaseInitialized = false;
let firebaseChecked = false;

const initFirebaseAdmin = () => {
  if (firebaseInitialized) return true;
  if (firebaseChecked) return false;
  firebaseChecked = true;

  try {
    let serviceAccount = null;

    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    } else {
      const localPath = path.resolve(process.cwd(), 'firebase-service-account.json');
      if (fs.existsSync(localPath)) {
        serviceAccount = JSON.parse(fs.readFileSync(localPath, 'utf8'));
      }
    }

    if (!serviceAccount) {
      console.warn('[PUSH] Firebase service account not configured (set FIREBASE_SERVICE_ACCOUNT_JSON).');
      return false;
    }

    if (typeof serviceAccount.private_key === 'string') {
      serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, '\n');
    }

    if (getApps().length === 0) {
      initializeApp({
        credential: cert(serviceAccount)
      });
    }

    firebaseInitialized = true;
    return true;
  } catch (err) {
    console.error('[PUSH] Firebase Admin init error:', err.message);
    return false;
  }
};

const normalizeCategoryName = (raw = '') => {
  const s = String(raw).trim().toLowerCase();
  if (!s) return '';
  if (s.includes('thokku') || s.includes('pickle')) return 'Thokku';
  if (s.includes('podi')) return 'Podi';
  if (s.includes('vathal') || s.includes('vattal') || s.includes('appalam')) return 'Vathal';
  if (s.includes('sweet') || s.includes('laddu') || s.includes('halwa') || s.includes('mysore') || s.includes('burfi') || s.includes('athirasam') || s.includes('jangiri')) {
    return 'Sweet';
  }
  if (s.includes('savour') || s.includes('snack') || s.includes('murukku') || s.includes('mixture') || s.includes('thattai') || s.includes('seedai') || s.includes('karasev') || s.includes('pakoda') || s.includes('ribbon')) {
    return 'Savoury';
  }
  if (s.includes('combo')) return 'Combo';
  return raw.trim().charAt(0).toUpperCase() + raw.trim().slice(1);
};

const resolveOrderCategoryLabel = (items = []) => {
  const categories = new Set();

  for (const item of items) {
    if (!item) continue;
    const directCat = normalizeCategoryName(item.category || '');
    if (directCat) {
      categories.add(directCat);
      continue;
    }
    const sizeStr = String(item.size || '');
    if (sizeStr.startsWith('Combo:')) {
      const comboCat = normalizeCategoryName(sizeStr);
      categories.add(comboCat || 'Combo');
      continue;
    }
    const inferred = normalizeCategoryName(item.name || '');
    if (inferred) {
      categories.add(inferred);
    }
  }

  if (categories.size === 1) {
    return Array.from(categories)[0];
  }
  if (categories.size > 1) {
    return 'Combo & Mixed';
  }
  return '';
};

export const sendAdminPushNotification = async ({ title, body, data = {} }) => {
  try {
    if (!initFirebaseAdmin()) return;

    const devices = await adminDeviceModel.find({}).lean();
    const tokens = devices.map((d) => d.token).filter(Boolean);
    if (tokens.length === 0) {
      console.warn('[PUSH] No registered admin device tokens found in DB.');
      return;
    }

    const stringData = Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, String(v ?? '')])
    );

    const response = await getMessaging().sendEachForMulticast({
      tokens,
      notification: {
        title,
        body
      },
      android: {
        priority: 'high',
        notification: {
          channelId: 'baba_orders_channel',
          sound: 'default',
          defaultSound: true,
          defaultVibrateTimings: true,
          color: '#8B2E1E'
        }
      },
      data: stringData
    });

    console.log(
      `[PUSH] "${title}" -> tokens=${tokens.length}, success=${response.successCount}, failure=${response.failureCount}`
    );

    const invalidTokens = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success) {
        console.error('[PUSH] Delivery error:', resp.error?.code, resp.error?.message);
        const code = resp.error?.code || '';
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          invalidTokens.push(tokens[idx]);
        }
      }
    });

    if (invalidTokens.length > 0) {
      await adminDeviceModel.deleteMany({ token: { $in: invalidTokens } });
    }
  } catch (err) {
    console.error('[PUSH] sendAdminPushNotification error:', err.message);
  }
};

export const notifyAdminNewOrder = async (order) => {
  if (!order) return;
  const items = Array.isArray(order.items) ? order.items : [];
  const totalQty = items.reduce((sum, item) => sum + Number(item?.quantity || 1), 0);
  const categoryLabel = resolveOrderCategoryLabel(items);

  const title = categoryLabel
    ? `New ${categoryLabel} Order Received`
    : 'New Order Received';

  const body = `${totalQty} item${totalQty === 1 ? '' : 's'} • ₹${order.amount} • Tap to see`;

  await sendAdminPushNotification({
    title,
    body,
    data: {
      type: 'order',
      targetId: String(order._id || ''),
      orderCode: String(order.orderCode || ''),
      route: '/orders'
    }
  });
};

export const notifyAdminNewEvent = async (inquiry) => {
  if (!inquiry) return;
  const title = 'New Event Registered';
  const guests = inquiry.guestCount ? `${inquiry.guestCount} guests` : 'Event';
  const when = [inquiry.eventDate, inquiry.deliveryTime].filter(Boolean).join(' • ');
  const body = `${guests}${when ? ` • ${when}` : ''} — Tap to see`;

  await sendAdminPushNotification({
    title,
    body,
    data: {
      type: 'event',
      targetId: String(inquiry._id || ''),
      route: '/catering'
    }
  });
};

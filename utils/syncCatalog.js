import productModel from '../models/productModel.js';
import { broadcast } from './realtime.js';

const BASE_IMG_URL = process.env.BACKEND_PUBLIC_URL || `http://localhost:${process.env.PORT || 4000}/images`;

const VATHAL_PRODUCTS = [
  {
    name: 'Javvarisi Vathal',
    description: 'Traditional sun-dried South Indian sago (javvarisi) fryums seasoned lightly with cumin and rock salt. Puffs up crisp and light in seconds.',
    price: 150,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796314026/cartly_products/vathal_javvarisi.jpg'],
    category: 'Vathals',
    subCategory: 'Travel & Fryums',
    sellingType: 'grams',
    sizes: ['250g', '500g'],
    sizePrices: { '250g': 150, '500g': 275 },
    bestseller: true,
    date: Date.now()
  },
  {
    name: 'Rice Vathal',
    description: 'Crispy homemade sun-dried rice vathal (arisi vathal) crafted from aged raw rice and traditional spices for everyday South Indian meals.',
    price: 175,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796314029/cartly_products/vathal_rice.jpg'],
    category: 'Vathals',
    subCategory: 'Travel & Fryums',
    sellingType: 'grams',
    sizes: ['250g', '500g'],
    sizePrices: { '250g': 175, '500g': 300 },
    bestseller: true,
    date: Date.now()
  },
  {
    name: 'Pumpkin Vathal',
    description: 'Sun-dried ash gourd / pumpkin vathal (poosanikai vathal) prepared in small batches with zero preservatives for crunchy, airy fryums.',
    price: 150,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796314033/cartly_products/vathal_pumpkin.jpg'],
    category: 'Vathals',
    subCategory: 'Travel & Fryums',
    sellingType: 'grams',
    sizes: ['250g', '500g'],
    sizePrices: { '250g': 150, '500g': 275 },
    bestseller: false,
    date: Date.now()
  },
  {
    name: 'Onion Vathal',
    description: 'Flavourful homemade onion vathal (vengaya vathal) sun-dried naturally with shallots and spices — pairs wonderfully with sambar and curd rice.',
    price: 175,
    image: ['https://res.cloudinary.com/dddehcb09/image/upload/v1796314049/cartly_products/vathal_onion.jpg'],
    category: 'Vathals',
    subCategory: 'Travel & Fryums',
    sellingType: 'grams',
    sizes: ['250g', '500g'],
    sizePrices: { '250g': 175, '500g': 300 },
    bestseller: false,
    date: Date.now()
  }
];

export const syncCatalogRatesAndVathals = async () => {
  try {
    const alreadySynced = await productModel.findOne({ name: 'Javvarisi Vathal', category: 'Vathals' });
    if (alreadySynced && alreadySynced.image?.length > 0) return;

    await productModel.updateMany(
      { category: 'Podis' },
      {
        $set: {
          price: 50,
          sellingType: 'grams',
          sizes: ['100g', '250g', '500g'],
          sizePrices: { '100g': 50, '250g': 120, '500g': 220 }
        }
      }
    );

    await productModel.updateMany(
      { category: 'Thokkus' },
      {
        $set: {
          price: 75,
          sellingType: 'grams',
          sizes: ['100g', '250g', '500g'],
          sizePrices: { '100g': 75, '250g': 175, '500g': 300 }
        }
      }
    );

    await productModel.deleteMany({
      category: 'Vathals',
      name: { $nin: VATHAL_PRODUCTS.map((v) => v.name) }
    });

    for (const item of VATHAL_PRODUCTS) {
      await productModel.findOneAndUpdate(
        { name: item.name, category: 'Vathals' },
        { $set: item },
        { upsert: true, new: true }
      );
    }

    broadcast('products_updated');
    console.log('Catalog rates (Podis, Thokkus) and 4 Vathal products synced.');
  } catch (error) {
    console.log('Catalog sync error:', error.message);
  }
};

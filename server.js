import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import connectDb from './config/mongodb.js';
import { connectCloudinary } from './config/cloudinary.js';
import userRouter from './routes/userRoute.js';
import productRouter from './routes/productRoute.js';
import cartRouter from './routes/cartRoute.js';
import orderRouter from './routes/orderRoute.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import cateringRouter from './routes/cateringRoute.js';
import { sseHandler } from './utils/realtime.js';
import { syncCatalogRatesAndVathals } from './utils/syncCatalog.js';
import { invalidateCatalogCache } from './utils/dsaCache.js';
import { rateLimitMiddleware, compressJsonMiddleware } from './middleware/performance.js';

// App Config
const app = express();
app.set('trust proxy', 1);
const port = process.env.PORT || 4000;
connectDb().then(async () => {
  await syncCatalogRatesAndVathals();
  invalidateCatalogCache();
});
connectCloudinary();

// Middlewares
// Middlewares
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost',
    'https://localhost',
    'capacitor://localhost',
    'https://mvx4xlkm-5173.inc1.devtunnels.ms',
    'https://mvx4xlkm-5174.inc1.devtunnels.ms',
    process.env.FRONTEND_URL,
    process.env.ADMIN_URL,
].filter(Boolean);

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));

app.use(rateLimitMiddleware);
app.use(compressJsonMiddleware);
app.use(express.json({ limit: '2mb' }));
app.use('/images', express.static('public/images', { maxAge: '1d', etag: true }));

// API Endpoints
app.use('/api/user', userRouter);
app.use('/api/product', productRouter);
app.use('/api/cart', cartRouter);
app.use('/api/orders', orderRouter);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/catering', cateringRouter);
app.get('/api/events', sseHandler);

app.get('/', (req, res) => {
  res.send('API working');
});

app.listen(port, '0.0.0.0', () => {
  console.log('Server running on port ' + port);
});
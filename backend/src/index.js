import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { connectDatabase } from './config/db.js';
import { ensureBootstrapAdmin } from './config/bootstrapAdmin.js';
import { ensureCatalogSeeded } from './config/ensureCatalog.js';
import Order from './models/Order.js';
import Product from './models/Product.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import storefrontRoutes from './routes/storefront.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { asyncRoute } from './utils/http.js';
import { isEmailConfigured, startEmailWorker } from './services/emailService.js';

const app = express();
const port = Number(process.env.PORT || 4000);
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be set to a random secret of at least 32 characters.');
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map(value => value.trim());

app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: process.env.NODE_ENV === 'production' ? { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'], fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'], connectSrc: ["'self'"], objectSrc: ["'none'"], baseUri: ["'self'"], frameAncestors: ["'none'"] } } : false }));
app.use(cors({ origin(origin, callback) { if (!origin || allowedOrigins.includes(origin)) return callback(null, true); return callback(new Error('Origin is not allowed by CORS.')); }, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'] }));
app.use(compression());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(cookieParser());
app.use(express.json({ limit: '32kb' }));
let dbInitError = null;
const dbReady = connectDatabase()
  .then(async () => {
    await ensureBootstrapAdmin().catch(err => console.error('Bootstrap admin sync error:', err.message));
    await ensureCatalogSeeded().catch(err => console.error('Catalog seed error:', err.message));
    void Order.updateMany({ status: 'cancelled', cancelledAt: { $exists: false } }, [{ $set: { cancelledAt: '$updatedAt', cancelledByEmail: '$email', cancellationSource: 'historical' } }]).catch(() => {});
    startEmailWorker();
  })
  .catch(err => {
    dbInitError = err;
    console.error('MongoDB connection error:', err.message);
  });

app.use('/api', async (req, res, next) => {
  if (mongoose.connection.readyState === 1) return next();
  await dbReady;
  if (mongoose.connection.readyState === 1) return next();
  return res.status(503).json({ message: dbInitError ? 'Database is unavailable. Please check MONGODB_URI and Atlas access.' : 'Connecting to database, please try again.' });
});
app.use('/api/v1/auth/password/forgot', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/v1/storefront/contact', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/v1/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/v1/orders/claim', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/api/v1/orders', rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/health', (req, res) => { const ready = mongoose.connection.readyState === 1; res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'degraded', database: ready ? 'connected' : 'disconnected', emailConfigured: isEmailConfigured(), uptimeSeconds: Math.round(process.uptime()) }); });
app.get('/robots.txt', (req, res) => {
  const siteUrl = process.env.PUBLIC_SITE_URL?.replace(/\/$/, '');
  res.type('text/plain').send(`User-agent: *\nAllow: /${siteUrl ? `\nSitemap: ${siteUrl}/sitemap.xml` : ''}\n`);
});
app.get('/sitemap.xml', asyncRoute(async (req, res) => {
  const siteUrl = process.env.PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (!siteUrl || !/^https:\/\//i.test(siteUrl)) return res.status(503).type('text/plain').send('Set PUBLIC_SITE_URL to the public HTTPS website URL before publishing the sitemap.');
  const products = await Product.find({ isActive: true }).select('slug updatedAt').sort({ createdAt: -1 }).lean();
  const staticPages = ['contact', 'shipping-returns', 'faq', 'privacy', 'terms'];
  const entries = [{ url: siteUrl }, ...staticPages.map(slug => ({ url: `${siteUrl}/pages/${slug}` })), ...products.map(product => ({ url: `${siteUrl}/products/${encodeURIComponent(product.slug)}`, lastmod: new Date(product.updatedAt).toISOString().slice(0, 10) }))];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(entry => `  <url><loc>${entry.url.replace(/&/g, '&amp;')}</loc>${entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>`;
  res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(xml);
}));
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/storefront', storefrontRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/admin', adminRoutes);
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist, { maxAge: '1d', setHeaders(res, filePath) { if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}
app.use(notFound);
app.use(errorHandler);

const server = app.listen(port, () => console.info(`Littlefolk API listening on port ${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(async () => { const mongoose = await import('mongoose'); await mongoose.default.disconnect(); process.exit(0); }));


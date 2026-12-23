import 'dotenv/config';
import mongoose from 'mongoose';
import Product from '../src/models/Product.js';
import { ensureBootstrapAdmin } from '../src/config/bootstrapAdmin.js';
import { demoProducts } from '../../frontend/src/data/products.js';

if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before seeding.');
await mongoose.connect(process.env.MONGODB_URI, { appName: 'littlefolk-seed' });
for (let index = 0; index < demoProducts.length; index += 1) {
  const { name, description, category, price, compareAtPrice, image, rating, reviewCount, badge, stock } = demoProducts[index];
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  await Product.updateOne({ slug }, { $setOnInsert: { slug, name, description, category, price, compareAtPrice, image, rating, reviewCount, badge, stock, isActive: true, featuredRank: demoProducts.length - index, currency: 'PKR' } }, { upsert: true });
}
console.info(`Ensured ${demoProducts.length} catalogue products exist; existing product data and stock were preserved.`);
const adminEmail = await ensureBootstrapAdmin();
if (adminEmail) {
  console.info(`Bootstrapped administrator account for ${adminEmail}.`);
}
await mongoose.disconnect();


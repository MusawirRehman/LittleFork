import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import Product from '../src/models/Product.js';
import User from '../src/models/User.js';
import { demoProducts } from '../../frontend/src/data/products.js';

if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before seeding.');
await mongoose.connect(process.env.MONGODB_URI, { appName: 'littlefolk-seed' });
for (let index = 0; index < demoProducts.length; index += 1) {
  const { name, description, category, price, compareAtPrice, image, rating, reviewCount, badge, stock } = demoProducts[index];
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  await Product.updateOne({ slug }, { $setOnInsert: { slug, name, description, category, price, compareAtPrice, image, rating, reviewCount, badge, stock, isActive: true, featuredRank: demoProducts.length - index, currency: 'PKR' } }, { upsert: true });
}
console.info(`Ensured ${demoProducts.length} catalogue products exist; existing product data and stock were preserved.`);
if (process.env.BOOTSTRAP_ADMIN_EMAIL && process.env.BOOTSTRAP_ADMIN_PASSWORD) {
  if (process.env.BOOTSTRAP_ADMIN_PASSWORD.length < 10) throw new Error('BOOTSTRAP_ADMIN_PASSWORD must contain at least 10 characters.');
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase().trim();
  const passwordHash = await bcrypt.hash(process.env.BOOTSTRAP_ADMIN_PASSWORD, 12);
  await User.updateOne({ email }, { $set: { name: 'Shop owner', role: 'admin', passwordHash, isActive: true }, $setOnInsert: { email } }, { upsert: true });
  console.info(`Bootstrapped administrator account for ${email}. Remove BOOTSTRAP_ADMIN_PASSWORD from the environment after this one-time setup.`);
}
await mongoose.disconnect();


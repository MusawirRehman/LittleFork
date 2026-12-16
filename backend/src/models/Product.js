import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160, index: 'text' },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, required: true, maxlength: 5000 },
  category: { type: String, required: true, enum: ['Home', 'Kitchen', 'Wellness', 'Accessories'], index: true },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, default: 0, min: 0 },
  currency: { type: String, default: 'PKR', enum: ['PKR'] },
  image: { type: String, required: true },
  images: [{ type: String }],
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0, min: 0 },
  badge: { type: String, maxlength: 40 },
  stock: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true, index: true },
  featuredRank: { type: Number, default: 0 },
  tags: [{ type: String, trim: true }],
}, { timestamps: true, versionKey: false });

productSchema.index({ isActive: 1, category: 1, featuredRank: -1, createdAt: -1 });
export default mongoose.model('Product', productSchema);

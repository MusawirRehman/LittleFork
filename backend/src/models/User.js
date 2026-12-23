import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, select: false },
  googleId: { type: String, unique: true, sparse: true },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
  tokenVersion: { type: Number, default: 0 },
  phone: { type: String, trim: true, maxlength: 30 },
  addresses: [{ label: String, name: String, phone: String, line1: String, line2: String, city: String, postalCode: String, country: String, isDefault: Boolean }],
  isActive: { type: Boolean, default: true },
  loginCount: { type: Number, default: 0 },
  lastLoginAt: { type: Date },
}, { timestamps: true, versionKey: false });

export default mongoose.model('User', userSchema);

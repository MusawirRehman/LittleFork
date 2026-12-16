import mongoose from 'mongoose';

const orderClaimSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  codeHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  usedAt: Date,
}, { timestamps: true, versionKey: false });

orderClaimSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
orderClaimSchema.index({ user: 1, createdAt: -1 });
export default mongoose.model('OrderClaim', orderClaimSchema);

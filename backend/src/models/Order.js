import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  items: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }, name: String, image: String, unitPrice: Number, quantity: { type: Number, min: 1 } }],
  shippingAddress: { name: String, phone: String, line1: String, line2: String, city: String, postalCode: String, country: { type: String, default: 'PK' } },
  currency: { type: String, default: 'PKR' },
  subtotal: { type: Number, required: true },
  shipping: { type: Number, default: 0 },
  total: { type: Number, required: true },
  paymentMethod: { type: String, enum: ['cod', 'easypaisa', 'upaisa', 'jazzcash', 'bank_transfer'], default: 'cod' },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'refunded'], default: 'pending' },
  paymentReference: { type: String, trim: true, maxlength: 120 },
  status: { type: String, enum: ['placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'], default: 'placed', index: true },
  cancelledAt: Date,
  cancelledByEmail: { type: String, lowercase: true, trim: true },
  cancelledByUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  cancellationSource: { type: String, enum: ['guest', 'customer', 'admin', 'historical'] },
  notes: { type: String, maxlength: 1000 },
}, { timestamps: true, versionKey: false });

export default mongoose.model('Order', orderSchema);

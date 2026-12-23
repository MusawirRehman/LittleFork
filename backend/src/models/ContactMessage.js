import mongoose from 'mongoose';

const contactMessageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  subject: { type: String, required: true, trim: true, maxlength: 160 },
  orderNumber: { type: String, trim: true, uppercase: true, maxlength: 40 },
  message: { type: String, required: true, trim: true, maxlength: 4000 },
  status: { type: String, enum: ['new', 'resolved'], default: 'new', index: true },
  adminReply: { type: String, trim: true, maxlength: 4000 },
  repliedAt: { type: Date },
  repliedBy: { type: String, lowercase: true, trim: true },
}, { timestamps: true, versionKey: false });

contactMessageSchema.index({ status: 1, createdAt: -1 });
export default mongoose.model('ContactMessage', contactMessageSchema);

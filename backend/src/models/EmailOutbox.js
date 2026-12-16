import mongoose from 'mongoose';

const emailOutboxSchema = new mongoose.Schema({
  to: { type: String, required: true, lowercase: true, trim: true },
  kind: { type: String, enum: ['order_confirmation', 'login_alert', 'order_status', 'password_reset', 'order_update', 'order_claim', 'support_inquiry', 'support_acknowledgement'], required: true },
  subject: { type: String, required: true },
  text: { type: String, required: true },
  status: { type: String, enum: ['pending', 'sending', 'sent', 'failed'], default: 'pending', index: true },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now, index: true },
  sentAt: Date,
  lastError: String,
}, { timestamps: true, versionKey: false });

emailOutboxSchema.index({ status: 1, nextAttemptAt: 1 });
export default mongoose.model('EmailOutbox', emailOutboxSchema);

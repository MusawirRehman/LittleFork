import nodemailer from 'nodemailer';
import EmailOutbox from '../models/EmailOutbox.js';
import { getPaymentMethod } from '../utils/payments.js';

export function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM && Number(process.env.SMTP_PORT) > 0);
}

let transporter;
function getTransporter() {
  if (!isEmailConfigured()) return null;
  if (!transporter) transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    ...(process.env.SMTP_USER && process.env.SMTP_PASS ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } } : {}),
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
  });
  return transporter;
}

async function enqueue(to, kind, subject, text) {
  if (!to) return;
  try { await EmailOutbox.create({ to, kind, subject, text }); }
  catch (error) { console.error('Email notification could not be queued:', error.code || error.name || 'error'); }
}

function orderSupportText(order) {
  const subject = `Complaint about order ${order.orderNumber}`;
  const siteUrl = process.env.PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (siteUrl && /^https?:\/\//i.test(siteUrl)) return `Need help or did not receive your order? Submit a complaint: ${siteUrl}/pages/contact?orderNumber=${encodeURIComponent(order.orderNumber)}&subject=${encodeURIComponent(subject)}`;
  const supportEmail = process.env.SUPPORT_EMAIL?.trim();
  if (supportEmail) return `Need help or did not receive your order? Email your complaint: mailto:${supportEmail}?subject=${encodeURIComponent(subject)}`;
  return `Need help or did not receive your order? Contact the shop through the Contact page and quote order ${order.orderNumber}.`;
}

export const queueLoginAlert = (user) => enqueue(user.email, 'login_alert', 'New sign-in to your Littlefolk account', `Hi ${user.name},\n\nYour Littlefolk account was just signed in at ${new Date().toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })} (Pakistan time). If this was not you, change your password and contact the shop.`);

export const queueOrderConfirmation = (order) => {
  const items = order.items.map(item => `- ${item.name} × ${item.quantity}: Rs. ${(item.unitPrice * item.quantity).toLocaleString('en-PK')}`).join('\n');
  const payment = getPaymentMethod(order.paymentMethod);
  return enqueue(order.email, 'order_confirmation', `Order ${order.orderNumber} received`, `Hi ${order.shippingAddress.name},\n\nThank you for your order. We have received it. Your order will be delivered within 24 hours. We will email you if anything changes.\n\nOrder: ${order.orderNumber}\n${items}\n\nTotal: Rs. ${order.total.toLocaleString('en-PK')}\nPayment: ${payment?.label || order.paymentMethod}\n${payment?.instructions || ''}\n\n${orderSupportText(order)}\n\nLittlefolk`);
};

export const queueOrderStatus = (order) => {
  const cancelled = order.status === 'cancelled';
  return enqueue(order.email, 'order_status', cancelled ? `Order ${order.orderNumber} cancelled` : `Update for order ${order.orderNumber}`, cancelled ? `Hi ${order.shippingAddress.name},\n\nYour order ${order.orderNumber} has been cancelled.\n\n${orderSupportText(order)}\n\nLittlefolk` : `Hi ${order.shippingAddress.name},\n\nYour order ${order.orderNumber} is now: ${order.status}.\n\n${orderSupportText(order)}\n\nLittlefolk`);
};

export const queuePaymentUpdate = order => enqueue(order.email, 'order_status', `Payment update for order ${order.orderNumber}`, `Hi ${order.shippingAddress.name},\n\nThe payment status for order ${order.orderNumber} is now: ${order.paymentStatus}.\n\n${orderSupportText(order)}\n\nLittlefolk`);

export const queueOrderUpdate = (order) => {
  const items = order.items.map(item => `- ${item.name} × ${item.quantity}: Rs. ${(item.unitPrice * item.quantity).toLocaleString('en-PK')}`).join('\n');
  const payment = getPaymentMethod(order.paymentMethod);
  return enqueue(order.email, 'order_update', `Updated details for order ${order.orderNumber}`, `Hi ${order.shippingAddress.name},\n\nYour order details have been updated.\n\nOrder: ${order.orderNumber}\n${items}\n\nUpdated total: Rs. ${order.total.toLocaleString('en-PK')}\nPayment: ${payment?.label || order.paymentMethod}\n${payment?.instructions || ''}\n\n${orderSupportText(order)}\n\nLittlefolk`);
};

export const queuePasswordResetCode = (user, code) => enqueue(user.email, 'password_reset', 'Your Littlefolk password reset code', `Hi ${user.name},\n\nUse this verification code to reset your Littlefolk password: ${code}\n\nThis code expires in 10 minutes and can only be used once. If you did not request a password reset, you can ignore this message.\n\nLittlefolk`);

export const queueOrderClaimCode = (user, code) => enqueue(user.email, 'order_claim', 'Verify your email to find past Littlefolk orders', `Hi ${user.name},\n\nUse this 6-digit code to link your earlier guest orders to your Littlefolk account: ${code}\n\nThis code expires in 10 minutes and can only be used once. If you did not request this, you can ignore this email.\n\nLittlefolk`);

export const queueSupportInquiry = inquiry => {
  const recipient = process.env.SUPPORT_EMAIL?.trim();
  if (!recipient) return Promise.resolve();
  const order = inquiry.orderNumber ? `\nOrder reference: ${inquiry.orderNumber}` : '';
  return enqueue(recipient, 'support_inquiry', `Customer inquiry: ${inquiry.subject}`, `A new message was submitted through the Littlefolk contact page.\n\nFrom: ${inquiry.name} <${inquiry.email}>${order}\n\n${inquiry.message}`);
};

export const queueSupportAcknowledgement = inquiry => enqueue(inquiry.email, 'support_acknowledgement', `We received your message: ${inquiry.subject}`, `Hi ${inquiry.name},\n\nThank you for contacting Littlefolk. Your report has been received and our team will contact you soon at this email address.\n\nReference: ${inquiry._id}${inquiry.orderNumber ? `\nOrder: ${inquiry.orderNumber}` : ''}\nSubject: ${inquiry.subject}\n\nLittlefolk Customer Care`);

export async function sendDirectAdminReply(to, subject, text) {
  const mailer = getTransporter();
  if (mailer) {
    try {
      await mailer.sendMail({ from: process.env.MAIL_FROM.trim(), to, subject, text });
      await EmailOutbox.create({ to, kind: 'support_reply', subject, text, status: 'sent', sentAt: new Date() }).catch(() => {});
      return { delivery: 'sent' };
    } catch (error) {
      console.error('Direct admin reply failed, queuing for retry:', error.code || error.message || 'error');
    }
  }
  await enqueue(to, 'support_reply', subject, text);
  return { delivery: 'queued' };
}

let workerTimer;
let workerBusy = false;
export function startEmailWorker() {
  if (workerTimer) return;
  void EmailOutbox.updateMany({ status: 'sending' }, { $set: { status: 'pending', nextAttemptAt: new Date() } }).catch(error => console.error('Could not recover pending email jobs:', error.code || error.name || 'error'));
  workerTimer = setInterval(async () => {
    if (workerBusy) return;
    workerBusy = true;
    try {
      const mailer = getTransporter();
      if (!mailer) return;
      for (let i = 0; i < 10; i += 1) {
        const job = await EmailOutbox.findOneAndUpdate({ status: 'pending', nextAttemptAt: { $lte: new Date() } }, { $set: { status: 'sending' } }, { sort: { createdAt: 1 }, new: true });
        if (!job) break;
        try {
          await mailer.sendMail({ from: process.env.MAIL_FROM, to: job.to, subject: job.subject, text: job.text });
          job.status = 'sent'; job.sentAt = new Date(); job.lastError = undefined; await job.save();
        } catch (error) {
          job.attempts += 1; job.lastError = String(error.code || error.name || 'send_failed').slice(0, 80);
          if (job.attempts >= 5) job.status = 'failed';
          else { job.status = 'pending'; job.nextAttemptAt = new Date(Date.now() + Math.min(60, 2 ** job.attempts) * 60_000); }
          await job.save(); console.error('Email delivery attempt failed:', job.lastError);
        }
      }
    } catch (error) { console.error('Email worker error:', error.code || error.name || 'error'); }
    finally { workerBusy = false; }
  }, 5000);
  workerTimer.unref();
}

import { Router } from 'express';
import { z } from 'zod';
import ContactMessage from '../models/ContactMessage.js';
import { asyncRoute } from '../utils/http.js';
import { isEmailConfigured, queueSupportAcknowledgement, queueSupportInquiry } from '../services/emailService.js';
import { getPaymentMethods } from '../utils/payments.js';

const router = Router();

function contactDetails() {
  const rawNum = String(process.env.WHATSAPP_NUMBER || process.env.SUPPORT_PHONE || '923461603215').replace(/\D/g, '').replace(/^00/, '');
  const whatsAppNumber = rawNum.length >= 8 && rawNum.length <= 15 ? rawNum : '923461603215';
  return {
    email: (process.env.SUPPORT_EMAIL || 'musawirrehman0808@gmail.com').trim(),
    phone: process.env.SUPPORT_PHONE || '+92 3327210720',
    whatsAppNumber,
  };
}

router.get('/bootstrap', (req, res) => {
  const google = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI);
  res.set('Cache-Control', 'no-store').json({
    contact: contactDetails(),
    paymentMethods: getPaymentMethods(),
    providers: { google },
  });
});

router.get('/payment-methods', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ paymentMethods: getPaymentMethods() });
});

router.get('/contact', (req, res) => {
  res.set('Cache-Control', 'public, max-age=300').json(contactDetails());
});

router.post('/contact', asyncRoute(async (req, res) => {
  const input = z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254), subject: z.string().trim().min(3).max(160), orderNumber: z.string().trim().max(40).optional(), message: z.string().trim().min(10).max(4000), company: z.string().max(0).optional() }).parse(req.body);
  const inquiry = await ContactMessage.create({ name: input.name, email: input.email.toLowerCase(), subject: input.subject, orderNumber: input.orderNumber, message: input.message });
  await Promise.all([queueSupportInquiry(inquiry), queueSupportAcknowledgement(inquiry)]);
  res.status(201).json({ message: 'Thank you! Your report has been received. Our team will contact you soon at the email address you provided.', id: inquiry._id, notification: isEmailConfigured() ? 'queued' : 'smtp_setup_required' });
}));

export default router;

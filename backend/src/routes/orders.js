import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { asyncRoute, pageParams } from '../utils/http.js';
import { isEmailConfigured, queueOrderClaimCode, queueOrderConfirmation, queueOrderStatus, queueOrderUpdate } from '../services/emailService.js';
import OrderClaim from '../models/OrderClaim.js';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { getPaymentMethod } from '../utils/payments.js';

const router = Router();
const schema = z.object({
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  items: z.array(z.object({ productId: z.string().trim().min(1).max(100), name: z.string().trim().max(160).optional(), quantity: z.number().int().min(1).max(10) })).min(1).max(30),
  shippingAddress: z.object({ name: z.string().trim().min(2).max(100), phone: z.string().trim().min(7).max(30), line1: z.string().trim().min(5).max(200), line2: z.string().trim().max(200).optional(), city: z.string().trim().min(2).max(100), postalCode: z.string().trim().min(2).max(20), country: z.string().trim().max(2).default('PK') }),
  notes: z.string().max(1000).optional(),
  paymentMethod: z.enum(['cod', 'easypaisa', 'upaisa', 'bank_transfer']).default('cod'),
  paymentReference: z.string().trim().max(120).optional(),
}).superRefine((data, ctx) => {
  if (data.paymentMethod !== 'cod' && (!data.paymentReference || data.paymentReference.trim().length < 3)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['paymentReference'], message: 'Enter your transaction reference / ID for manual payment verification.' });
  }
});
const makeOrderNumber = () => `LF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
const hashOrderClaimCode = code => createHmac('sha256', process.env.JWT_SECRET).update(code).digest('hex');
const orderClaimMessage = 'If earlier guest orders match your account email, a verification code has been sent.';
const editSchema = z.object({
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  items: z.array(z.object({ productId: z.string().regex(/^[0-9a-f]{24}$/i), quantity: z.number().int().min(1).max(10) })).min(1).max(30),
  shippingAddress: z.object({ name: z.string().trim().min(2).max(100), phone: z.string().trim().min(7).max(30), line1: z.string().trim().min(5).max(200), city: z.string().trim().min(2).max(100), postalCode: z.string().trim().min(2).max(20), country: z.string().trim().max(2).default('PK') }),
});


router.post('/', optionalAuthenticate, asyncRoute(async (req, res) => {
  const input = schema.parse(req.body);
  const paymentMethod = getPaymentMethod(input.paymentMethod);
  if (!paymentMethod?.available) return res.status(409).json({ message: 'This payment method is not configured yet. Please choose another payment option.' });
  const session = await mongoose.startSession();
  let created;
  try {
    await session.withTransaction(async () => {
      const idCandidates = [];
      const nameCandidates = [];
      for (const item of input.items) {
        if (/^[0-9a-f]{24}$/i.test(item.productId)) idCandidates.push(item.productId);
        else if (item.name) nameCandidates.push(item.name);
      }
      const orFilters = [];
      if (idCandidates.length) orFilters.push({ _id: { $in: idCandidates } });
      if (nameCandidates.length) orFilters.push({ name: { $in: nameCandidates } });
      if (!orFilters.length) { const error = new Error('One or more items are no longer available.'); error.status = 409; throw error; }

      const products = await Product.find({ isActive: true, $or: orFilters }).session(session);
      const byId = new Map(products.map(p => [p._id.toString(), p]));
      const byName = new Map(products.map(p => [p.name.toLowerCase(), p]));

      const quantities = new Map();
      const resolvedProducts = new Map();
      for (const item of input.items) {
        const product = (/^[0-9a-f]{24}$/i.test(item.productId) ? byId.get(item.productId) : null)
          || (item.name ? byName.get(item.name.toLowerCase()) : null);
        if (!product) { const error = new Error(`${item.name || 'This item'} is no longer available. Please refresh the page and try again.`); error.status = 409; throw error; }
        const key = product._id.toString();
        quantities.set(key, (quantities.get(key) || 0) + item.quantity);
        resolvedProducts.set(key, product);
      }

      const lines = [];
      for (const [productId, quantity] of quantities) {
        const product = resolvedProducts.get(productId);
        const updated = await Product.findOneAndUpdate({ _id: product._id, isActive: true, stock: { $gte: quantity } }, { $inc: { stock: -quantity } }, { new: true, session });
        if (!updated) { const error = new Error(`${product.name} does not have enough stock right now.`); error.status = 409; throw error; }
        lines.push({ product: product._id, name: product.name, image: product.image, unitPrice: product.price, quantity });
      }
      const subtotal = lines.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const shipping = subtotal >= 5000 ? 0 : 250;
      [created] = await Order.create([{ orderNumber: makeOrderNumber(), user: req.user?._id, email: input.email, items: lines, shippingAddress: input.shippingAddress, subtotal, shipping, total: subtotal + shipping, notes: input.notes, paymentMethod: input.paymentMethod, paymentReference: input.paymentReference || undefined, paymentStatus: 'pending', status: 'placed' }], { session });
    });
  } finally { await session.endSession(); }
  void queueOrderConfirmation(created);
  res.status(201).json({ order: { id: created._id, orderNumber: created.orderNumber, email: created.email, shippingAddress: created.shippingAddress, subtotal: created.subtotal, shipping: created.shipping, total: created.total, status: created.status, paymentStatus: created.paymentStatus, paymentMethod: created.paymentMethod, paymentReference: created.paymentReference, paymentInstructions: paymentMethod.instructions, items: created.items, createdAt: created.createdAt }, notification: isEmailConfigured() ? 'queued' : 'smtp_setup_required' });
}));

router.get('/mine', authenticate, asyncRoute(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const [orders, total] = await Promise.all([Order.find({ user: req.user._id }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Order.countDocuments({ user: req.user._id })]);
  res.json({ orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.post('/claim/request', authenticate, asyncRoute(async (req, res) => {
  const now = new Date();
  const tooSoon = await OrderClaim.exists({ user: req.user._id, createdAt: { $gt: new Date(now.getTime() - 60_000) } });
  if (tooSoon) return res.json({ message: orderClaimMessage });
  const guestOrders = await Order.countDocuments({ email: req.user.email, user: { $exists: false } });
  if (guestOrders) {
    const code = String(randomInt(100000, 1_000_000));
    await OrderClaim.updateMany({ user: req.user._id, usedAt: { $exists: false } }, { $set: { usedAt: now } });
    await OrderClaim.create({ user: req.user._id, email: req.user.email, codeHash: hashOrderClaimCode(code), expiresAt: new Date(now.getTime() + 10 * 60_000) });
    await queueOrderClaimCode(req.user, code);
  }
  res.json({ message: orderClaimMessage });
}));

router.post('/claim/verify', authenticate, asyncRoute(async (req, res) => {
  const input = z.object({ code: z.string().regex(/^\d{6}$/) }).parse(req.body);
  const claim = await OrderClaim.findOne({ user: req.user._id, email: req.user.email, usedAt: { $exists: false }, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } }).sort({ createdAt: -1 });
  if (!claim) return res.status(400).json({ message: 'Code is invalid or expired. Request a new code and try again.' });
  const attempt = await OrderClaim.findOneAndUpdate({ _id: claim._id, attempts: { $lt: 5 }, usedAt: { $exists: false } }, { $inc: { attempts: 1 } }, { new: true });
  if (!attempt) return res.status(400).json({ message: 'Code is invalid or expired. Request a new code and try again.' });
  const expected = Buffer.from(attempt.codeHash, 'hex');
  const supplied = Buffer.from(hashOrderClaimCode(input.code), 'hex');
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return res.status(400).json({ message: 'Code is invalid or expired. Request a new code and try again.' });
  const session = await mongoose.startSession();
  let linkedCount = 0;
  try {
    await session.withTransaction(async () => {
      const consumed = await OrderClaim.findOneAndUpdate({ _id: attempt._id, usedAt: { $exists: false }, expiresAt: { $gt: new Date() } }, { $set: { usedAt: new Date() } }, { new: true, session });
      if (!consumed) { const error = new Error('Code is invalid or expired. Request a new code and try again.'); error.status = 400; throw error; }
      const result = await Order.updateMany({ email: req.user.email, user: { $exists: false } }, { $set: { user: req.user._id } }, { session });
      linkedCount = result.modifiedCount;
      await OrderClaim.updateMany({ user: req.user._id, usedAt: { $exists: false } }, { $set: { usedAt: new Date() } }, { session });
    });
  } finally { await session.endSession(); }
  res.json({ message: linkedCount ? `${linkedCount} earlier guest order${linkedCount === 1 ? '' : 's'} linked to your account.` : 'No unlinked guest orders were found for this account email.', linkedCount });
}));

function assertOrderOwnership(order, req) {
  if (req.user?.role === 'admin') return;
  if (order.user) {
    if (!req.user || order.user.toString() !== req.user._id.toString()) {
      const error = new Error('Please sign in with the account that placed this order to access it.');
      error.status = 403;
      throw error;
    }
  } else if (req.user && order.email !== req.user.email) {
    const error = new Error('You can only view and manage your own orders.');
    error.status = 403;
    throw error;
  }
}

router.get('/lookup/:orderNumber', optionalAuthenticate, asyncRoute(async (req, res) => {
  const email = String(req.query.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ message: 'Enter the email address used at checkout.' });
  const order = await Order.findOne({ orderNumber: req.params.orderNumber.toUpperCase(), email }).select('orderNumber user email status paymentMethod paymentStatus paymentReference subtotal total shipping currency createdAt items shippingAddress').lean();
  if (!order) return res.status(404).json({ message: 'We could not find an order with those details.' });
  assertOrderOwnership(order, req);
  const { user: _owner, ...safeOrder } = order;
  res.json({ order: safeOrder });
}));

router.post('/lookup/:orderNumber/cancel', optionalAuthenticate, asyncRoute(async (req, res) => {
  const input = z.object({ email: z.string().trim().email().max(254).transform(v => v.toLowerCase()) }).parse(req.body);
  const session = await mongoose.startSession();
  let cancelledOrder;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ orderNumber: req.params.orderNumber.toUpperCase(), email: input.email }).session(session);
      if (!order) { const error = new Error('We could not find an order with those details.'); error.status = 404; throw error; }
      assertOrderOwnership(order, req);
      if (order.status !== 'placed') { const error = new Error('This order can no longer be cancelled because it has already been confirmed or processed.'); error.status = 409; throw error; }
      for (const item of order.items) await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
      order.status = 'cancelled';
      order.cancelledAt = new Date();
      order.cancelledByEmail = req.user?.email || input.email;
      order.cancelledByUser = req.user?._id;
      order.cancellationSource = req.user ? 'customer' : 'guest';
      await order.save({ session });
      cancelledOrder = order;
    });
  } finally { await session.endSession(); }
  void queueOrderStatus(cancelledOrder);
  res.json({ order: cancelledOrder, notification: isEmailConfigured() ? 'queued' : 'smtp_setup_required' });
}));

router.patch('/lookup/:orderNumber', optionalAuthenticate, asyncRoute(async (req, res) => {
  const input = editSchema.parse(req.body);
  const quantities = new Map();
  for (const item of input.items) quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
  const session = await mongoose.startSession();
  let updatedOrder;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({ orderNumber: req.params.orderNumber.toUpperCase(), email: input.email }).session(session);
      if (!order) { const error = new Error('We could not find an order with those details.'); error.status = 404; throw error; }
      assertOrderOwnership(order, req);
      if (order.status !== 'placed') { const error = new Error('This order can no longer be edited because it has already been confirmed or processed.'); error.status = 409; throw error; }
      const ids = [...quantities.keys()];
      const products = await Product.find({ _id: { $in: ids }, isActive: true }).session(session);
      if (products.length !== ids.length) { const error = new Error('One or more selected products are no longer available.'); error.status = 409; throw error; }
      for (const item of order.items) await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
      const byId = new Map(products.map(product => [product._id.toString(), product]));
      const lines = [];
      for (const [productId, quantity] of quantities) {
        const product = byId.get(productId);
        const reserved = await Product.findOneAndUpdate({ _id: product._id, isActive: true, stock: { $gte: quantity } }, { $inc: { stock: -quantity } }, { new: true, session });
        if (!reserved) { const error = new Error(`${product.name} does not have enough stock for that quantity.`); error.status = 409; throw error; }
        lines.push({ product: product._id, name: product.name, image: product.image, unitPrice: product.price, quantity });
      }
      const subtotal = lines.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      order.items = lines;
      order.shippingAddress = input.shippingAddress;
      order.subtotal = subtotal;
      order.shipping = subtotal >= 5000 ? 0 : 250;
      order.total = subtotal + order.shipping;
      await order.save({ session });
      updatedOrder = order;
    });
  } finally { await session.endSession(); }
  void queueOrderUpdate(updatedOrder);
  res.json({ order: updatedOrder, notification: isEmailConfigured() ? 'queued' : 'smtp_setup_required' });
}));

export default router;


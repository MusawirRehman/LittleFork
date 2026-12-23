import { Router } from 'express';
import { z } from 'zod';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { asyncRoute, pageParams } from '../utils/http.js';
import { queueOrderStatus, queuePaymentUpdate, sendDirectAdminReply } from '../services/emailService.js';
import ContactMessage from '../models/ContactMessage.js';

const router = Router();
router.use(authenticate, requireAdmin);
const productSchema = z.object({ name: z.string().trim().min(2).max(160), description: z.string().trim().min(10).max(5000), category: z.enum(['Home', 'Kitchen', 'Wellness', 'Accessories']), price: z.number().int().nonnegative(), compareAtPrice: z.number().int().nonnegative().optional(), image: z.string().url(), stock: z.number().int().nonnegative(), badge: z.string().max(40).optional(), featuredRank: z.number().int().optional(), isActive: z.boolean().optional() });
const slugify = s => s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 140);

router.get('/summary', asyncRoute(async (req, res) => {
  const [products, activeProducts, orders, cancelledOrders, revenue, latestOrders, inventory, totalUsers, customerCount, loginStats, salesStats, topProducts] = await Promise.all([
    Product.countDocuments(), Product.countDocuments({ isActive: true }), Order.countDocuments(),
    Order.countDocuments({ status: 'cancelled' }),
    Order.aggregate([{ $match: { paymentStatus: { $in: ['paid', 'pending'] }, status: { $ne: 'cancelled' } } }, { $group: { _id: null, amount: { $sum: '$total' } } }]),
    Order.find().sort({ createdAt: -1 }).limit(8).select('orderNumber email total subtotal shipping items shippingAddress paymentMethod paymentStatus paymentReference status cancelledAt cancellationSource createdAt').lean(),
    Product.aggregate([{ $match: { isActive: true } }, { $group: { _id: null, stockUnits: { $sum: '$stock' }, lowStock: { $sum: { $cond: [{ $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', 5] }] }, 1, 0] } }, outOfStock: { $sum: { $cond: [{ $eq: ['$stock', 0] }, 1, 0] } } } }]),
    User.countDocuments(),
    User.countDocuments({ role: 'customer' }),
    User.aggregate([{ $group: { _id: null, totalLogins: { $sum: { $ifNull: ['$loginCount', 0] } } } }]),
    Order.aggregate([{ $match: { status: { $ne: 'cancelled' } } }, { $unwind: '$items' }, { $group: { _id: null, unitsSold: { $sum: '$items.quantity' } } }]),
    Order.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.name', unitsSold: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.unitPrice', '$items.quantity'] } } } },
      { $sort: { unitsSold: -1 } },
      { $limit: 5 },
    ]),
  ]);
  res.json({
    summary: {
      products,
      activeProducts,
      orders,
      cancelledOrders,
      grossOrderValue: revenue[0]?.amount || 0,
      latestOrders,
      stockUnits: inventory[0]?.stockUnits || 0,
      lowStock: inventory[0]?.lowStock || 0,
      outOfStock: inventory[0]?.outOfStock || 0,
      totalUsers,
      customerCount,
      totalLogins: loginStats[0]?.totalLogins || 0,
      unitsSold: salesStats[0]?.unitsSold || 0,
      topProducts: topProducts.map(item => ({ name: item._id, unitsSold: item.unitsSold, revenue: item.revenue })),
    },
  });
}));

router.get('/users', asyncRoute(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const [users, total, orderStats] = await Promise.all([
    User.find().sort({ createdAt: -1 }).skip(skip).limit(limit).select('name email role isActive loginCount lastLoginAt createdAt').lean(),
    User.countDocuments(),
    Order.aggregate([
      {
        $group: {
          _id: '$email',
          orderCount: { $sum: 1 },
          cancelledCount: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
          totalSpent: { $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$total', 0] } },
        },
      },
    ]),
  ]);
  const statsByEmail = new Map(orderStats.map(s => [s._id, s]));
  const enrichedUsers = users.map(u => {
    const stat = statsByEmail.get(u.email);
    return {
      ...u,
      orderCount: stat?.orderCount || 0,
      cancelledCount: stat?.cancelledCount || 0,
      totalSpent: stat?.totalSpent || 0,
    };
  });
  res.json({ users: enrichedUsers, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.patch('/users/:id/status', asyncRoute(async (req, res) => {
  const input = z.object({ isActive: z.boolean() }).parse(req.body);
  if (req.params.id === req.user._id.toString() && !input.isActive) {
    return res.status(409).json({ message: 'You cannot deactivate your own admin account.' });
  }
  const user = await User.findByIdAndUpdate(req.params.id, { $set: { isActive: input.isActive } }, { new: true }).select('name email role isActive loginCount lastLoginAt createdAt').lean();
  if (!user) return res.status(404).json({ message: 'User not found.' });
  res.json({ user });
}));

router.delete('/users/:id', asyncRoute(async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    return res.status(409).json({ message: 'You cannot delete the active admin account.' });
  }
  const target = await User.findById(req.params.id);
  if (!target) return res.status(404).json({ message: 'User not found.' });
  if (target.role === 'admin') {
    return res.status(409).json({ message: 'Admin account cannot be deleted.' });
  }
  await User.deleteOne({ _id: target._id });
  res.json({ message: 'User removed.' });
}));

router.get('/products', asyncRoute(async (req, res) => {
  const products = await Product.find().sort({ createdAt: -1 }).lean();
  res.json({ products });
}));
router.post('/products', asyncRoute(async (req, res) => {
  const input = productSchema.parse(req.body);
  const slug = `${slugify(input.name)}-${Math.random().toString(36).slice(2, 6)}`;
  const product = await Product.create({ ...input, slug });
  res.status(201).json({ product });
}));
router.patch('/products/:id', asyncRoute(async (req, res) => {
  const input = productSchema.partial().parse(req.body);
  const product = await Product.findByIdAndUpdate(req.params.id, { $set: input }, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  res.json({ product });
}));
router.delete('/products/:id', asyncRoute(async (req, res) => {
  if (req.query.permanent === 'true') {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Product not found.' });
    return res.json({ message: 'Product permanently deleted.' });
  }
  const product = await Product.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  res.json({ message: 'Product archived.' });
}));
router.get('/orders', asyncRoute(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = req.query.status ? { status: req.query.status } : {};
  const [orders, total] = await Promise.all([Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), Order.countDocuments(filter)]);
  res.json({ orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
router.get('/contact-messages', asyncRoute(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const [messages, total] = await Promise.all([ContactMessage.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(), ContactMessage.countDocuments()]);
  res.json({ messages, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
router.patch('/contact-messages/:id', asyncRoute(async (req, res) => {
  const input = z.object({ status: z.enum(['new', 'resolved']) }).parse(req.body);
  const message = await ContactMessage.findByIdAndUpdate(req.params.id, { $set: { status: input.status } }, { new: true, runValidators: true }).lean();
  if (!message) return res.status(404).json({ message: 'Contact message not found.' });
  res.json({ message });
}));
router.post('/contact-messages/:id/reply', asyncRoute(async (req, res) => {
  const input = z.object({
    subject: z.string().trim().min(2).max(200),
    reply: z.string().trim().min(2).max(4000),
  }).parse(req.body);
  const existing = await ContactMessage.findById(req.params.id);
  if (!existing) return res.status(404).json({ message: 'Contact message not found.' });
  const { delivery } = await sendDirectAdminReply(existing.email, input.subject, input.reply);
  existing.adminReply = input.reply;
  existing.repliedAt = new Date();
  existing.repliedBy = req.user.email;
  existing.status = 'resolved';
  await existing.save();
  res.json({ message: existing, delivery });
}));

router.delete('/contact-messages/:id', asyncRoute(async (req, res) => {
  const deleted = await ContactMessage.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ message: 'Message not found.' });
  res.json({ message: 'Customer message removed.' });
}));
router.patch('/orders/:id/payment', asyncRoute(async (req, res) => {
  const input = z.object({ paymentStatus: z.enum(['pending', 'paid', 'refunded']) }).parse(req.body);
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  if (order.paymentStatus === input.paymentStatus) return res.json({ order });
  order.paymentStatus = input.paymentStatus;
  await order.save();
  void queuePaymentUpdate(order);
  res.json({ order });
}));
router.patch('/orders/:id/status', asyncRoute(async (req, res) => {
  const input = z.object({ status: z.enum(['confirmed', 'processing', 'shipped', 'delivered', 'cancelled']) }).parse(req.body);
  const session = await Order.startSession();
  let updated;
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(req.params.id).session(session);
      if (!order) { const error = new Error('Order not found.'); error.status = 404; throw error; }
      const transitions = { placed: ['confirmed', 'cancelled'], confirmed: ['processing', 'cancelled'], processing: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [] };
      if (!transitions[order.status]?.includes(input.status)) { const error = new Error(`Order cannot move from ${order.status} to ${input.status}.`); error.status = 409; throw error; }
      if (input.status === 'cancelled') {
        for (const item of order.items) await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
        order.cancelledAt = new Date();
        order.cancelledByEmail = req.user.email;
        order.cancelledByUser = req.user._id;
        order.cancellationSource = 'admin';
      }
      order.status = input.status;
      await order.save({ session });
      updated = order;
    });
  } finally { await session.endSession(); }
  void queueOrderStatus(updated);
  res.json({ order: updated });
}));

router.delete('/orders/:id', asyncRoute(async (req, res) => {
  const session = await Order.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(req.params.id).session(session);
      if (!order) { const error = new Error('Order not found.'); error.status = 404; throw error; }
      if (order.status !== 'cancelled' && order.status !== 'delivered') {
        for (const item of order.items) {
          await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }, { session });
        }
      }
      await Order.deleteOne({ _id: order._id }).session(session);
    });
  } finally { await session.endSession(); }
  res.json({ message: 'Order deleted.' });
}));

export default router;

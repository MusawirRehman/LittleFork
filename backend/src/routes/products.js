import { Router } from 'express';
import Product from '../models/Product.js';
import { asyncRoute, pageParams } from '../utils/http.js';

const router = Router();
function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 80); }

router.get('/', asyncRoute(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query);
  const filter = { isActive: true };
  if (['Home', 'Kitchen', 'Wellness', 'Accessories'].includes(req.query.category)) filter.category = req.query.category;
  if (req.query.q?.trim()) filter.$text = { $search: req.query.q.trim().slice(0, 80) };
  else if (req.query.search?.trim()) filter.name = { $regex: escapeRegex(req.query.search.trim()), $options: 'i' };
  const sortMap = { 'price-asc': { price: 1 }, 'price-desc': { price: -1 }, 'rating': { rating: -1, reviewCount: -1 }, 'newest': { createdAt: -1 }, 'featured': { featuredRank: -1, createdAt: -1 } };
  const [products, total] = await Promise.all([Product.find(filter).sort(sortMap[req.query.sort] || sortMap.featured).skip(skip).limit(limit).lean(), Product.countDocuments(filter)]);
  res.json({ products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

router.get('/:idOrSlug', asyncRoute(async (req, res) => {
  const byId = /^[0-9a-f]{24}$/i.test(req.params.idOrSlug);
  const product = await Product.findOne({ [byId ? '_id' : 'slug']: req.params.idOrSlug, isActive: true }).lean();
  if (!product) return res.status(404).json({ message: 'We could not find that product.' });
  res.json({ product });
}));

export default router;

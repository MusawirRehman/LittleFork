import jwt from 'jsonwebtoken';
import User from '../models/User.js';

async function loadSessionUser(req, res, next, required) {
  const token = req.cookies?.lf_session || req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) {
    if (required) return res.status(401).json({ message: 'Please sign in to continue.' });
    return next();
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { issuer: 'littlefolk-api', audience: 'littlefolk-web' });
    const user = await User.findById(payload.sub).select('+passwordHash').lean();
    if (!user || !user.isActive || (user.tokenVersion || 0) !== (payload.ver || 0)) {
      if (required) return res.status(401).json({ message: 'Your session is no longer active. Please sign in again.' });
      return next();
    }
    req.user = user;
    return next();
  } catch {
    if (required) return res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
    return next();
  }
}

export function authenticate(req, res, next) {
  return loadSessionUser(req, res, next, true);
}

export function optionalAuthenticate(req, res, next) {
  return loadSessionUser(req, res, next, false);
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Admin access required.' });
  return next();
}

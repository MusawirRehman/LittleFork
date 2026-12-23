import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import { asyncRoute } from '../utils/http.js';
import { authenticate } from '../middleware/auth.js';
import { queueLoginAlert, queuePasswordResetCode } from '../services/emailService.js';
import PasswordReset from '../models/PasswordReset.js';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';

const router = Router();
const credentials = z.object({ email: z.string().trim().email().max(254).transform(v => v.toLowerCase()), password: z.string().min(8).max(128) });
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000, ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}) });
const publicUser = user => ({ id: user._id, name: user.name, email: user.email, role: user.role, hasPassword: Boolean(user.passwordHash) });
const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI);
const googleClient = () => new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, process.env.GOOGLE_REDIRECT_URI);
const oauthCookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 10 * 60 * 1000 });

function createSession(user, res) {
  const token = jwt.sign({ sub: user._id.toString(), role: user.role, ver: user.tokenVersion || 0 }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d', issuer: 'littlefolk-api', audience: 'littlefolk-web' });
  res.cookie('lf_session', token, cookieOptions());
}

router.get('/providers', (req, res) => res.json({ google: googleConfigured() }));
router.get('/google', asyncRoute(async (req, res) => {
  if (!googleConfigured()) return res.status(503).json({ message: 'Google sign-in is not configured yet.' });
  const state = randomBytes(32).toString('hex');
  const nonce = randomBytes(32).toString('hex');
  res.cookie('lf_google_oauth', `${state}.${nonce}`, oauthCookieOptions());
  const url = googleClient().generateAuthUrl({ access_type: 'online', scope: ['openid', 'email', 'profile'], state, nonce, prompt: 'select_account' });
  res.redirect(url);
}));
router.get('/google/callback', asyncRoute(async (req, res) => {
  res.clearCookie('lf_google_oauth', { ...oauthCookieOptions(), maxAge: undefined });
  const [state, nonce] = String(req.cookies?.lf_google_oauth || '').split('.');
  if (!googleConfigured() || !state || !nonce || req.query.state !== state || typeof req.query.code !== 'string') return res.status(400).json({ message: 'The Google sign-in request is invalid or expired. Please try again.' });
  const client = googleClient();
  const { tokens } = await client.getToken({ code: req.query.code, redirect_uri: process.env.GOOGLE_REDIRECT_URI });
  if (!tokens.id_token) return res.status(400).json({ message: 'Google did not return a valid sign-in token.' });
  const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
  const profile = ticket.getPayload();
  if (!profile?.sub || !profile.email || !profile.email_verified || profile.nonce !== nonce) return res.status(400).json({ message: 'The Google account could not be verified.' });
  const email = profile.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: profile.sub }, { email }] }).select('+passwordHash');
  if (user && !user.isActive) return res.status(403).json({ message: 'This account is not active.' });
  if (user?.googleId && user.googleId !== profile.sub) return res.status(409).json({ message: 'This email is linked to a different Google account.' });
  if (!user) user = new User({ name: profile.name?.trim().slice(0, 100) || email.split('@')[0], email, role: 'customer' });
  user.googleId = profile.sub;
  user.loginCount = (user.loginCount || 0) + 1;
  user.lastLoginAt = new Date();
  await user.save();
  createSession(user, res);
  void queueLoginAlert(user);
  res.redirect('/?auth=google');
}));

router.post('/register', asyncRoute(async (req, res) => {
  const input = z.object({ name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254).transform(v => v.toLowerCase()), password: z.string().min(8).max(128) }).parse(req.body);
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({ name: input.name, email: input.email, passwordHash, role: 'customer', loginCount: 1, lastLoginAt: new Date() });
  createSession(user, res);
  res.status(201).json({ user: publicUser(user) });
}));

router.post('/login', asyncRoute(async (req, res) => {
  const input = credentials.parse(req.body);
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) return res.status(404).json({ message: 'No account was found for this email. Please create an account first.' });
  if (!user.isActive || !user.passwordHash || !(await bcrypt.compare(input.password, user.passwordHash))) return res.status(401).json({ message: 'The password is incorrect. Please try again or reset it.' });
  user.loginCount = (user.loginCount || 0) + 1;
  user.lastLoginAt = new Date();
  await user.save();
  createSession(user, res);
  void queueLoginAlert(user);
  res.json({ user: publicUser(user) });
}));

const forgotPasswordInput = z.object({ email: z.string().trim().email().max(254).transform(v => v.toLowerCase()) });
const resetPasswordInput = z.object({ email: z.string().trim().email().max(254).transform(v => v.toLowerCase()), code: z.string().regex(/^\d{6}$/), newPassword: z.string().min(8).max(128) });
const genericResetMessage = 'If an active account uses that email, a verification code has been sent. Check your inbox and spam folder.';
const hashResetCode = code => createHmac('sha256', process.env.JWT_SECRET).update(code).digest('hex');

router.post('/password/forgot', asyncRoute(async (req, res) => {
  const { email } = forgotPasswordInput.parse(req.body);
  const now = new Date();
  const tooSoon = await PasswordReset.exists({ email, createdAt: { $gt: new Date(now.getTime() - 60_000) } });
  if (tooSoon) return res.json({ message: genericResetMessage });
  const user = await User.findOne({ email, isActive: true }).select('name email').lean();
  if (user) {
    const code = String(randomInt(100000, 1_000_000));
    await PasswordReset.updateMany({ email, consumedAt: { $exists: false } }, { $set: { consumedAt: now } });
    await PasswordReset.create({ email, codeHash: hashResetCode(code), expiresAt: new Date(now.getTime() + 10 * 60_000) });
    await queuePasswordResetCode(user, code);
  }
  res.json({ message: genericResetMessage });
}));

router.post('/password/reset', asyncRoute(async (req, res) => {
  const input = resetPasswordInput.parse(req.body);
  const reset = await PasswordReset.findOne({ email: input.email, consumedAt: { $exists: false }, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } }).sort({ createdAt: -1 });
  if (!reset) return res.status(400).json({ message: 'Code is invalid or expired. Request a new code and try again.' });
  const attempt = await PasswordReset.findOneAndUpdate({ _id: reset._id, attempts: { $lt: 5 }, consumedAt: { $exists: false } }, { $inc: { attempts: 1 } }, { new: true });
  if (!attempt) return res.status(400).json({ message: 'Code is invalid or expired. Request a new code and try again.' });
  const expected = Buffer.from(attempt.codeHash, 'hex');
  const supplied = Buffer.from(hashResetCode(input.code), 'hex');
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return res.status(400).json({ message: 'Code is invalid or expired. Request a new code and try again.' });
  const user = await User.findOne({ email: input.email, isActive: true }).select('+passwordHash');
  if (!user) return res.status(400).json({ message: 'Code is invalid or expired. Request a new code and try again.' });
  const passwordHash = await bcrypt.hash(input.newPassword, 12);
  const consumed = await PasswordReset.findOneAndUpdate({ _id: attempt._id, consumedAt: { $exists: false }, expiresAt: { $gt: new Date() } }, { $set: { consumedAt: new Date() } }, { new: true });
  if (!consumed) return res.status(400).json({ message: 'Code is invalid or expired. Request a new code and try again.' });
  user.passwordHash = passwordHash;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  await PasswordReset.updateMany({ email: input.email, consumedAt: { $exists: false } }, { $set: { consumedAt: new Date() } });
  res.json({ message: 'Password reset successfully. Sign in with your new password.' });
}));

router.post('/change-password', authenticate, asyncRoute(async (req, res) => {
  const input = z.object({ currentPassword: z.string().min(1).max(128), newPassword: z.string().min(8).max(128) }).parse(req.body);
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user || !user.passwordHash || !(await bcrypt.compare(input.currentPassword, user.passwordHash))) return res.status(400).json({ message: 'Current password is incorrect.' });
  user.passwordHash = await bcrypt.hash(input.newPassword, 12);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  createSession(user, res);
  res.json({ message: 'Password updated. Other active sessions have been signed out.' });
}));

router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));
router.post('/logout', (req, res) => { res.clearCookie('lf_session', { ...cookieOptions(), maxAge: undefined }); res.status(204).end(); });

export default router;

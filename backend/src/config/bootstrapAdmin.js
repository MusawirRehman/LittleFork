import bcrypt from 'bcryptjs';
import User from '../models/User.js';

export async function ensureBootstrapAdmin() {
  const rawEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim();
  const rawPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const adminName = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Musawir Rehman';
  if (!rawEmail || !rawPassword) return null;
  if (rawPassword.length < 8) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must contain at least 8 characters.');
  }
  const email = rawEmail.toLowerCase();
  const passwordHash = await bcrypt.hash(rawPassword, 12);
  const legacyPlaceholders = ['admin@littlefolk.pk', 'owner@example.com'].filter(e => e !== email);
  if (legacyPlaceholders.length) {
    await User.deleteMany({ email: { $in: legacyPlaceholders } });
  }
  await User.updateMany(
    { role: 'admin', email: { $ne: email } },
    { $set: { role: 'customer' } },
  );
  await User.updateOne(
    { email },
    {
      $set: { name: adminName, role: 'admin', passwordHash, isActive: true },
      $setOnInsert: { email },
    },
    { upsert: true },
  );
  return email;
}

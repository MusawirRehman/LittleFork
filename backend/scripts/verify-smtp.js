import 'dotenv/config';
import nodemailer from 'nodemailer';

const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
if (!SMTP_HOST || !SMTP_PORT || !MAIL_FROM) {
  console.error('SMTP is not configured. Fill SMTP_HOST, SMTP_PORT, and MAIL_FROM in backend/.env.');
  process.exit(1);
}
if (Boolean(SMTP_USER) !== Boolean(SMTP_PASS)) {
  console.error('Set both SMTP_USER and SMTP_PASS, or leave both blank if your provider does not require authentication.');
  process.exit(1);
}
const transporter = nodemailer.createTransport({
  host: SMTP_HOST, port: Number(SMTP_PORT), secure: SMTP_SECURE === 'true',
  ...(SMTP_USER && SMTP_PASS ? { auth: { user: SMTP_USER, pass: SMTP_PASS } } : {}),
  connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
});
try {
  await transporter.verify();
  console.log(`SMTP connection verified for ${SMTP_HOST}:${SMTP_PORT}. No test email was sent.`);
} catch (error) {
  console.error(`SMTP verification failed (${error.code || error.name || 'connection error'}). Check provider settings and credentials in backend/.env.`);
  process.exitCode = 1;
} finally {
  transporter.close();
}

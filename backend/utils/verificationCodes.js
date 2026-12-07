// Shared by password reset and email verification.
// Codes are stored hashed, expire through a TTL index, and are deleted after
// MAX_ATTEMPTS wrong guesses. The attempt counter is incremented atomically
// before the comparison, so parallel guesses can't get past the limit.
const crypto = require('crypto');
const mongoose = require('mongoose');

const CODE_TTL_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const schema = new mongoose.Schema({
  email: { type: String, required: true },
  purpose: { type: String, enum: ['verify-email', 'reset-password'], required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } }
});
schema.index({ email: 1, purpose: 1 }, { unique: true });

const VerificationCode =
  mongoose.models.VerificationCode || mongoose.model('VerificationCode', schema);

const normalizeEmail = (email) => String(email).toLowerCase().trim();
const hash = (purpose, email, code) =>
  crypto.createHash('sha256').update(`${purpose}:${email}:${code}`).digest('hex');

// Creates (or replaces) the code for this email + purpose. Returns the plain code to email.
async function issueCode(email, purpose) {
  const normalized = normalizeEmail(email);
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await VerificationCode.findOneAndUpdate(
    { email: normalized, purpose },
    { codeHash: hash(purpose, normalized, code), attempts: 0, expiresAt: new Date(Date.now() + CODE_TTL_MS) },
    { upsert: true, setDefaultsOnInsert: true }
  );
  return code;
}

// True only if the code is right, unexpired, and under the attempt limit. Consumes it on success.
async function checkCode(email, purpose, code) {
  const normalized = normalizeEmail(email);
  const doc = await VerificationCode.findOneAndUpdate(
    { email: normalized, purpose },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' }
  );
  if (!doc) return false;

  if (doc.expiresAt < new Date() || doc.attempts > MAX_ATTEMPTS) {
    await VerificationCode.deleteOne({ _id: doc._id });
    return false;
  }

  const ok = crypto.timingSafeEqual(
    Buffer.from(doc.codeHash),
    Buffer.from(hash(purpose, normalized, String(code)))
  );
  if (ok || doc.attempts >= MAX_ATTEMPTS) {
    await VerificationCode.deleteOne({ _id: doc._id });
  }
  return ok;
}

module.exports = { issueCode, checkCode, normalizeEmail };

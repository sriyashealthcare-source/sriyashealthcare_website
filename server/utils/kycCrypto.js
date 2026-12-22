const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

function getKycKey() {
  const secret =
    process.env.KYC_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    'sriyas_healthcare_kyc_secret_2026';
  return crypto.createHash('sha256').update(String(secret)).digest();
}

function normalizeAadhaarDigits(raw) {
  return String(raw || '').replace(/[\s-]+/g, '').trim();
}

function isValidAadhaarDigits(digits) {
  return /^\d{12}$/.test(String(digits || ''));
}

function formatAadhaarDisplay(digits) {
  const clean = normalizeAadhaarDigits(digits);
  if (!isValidAadhaarDigits(clean)) return '';
  return `${clean.slice(0, 4)} ${clean.slice(4, 8)} ${clean.slice(8, 12)}`;
}

function maskAadhaarDigits(digits) {
  const clean = normalizeAadhaarDigits(digits);
  if (clean.length < 4) return '';
  return `XXXX-XXXX-${clean.slice(-4)}`;
}

function encryptAadhaar(rawDigits) {
  const clean = normalizeAadhaarDigits(rawDigits);
  if (!isValidAadhaarDigits(clean)) return '';

  const key = getKycKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptAadhaar(payload) {
  if (!payload || typeof payload !== 'string') return '';
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') return '';

  try {
    const key = getKycKey();
    const iv = Buffer.from(parts[1], 'hex');
    const authTag = Buffer.from(parts[2], 'hex');
    const encrypted = Buffer.from(parts[3], 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
    return isValidAadhaarDigits(decrypted) ? decrypted : '';
  } catch (_) {
    return '';
  }
}

module.exports = {
  normalizeAadhaarDigits,
  isValidAadhaarDigits,
  formatAadhaarDisplay,
  maskAadhaarDigits,
  encryptAadhaar,
  decryptAadhaar
};

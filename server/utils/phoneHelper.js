/**
 * Phone & Search Normalization Utilities
 */

const extractDigits = (value) => String(value || '').replace(/\D/g, '');

/**
 * Normalize phone numbers to their trailing 10 digits (ignoring country code/spaces/dashes)
 */
const normalizeLast10Digits = (phone) => {
  const digits = extractDigits(phone);
  return digits.length > 10 ? digits.slice(-10) : digits;
};

/**
 * Escape special RegExp characters in arbitrary user input
 */
const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Build a flexible RegExp that matches phone numbers regardless of spaces, dashes,
 * parentheses, or leading country codes (e.g., searching "9876543210" matches "+91 98765 43210").
 * Returns null if the query does not contain at least 4 digits.
 */
const buildFlexiblePhoneRegex = (input) => {
  const digits = extractDigits(input);
  if (digits.length < 4) return null;

  const targetDigits = digits.length > 10 ? digits.slice(-10) : digits;
  const pattern = targetDigits.split('').map(escapeRegex).join('[\\s\\-().]*');
  return new RegExp(pattern, 'i');
};

/**
 * Validates a customer's full name (2-60 chars, letters required, no numbers/gibberish).
 */
const isValidPersonName = (name) => {
  const trimmed = String(name || '').trim();
  if (trimmed.length < 2 || trimmed.length > 60) return false;
  if (!/[a-zA-Z]{2}/.test(trimmed)) return false;
  return /^[a-zA-Z][a-zA-Z\s.'-]{1,59}$/.test(trimmed);
};

/**
 * Validates mobile numbers (10-digit Indian mobile starting 6-9, or valid +international 10-13 digits).
 */
const isValidPhoneNumber = (phone) => {
  const raw = String(phone || '').trim();
  if (!raw || /[a-zA-Z]/.test(raw)) return false;
  const digits = extractDigits(raw);
  if (/^0+$/.test(digits)) return false;
  if (digits.length === 10) return /^[6-9]\d{9}$/.test(digits);
  if (digits.length === 11 && digits.startsWith('0')) return /^[6-9]\d{9}$/.test(digits.slice(1));
  if (digits.length === 12 && digits.startsWith('91')) return /^[6-9]\d{9}$/.test(digits.slice(2));
  if (raw.startsWith('+') && digits.length >= 10 && digits.length <= 13) return true;
  return false;
};

module.exports = {
  extractDigits,
  normalizeLast10Digits,
  escapeRegex,
  buildFlexiblePhoneRegex,
  isValidPersonName,
  isValidPhoneNumber
};

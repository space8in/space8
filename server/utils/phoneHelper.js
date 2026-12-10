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

module.exports = {
  extractDigits,
  normalizeLast10Digits,
  escapeRegex,
  buildFlexiblePhoneRegex
};

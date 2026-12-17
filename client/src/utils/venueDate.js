export const VENUE_TIMEZONE = 'Asia/Kolkata';

/**
 * Formats any Date/ISO string as YYYY-MM-DD in the venue timezone (Asia/Kolkata).
 */
export const toVenueYMD = (val = new Date()) => {
  const dt = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: VENUE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(dt);
};

/**
 * Formats any Date/ISO string as HH:mm (24h) in the venue timezone (Asia/Kolkata).
 */
export const toVenueTime24 = (val = new Date()) => {
  const dt = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(dt.getTime())) return '10:00';
  const parts = {};
  for (const part of new Intl.DateTimeFormat('en-US', {
    timeZone: VENUE_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(dt)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  const hh = String(Number(parts.hour || 0) % 24).padStart(2, '0');
  const mm = String(parts.minute || '00').padStart(2, '0');
  return `${hh}:${mm}`;
};

/**
 * Formats a booking Date/ISO timestamp as a readable date in the venue timezone.
 */
export const formatVenueDate = (val, options = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!val) return '';
  const dt = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', { timeZone: VENUE_TIMEZONE, ...options });
};

/**
 * Formats a booking Date/ISO timestamp as 12-hour clock time in the venue timezone.
 */
export const formatVenueTime = (val, options = { hour: '2-digit', minute: '2-digit', hour12: true }) => {
  if (!val) return '';
  const dt = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('en-IN', { timeZone: VENUE_TIMEZONE, ...options });
};

/**
 * Formats both date and time of a booking Date/ISO timestamp in the venue timezone.
 */
export const formatVenueDateTime = (
  val,
  options = { dateStyle: 'medium', timeStyle: 'short' }
) => {
  if (!val) return '';
  const dt = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-IN', { timeZone: VENUE_TIMEZONE, ...options });
};

/**
 * Normalizes a phone string into dialable tel: format.
 */
export const buildTelUrl = (phone) => {
  if (!phone) return '';
  const cleaned = String(phone).replace(/[^+\d]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
};

/**
 * Normalizes a phone number into WhatsApp wa.me digits (defaults 10-digit Indian numbers to +91).
 */
export const getWhatsAppDigits = (phone) => {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 11) {
    digits = `91${digits.slice(1)}`;
  } else if (digits.length === 10) {
    digits = `91${digits}`;
  }
  return digits;
};

/**
 * Validates customer full name (2-60 chars, letters required, no numbers/gibberish).
 */
export const validatePersonName = (name) => {
  const trimmed = String(name || '').trim();
  if (trimmed.length < 2 || trimmed.length > 60) return false;
  if (!/[a-zA-Z]{2}/.test(trimmed)) return false;
  return /^[a-zA-Z][a-zA-Z\s.'-]{1,59}$/.test(trimmed);
};

/**
 * Validates customer mobile phone number (10-digit Indian mobile 6-9 or +international 10-13 digits).
 */
export const validateMobilePhone = (phone) => {
  const raw = String(phone || '').trim();
  if (!raw || /[a-zA-Z]/.test(raw)) return false;
  const digits = raw.replace(/\D/g, '');
  if (/^0+$/.test(digits)) return false;
  if (digits.length === 10) return /^[6-9]\d{9}$/.test(digits);
  if (digits.length === 11 && digits.startsWith('0')) return /^[6-9]\d{9}$/.test(digits.slice(1));
  if (digits.length === 12 && digits.startsWith('91')) return /^[6-9]\d{9}$/.test(digits.slice(2));
  if (raw.startsWith('+') && digits.length >= 10 && digits.length <= 13) return true;
  return false;
};

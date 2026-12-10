const crypto = require('crypto');

/**
 * Generates an elegant, human-readable, unique booking reference
 * Format: BL-YYYYMMDD-XXXX (e.g. BL-20261109-7K9A)
 */
const generateBookingReference = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const datePart = `${year}${month}${day}`;

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Avoid confusing characters (0/O, 1/I)
  let randomPart = '';
  const randomBytes = crypto.randomBytes(4);
  for (let i = 0; i < 4; i++) {
    randomPart += chars[randomBytes[i] % chars.length];
  }

  return `BL-${datePart}-${randomPart}`;
};

/**
 * Generates a readable unique Order ID
 * Format: ORD-YYYYMMDD-XXXXXX (e.g. ORD-20261209-9A4K2M)
 */
const generateOrderId = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const datePart = `${year}${month}${day}`;

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let randomPart = '';
  const randomBytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    randomPart += chars[randomBytes[i] % chars.length];
  }

  return `ORD-${datePart}-${randomPart}`;
};

/**
 * Calculates end date-time given start Date and duration in minutes
 */
const calculateEndTime = (startDate, durationMinutes) => {
  const end = new Date(startDate.getTime());
  end.setMinutes(end.getMinutes() + parseInt(durationMinutes, 10));
  return end;
};

/**
 * Checks if two time intervals overlap: [startA, endA) and [startB, endB)
 */
const isTimeOverlapping = (startA, endA, startB, endB) => {
  return startA < endB && endA > startB;
};

/**
 * Formats time string e.g. "14:00" to "2:00 PM"
 */
const formatTimeString = (time24) => {
  if (!time24) return '';
  const [hoursStr, minutesStr] = time24.split(':');
  let hours = parseInt(hoursStr, 10);
  const minutes = minutesStr || '00';
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // 0 becomes 12
  return `${hours}:${minutes} ${ampm}`;
};

module.exports = {
  generateBookingReference,
  generateOrderId,
  calculateEndTime,
  isTimeOverlapping,
  formatTimeString
};


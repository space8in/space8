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

const DEFAULT_VENUE_TIMEZONE = 'Asia/Kolkata';

const resolveVenueTimeZone = (timeZone) => {
  const candidate = typeof timeZone === 'string' && timeZone.trim() ? timeZone.trim() : DEFAULT_VENUE_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return DEFAULT_VENUE_TIMEZONE;
  }
};

/**
 * Extracts wall-clock date/time components in the venue timezone (default Asia/Kolkata).
 */
const getVenueDateParts = (date = new Date(), timeZone = DEFAULT_VENUE_TIMEZONE) => {
  const tz = resolveVenueTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });

  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }

  const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hours = Number(parts.hour) % 24;
  const minutes = Number(parts.minute);
  const seconds = Number(parts.second);

  return {
    year,
    month,
    day,
    hours,
    minutes,
    seconds,
    dayOfWeek: weekdayMap[parts.weekday] ?? new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
    dateString: `${parts.year}-${parts.month}-${parts.day}`,
    time24: `${String(hours).padStart(2, '0')}:${parts.minute}`
  };
};

/**
 * Builds an exact UTC Date corresponding to a wall-clock date/time in the venue timezone.
 */
const createVenueDate = (
  year,
  month,
  day,
  hours = 0,
  minutes = 0,
  seconds = 0,
  ms = 0,
  timeZone = DEFAULT_VENUE_TIMEZONE
) => {
  const tz = resolveVenueTimeZone(timeZone);
  const targetUtcMs = Date.UTC(year, month - 1, day, hours, minutes, seconds, ms);
  let candidate = new Date(targetUtcMs);
  for (let i = 0; i < 2; i++) {
    const p = getVenueDateParts(candidate, tz);
    const renderedUtcMs = Date.UTC(p.year, p.month - 1, p.day, p.hours, p.minutes, p.seconds, ms);
    const diff = targetUtcMs - renderedUtcMs;
    if (diff === 0) break;
    candidate = new Date(candidate.getTime() + diff);
  }
  return candidate;
};

module.exports = {
  DEFAULT_VENUE_TIMEZONE,
  getVenueDateParts,
  createVenueDate,
  generateBookingReference,
  generateOrderId,
  calculateEndTime,
  isTimeOverlapping,
  formatTimeString
};


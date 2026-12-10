const STORAGE_KEY = 'space8_guest_booking_refs';

export const getGuestBookingRefs = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x) => typeof x === 'string' && x.trim().length > 0)
      : [];
  } catch {
    return [];
  }
};

export const saveGuestBookingRef = (ref) => {
  if (!ref || typeof ref !== 'string') return;
  const clean = ref.trim().toUpperCase();
  if (!clean) return;
  try {
    const existing = getGuestBookingRefs().filter((item) => item !== clean);
    const next = [clean, ...existing].slice(0, 30);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
};

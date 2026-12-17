import api from './api';

export const getAvailability = async (
  gameId,
  date,
  durationMinutes = 60,
  resourceId = null,
  excludeBookingId = null
) => {
  const params = { gameId, date, durationMinutes };
  if (resourceId && resourceId !== 'auto') {
    params.resourceId = resourceId;
  }
  if (excludeBookingId) {
    params.excludeBookingId = excludeBookingId;
  }
  const res = await api.get('/availability', { params });
  return res.data;
};

export const calculatePrice = async (payload) => {
  const res = await api.post('/availability/calculate-price', payload);
  return res.data;
};

export const createBooking = async (bookingData) => {
  const res = await api.post('/bookings', bookingData);
  return res.data;
};

export const getMyBookings = async () => {
  const res = await api.get('/bookings/my');
  return res.data;
};

export const getBookingByIdentifier = async (identifier) => {
  const res = await api.get(`/bookings/${identifier}`);
  return res.data;
};

export const lookupBookingsByPhone = async (customerPhone, customerName) => {
  const res = await api.post('/bookings/lookup', { customerPhone, customerName });
  return res.data;
};

export const cancelBooking = async (bookingId, cancellationReason, extraPayload = {}) => {
  const payload =
    typeof extraPayload === 'string'
      ? { cancellationReason, email: extraPayload }
      : { cancellationReason, ...extraPayload };
  const res = await api.patch(`/bookings/${bookingId}/cancel`, payload);
  return res.data;
};

export const rescheduleBooking = async (bookingId, payload) => {
  const res = await api.patch(`/bookings/${bookingId}/reschedule`, payload);
  return res.data;
};

export const validateCoupon = async (code, gameId, amount) => {
  const res = await api.post('/offers/validate', { code, gameId, amount });
  return res.data;
};

export const getLatestBooking = async () => {
  const res = await api.get('/bookings/latest');
  return res.data;
};

export const getActiveSessions = async () => {
  const res = await api.get('/bookings/active-sessions');
  return res.data;
};

export const getRecentBookingAlerts = async () => {
  const res = await api.get('/bookings/admin/alerts');
  return res.data;
};

export const startSessionTimer = async (bookingId) => {
  const res = await api.patch(`/bookings/${bookingId}/session/start`);
  return res.data;
};

export const extendSessionTimer = async (bookingId, minutes = 15) => {
  const res = await api.patch(`/bookings/${bookingId}/session/extend`, { minutes });
  return res.data;
};

export const completeSessionTimer = async (bookingId) => {
  const res = await api.patch(`/bookings/${bookingId}/session/complete`);
  return res.data;
};

export const acknowledgeTimeEnded = async (bookingId, payload = {}) => {
  const res = await api.patch(`/bookings/${bookingId}/session/acknowledge`, payload);
  return res.data;
};



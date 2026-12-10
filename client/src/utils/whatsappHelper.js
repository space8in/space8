export const buildWhatsAppUrl = (
  phone = '+91 98765 43210',
  message = 'Hello Space8! I would like assistance with a table booking.'
) => {
  const digits = String(phone || '+91 98765 43210').replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits || '919876543210';
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
};

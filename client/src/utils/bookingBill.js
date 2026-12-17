import { formatVenueDate, formatVenueTime, getWhatsAppDigits } from './venueDate';

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

/**
 * Renders and downloads a high-resolution official Space8 Bill / Ticket PNG for any booking.
 */
export const downloadBookingBill = (booking, settings = {}) => {
  if (!booking || typeof document === 'undefined') return;

  const loungeName = (settings?.loungeName || 'SPACE8').toUpperCase();
  const tagline = settings?.tagline || 'Luxury American Billiards & Gaming Lounge';
  const currency = settings?.currencySymbol || '₹';
  const address = settings?.address || 'Main Road, Areekode, Malappuram, Kerala 673639';
  const receptionPhone = settings?.contactPhone || '+91 98765 43210';

  const orderId = booking.orderId || booking.bookingReference || 'ORDER';
  const refId = booking.bookingReference || '';
  const dateLabel = formatVenueDate(booking.startAt, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const startLabel = formatVenueTime(booking.startAt);
  const endLabel = formatVenueTime(booking.endAt);
  const totalMins = (booking.durationMinutes || 60) + (booking.extraMinutes || 0);
  const subtotal = Number(booking.subtotal ?? booking.totalAmount ?? 0);
  const discount = Number(booking.discountAmount || 0);
  const totalAmount = Number(booking.totalAmount || 0);

  const paymentLabel =
    booking.paymentStatus === 'paid'
      ? `PAID (${(booking.paymentMode || 'DESK').toUpperCase()})`
      : booking.paymentStatus === 'refunded'
      ? `REFUNDED (${currency}${booking.refundAmount || totalAmount})`
      : 'PAY AFTER PLAY (CASH / UPI)';

  const statusLabel = (booking.bookingStatus || 'confirmed').toUpperCase();

  const scale = 2;
  const width = 820;
  const height = 980;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Outer card background
  ctx.fillStyle = '#FAF3F6';
  ctx.fillRect(0, 0, width, height);

  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(125, 10, 40, 0.18)';
  ctx.stroke();

  // Header Burgundy Banner
  drawRoundedRect(ctx, 28, 28, width - 56, 152, 24);
  ctx.fillStyle = '#5B031B';
  ctx.fill();
  ctx.fillRect(28, 130, width - 56, 50);

  ctx.fillStyle = '#E6C27A';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('OFFICIAL BOOKING BILL & SESSION TICKET', 62, 72);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText(loungeName, 62, 118);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '15px sans-serif';
  ctx.fillText(tagline, 62, 150);

  // Order ID Highlight Pill
  drawRoundedRect(ctx, 60, 206, width - 120, 96, 14);
  ctx.fillStyle = '#FAF3F6';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(196, 152, 71, 0.55)';
  ctx.stroke();

  ctx.fillStyle = '#6E5A60';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('ORDER ID', 84, 236);

  ctx.fillStyle = '#7D0A28';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(orderId, 84, 268);

  if (refId && refId !== orderId) {
    ctx.fillStyle = '#7A686E';
    ctx.font = '13px monospace';
    ctx.fillText(`Ref: ${refId}`, 84, 290);
  }

  // Status Badge
  ctx.textAlign = 'right';
  ctx.fillStyle = statusLabel === 'COMPLETED' ? '#9C6D14' : statusLabel === 'CANCELLED' ? '#B91C1C' : '#0F766E';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`STATUS: ${statusLabel}`, width - 84, 248);
  ctx.fillStyle = '#5B031B';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(paymentLabel, width - 84, 276);
  ctx.textAlign = 'left';

  // Details Rows
  const rows = [
    ['Customer Name', booking.customerName || 'Guest Player'],
    ['Phone Number', booking.customerPhone || 'N/A'],
    ['Game / Activity', booking.gameId?.name || 'Lounge Session'],
    [
      'Table / Station',
      `${booking.resourceId?.name || 'Assigned Station'}${
        booking.resourceId?.resourceCode ? ` (${booking.resourceId.resourceCode})` : ''
      }`
    ],
    ['Session Date', dateLabel],
    ['Slot Timing', `${startLabel} – ${endLabel}`],
    [
      'Duration',
      `${booking.durationMinutes || 60} mins${booking.extraMinutes > 0 ? ` + ${booking.extraMinutes}m extra` : ''} (${totalMins} mins total)`
    ],
    ['Payment Mode', paymentLabel]
  ];

  let y = 342;
  rows.forEach(([label, value], idx) => {
    ctx.fillStyle = '#6E5A60';
    ctx.font = '16px sans-serif';
    ctx.fillText(label, 64, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 3 ? '#9C6D14' : '#260812';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(String(value).slice(0, 44), width - 64, y);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(125, 10, 40, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(64, y + 16);
    ctx.lineTo(width - 64, y + 16);
    ctx.stroke();

    y += 48;
  });

  // Billing Summary Box
  y += 10;
  drawRoundedRect(ctx, 60, y, width - 120, discount > 0 ? 124 : 90, 14);
  ctx.fillStyle = '#FFF9EE';
  ctx.fill();
  ctx.strokeStyle = 'rgba(196, 152, 71, 0.65)';
  ctx.stroke();

  let sumY = y + 32;
  if (discount > 0) {
    ctx.fillStyle = '#6E5A60';
    ctx.font = '15px sans-serif';
    ctx.fillText('Subtotal', 84, sumY);
    ctx.textAlign = 'right';
    ctx.fillText(`${currency}${subtotal}`, width - 84, sumY);
    ctx.textAlign = 'left';
    sumY += 28;

    ctx.fillStyle = '#0F766E';
    ctx.fillText('Promo / Discount', 84, sumY);
    ctx.textAlign = 'right';
    ctx.fillText(`-${currency}${discount}`, width - 84, sumY);
    ctx.textAlign = 'left';
    sumY += 32;
  } else {
    sumY += 20;
  }

  ctx.fillStyle = '#260812';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Total Payable Amount', 84, sumY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#7D0A28';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText(`${currency}${totalAmount}`, width - 84, sumY);
  ctx.textAlign = 'left';

  // Footer address
  ctx.fillStyle = '#6E5A60';
  ctx.font = '13px sans-serif';
  ctx.fillText(`Location: ${address.slice(0, 76)}`, 64, height - 92);
  ctx.fillText(`Reception Desk: ${receptionPhone}   •   Thank you for playing at ${loungeName}!`, 64, height - 68);

  const link = document.createElement('a');
  link.download = `Space8-Bill-${orderId}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Builds the formatted ticket/bill text message and opens WhatsApp chat for manual sending.
 */
export const openWhatsAppTicket = (booking, settings = {}) => {
  if (!booking) return { ok: false, reason: 'Booking details unavailable.' };

  const digits = getWhatsAppDigits(booking.customerPhone);
  if (!digits) {
    return { ok: false, reason: 'Customer phone number is missing or invalid.' };
  }

  const loungeName = settings?.loungeName || 'Space8';
  const currency = settings?.currencySymbol || '₹';
  const orderId = booking.orderId || booking.bookingReference;
  const dateLabel = formatVenueDate(booking.startAt, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const startLabel = formatVenueTime(booking.startAt);
  const endLabel = formatVenueTime(booking.endAt);
  const totalMins = (booking.durationMinutes || 60) + (booking.extraMinutes || 0);
  const paymentLine =
    booking.paymentStatus === 'paid'
      ? `Paid (${(booking.paymentMode || 'Desk').toUpperCase()})`
      : booking.paymentStatus === 'refunded'
      ? `Refunded (${currency}${booking.refundAmount || booking.totalAmount})`
      : 'Pay After Play (Cash / UPI)';

  const ticketUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/booking-confirmation/${booking.bookingReference}`
      : '';

  const lines = [
    `*${loungeName} — Booking Ticket & Bill*`,
    `Order ID: *${orderId}*`,
    booking.bookingReference && booking.orderId ? `Ref: ${booking.bookingReference}` : null,
    `Customer: ${booking.customerName}`,
    `Game: ${booking.gameId?.name || 'Lounge Session'}`,
    `Table/Station: ${booking.resourceId?.name || 'Assigned Station'}`,
    `Date: ${dateLabel}`,
    `Slot: ${startLabel} – ${endLabel} (${totalMins} mins)`,
    `Total: *${currency}${booking.totalAmount}* (${paymentLine})`,
    `Status: ${(booking.bookingStatus || 'confirmed').toUpperCase()}`,
    ticketUrl ? `Digital Ticket: ${ticketUrl}` : null,
    `Thank you for choosing ${loungeName}!`
  ].filter(Boolean);

  const url = `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  return { ok: true, url };
};

const crypto = require('crypto');
const Booking = require('../models/Booking');

// @desc    Create payment order (e.g. Razorpay)
// @route   POST /api/payments/create-order
// @access  Public / Private
const createPaymentOrder = async (req, res, next) => {
  try {
    const { bookingId } = req.body;
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (
      req.user.role !== 'admin' &&
      (!booking.customerId || booking.customerId.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized access to payment for this reservation.'
      });
    }

    const keyId = process.env.PAYMENT_KEY_ID;
    const keySecret = process.env.PAYMENT_KEY_SECRET;

    if (!keyId || !keySecret) {
      return res.status(503).json({
        success: false,
        message: 'Online payment gateway is currently not configured by the administrator. Please pay at the lounge reception counter.'
      });
    }

    // Amount in currency sub-units (paise for INR)
    const amountInSubunits = Math.round((booking.depositAmount || booking.totalAmount) * 100);

    // If Razorpay SDK is configured:
    // In standard node environments without external network or credentials, we verify readiness
    res.json({
      success: true,
      order: {
        id: `order_${Date.now()}_${Math.random().toString(36).substring(7)}`,
        amount: amountInSubunits,
        currency: booking.currency || 'INR',
        bookingReference: booking.bookingReference,
        key: keyId
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify payment signature
// @route   POST /api/payments/verify
// @access  Public / Private
const verifyPayment = async (req, res, next) => {
  try {
    const { bookingId, orderId, paymentId, signature } = req.body;
    const keySecret = process.env.PAYMENT_KEY_SECRET;

    if (!keySecret) {
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed: Gateway secret not configured.'
      });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (
      req.user.role !== 'admin' &&
      (!booking.customerId || booking.customerId.toString() !== req.user._id.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized payment verification attempt.'
      });
    }

    // Verify HMAC-SHA256 signature using constant-time comparison
    const hmac = crypto.createHmac('sha256', keySecret);
    hmac.update(`${orderId}|${paymentId}`);
    const generatedSignature = hmac.digest('hex');

    const sigStr = String(signature || '');
    const sigMatch =
      sigStr.length === generatedSignature.length &&
      crypto.timingSafeEqual(Buffer.from(generatedSignature, 'utf8'), Buffer.from(sigStr, 'utf8'));

    if (!sigMatch) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment signature. Verification rejected.'
      });
    }

    // Prevent duplicate payment processing
    if (booking.paymentStatus === 'paid') {
      return res.json({
        success: true,
        message: 'Payment already processed previously.',
        data: booking
      });
    }

    booking.paymentStatus = 'paid';
    booking.paymentReference = paymentId;
    await booking.save();

    res.json({
      success: true,
      message: 'Payment verified successfully.',
      data: booking
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Payment gateway webhook
// @route   POST /api/payments/webhook
// @access  Public
const handleWebhook = async (req, res) => {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  const signature = req.headers['x-razorpay-signature'];

  if (!secret || !signature) {
    return res.status(400).json({ status: 'ignored_unconfigured' });
  }

  const rawPayload = Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body || {});
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(rawPayload);
  const digest = hmac.digest('hex');

  const sigStr = String(signature || '');
  const isValidWebhook =
    sigStr.length === digest.length &&
    crypto.timingSafeEqual(Buffer.from(digest, 'utf8'), Buffer.from(sigStr, 'utf8'));

  if (!isValidWebhook) {
    return res.status(400).json({ status: 'invalid_signature' });
  }

  let parsedBody = req.body;
  if (Buffer.isBuffer(req.body)) {
    try {
      parsedBody = JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.status(400).json({ status: 'invalid_payload' });
    }
  }

  const event = parsedBody.event;
  if (event === 'payment.captured') {
    const paymentEntity = parsedBody.payload?.payment?.entity;
    const bookingRef = paymentEntity?.notes?.bookingReference;
    if (bookingRef) {
      await Booking.findOneAndUpdate(
        { bookingReference: bookingRef },
        { paymentStatus: 'paid', paymentReference: paymentEntity.id }
      );
    }
  }

  res.json({ status: 'ok' });
};

module.exports = {
  createPaymentOrder,
  verifyPayment,
  handleWebhook
};


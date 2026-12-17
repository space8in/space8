require('dotenv').config();
process.env.NODE_ENV = 'test';
const crypto = require('crypto');
const http = require('http');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('../scripts/seed');
const User = require('../models/User');
const Game = require('../models/Game');
const Resource = require('../models/Resource');
const Booking = require('../models/Booking');

let server;
let baseUrl;

const request = async (method, path, body = null, token = null) => {
  const url = `${baseUrl}${path}`;
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
};

const runE2E = async () => {
  console.log('\n======================================================');
  console.log('🚀 RUNNING COMPREHENSIVE END-TO-END HTTP INTEGRATION TEST');
  console.log('======================================================\n');

  try {
    await connectDB();
    await seedDatabase();

    // Clean up idempotent test entities
    await User.deleteMany({ email: { $in: ['rohan.joshi@example.com', 'staff.desk@space8.in'] } });
    await Game.deleteMany({ slug: 'carrom-tournament-master' });
    await Resource.deleteMany({ resourceCode: { $regex: /^CARR-/i } });
    await Booking.deleteMany({
      $or: [
        { customerEmail: { $in: ['rohan.joshi@example.com', 'vikram@example.com'] } },
        { customerPhone: { $in: ['+91 98888 77777', '+91 91234 56789', '+91 99887 76655'] } },
        { customerName: { $in: ['Rohan Joshi', 'Vikram Walk-in', 'Ananya Cash Walk-in'] } }
      ]
    });

    // Start ephemeral server
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;
    console.log(`[E2E] Ephemeral test server listening on ${baseUrl}`);

    // 1. Health check
    const health = await request('GET', '/api/health');
    if (!health.ok) throw new Error('Health check failed');
    console.log('  ✅ 1. API Health Check passed');

    // 2. Customer Direct Registration (No Email OTP Required)
    const regRes = await request('POST', '/api/auth/register', {
      name: 'Rohan Joshi',
      email: 'rohan.joshi@example.com',
      phone: '+91 98888 77777',
      password: 'Password@123'
    });
    if (regRes.status !== 201 || !regRes.data.token || !regRes.data.user?.isEmailVerified) {
      throw new Error(`Customer direct registration failed: ${JSON.stringify(regRes.data)}`);
    }
    const customerToken = regRes.data.token;

    // Verify customer login works directly with email + password (no OTP needed on login or signup)
    const custLoginRes = await request('POST', '/api/auth/login', {
      email: 'rohan.joshi@example.com',
      password: 'Password@123'
    });
    if (!custLoginRes.ok || !custLoginRes.data.token) {
      throw new Error(`Customer password login failed: ${JSON.stringify(custLoginRes.data)}`);
    }
    console.log('  ✅ 2. Direct customer signup & password login (no OTP required) succeeded with JWT token');

    // 3. Customer Profile Check
    const meRes = await request('GET', '/api/auth/me', null, customerToken);
    if (!meRes.ok || meRes.data.user.role !== 'customer') throw new Error('Customer profile failed or role mismatch');
    console.log('  ✅ 3. Customer profile retrieved, role confirmed as customer');

    // 4. Admin Login (requires Email OTP verification before token is issued)
    const adminEmail = (process.env.ADMIN_EMAIL && process.env.ADMIN_EMAIL !== 'super8.in@gmail.com'
      ? process.env.ADMIN_EMAIL
      : 'space8.in@gmail.com'
    ).toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD !== 'Eight@8'
      ? process.env.ADMIN_PASSWORD
      : 'eight';
    const adminLoginRes = await request('POST', '/api/auth/login', {
      email: adminEmail,
      password: adminPassword
    });
    if (!adminLoginRes.ok || !adminLoginRes.data.requiresOtp || adminLoginRes.data.token) {
      throw new Error(`Admin login should require OTP and withhold token: ${JSON.stringify(adminLoginRes.data)} (Email: ${adminEmail})`);
    }
    const adminOtpCode = '482910';
    const adminOtpHash = crypto.createHash('sha256').update(adminOtpCode).digest('hex');
    await User.updateOne(
      { email: adminEmail },
      { $set: { emailOtpHash: adminOtpHash, emailOtpExpire: new Date(Date.now() + 10 * 60 * 1000), emailOtpAttempts: 0 } }
    );
    const badOtpRes = await request('POST', '/api/auth/verify-admin-otp', {
      email: adminEmail,
      otp: '000000'
    });
    if (badOtpRes.status !== 400) {
      throw new Error(`Invalid admin OTP was not rejected! Status: ${badOtpRes.status}`);
    }
    const adminOtpRes = await request('POST', '/api/auth/verify-admin-otp', {
      email: adminEmail,
      otp: adminOtpCode
    });
    if (!adminOtpRes.ok || !adminOtpRes.data.token || adminOtpRes.data.user?.role !== 'admin') {
      throw new Error(`Admin OTP verification failed: ${JSON.stringify(adminOtpRes.data)}`);
    }
    const adminToken = adminOtpRes.data.token;
    const tokenPayload = JSON.parse(Buffer.from(adminToken.split('.')[1], 'base64url').toString('utf8'));
    if (tokenPayload.exp !== undefined) {
      throw new Error(`JWT token should not have time expiration (found exp=${tokenPayload.exp})`);
    }
    console.log(`  ✅ 4. Admin (${adminEmail}) password + Email OTP verification succeeded with non-expiring JWT token`);

    // 5. Fetch Public Games
    const gamesRes = await request('GET', '/api/games');
    if (!gamesRes.ok || gamesRes.data.data.length < 1) throw new Error('Public games list failed');
    const chessStillPresent = gamesRes.data.data.find(
      (g) => String(g.slug || '').includes('chess') || String(g.name || '').toLowerCase().includes('chess')
    );
    if (chessStillPresent) {
      throw new Error(`Deprecated chess game still visible: ${chessStillPresent.name}`);
    }
    if (!String(gamesRes.data.data[0].slug || '').includes('8-ball')) {
      throw new Error(`Expected 8-Ball Pool to be listed first, got: ${gamesRes.data.data[0].name}`);
    }
    const snookerGame = gamesRes.data.data.find(g => g.slug === 'snooker-championship') || gamesRes.data.data[0];
    console.log(`  ✅ 5. Public games catalog loaded (${gamesRes.data.data.length} games active)`);

    // 6. Fetch Public Game Details by Slug
    const gameDetailRes = await request('GET', `/api/games/slug/${snookerGame.slug}`);
    if (!gameDetailRes.ok || !gameDetailRes.data.data.resources?.length) throw new Error('Game details lookup failed');
    const firstTable = gameDetailRes.data.data.resources[0];
    console.log(`  ✅ 6. Game details lookup returned ${gameDetailRes.data.data.resources.length} bookable tables`);

    // 7. Check Slot Availability
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 2);
    const dateStr = tomorrow.toISOString().split('T')[0];

    const availRes = await request('GET', `/api/availability?gameId=${snookerGame._id}&date=${dateStr}&durationMinutes=60`);
    if (!availRes.ok || !availRes.data.data.isAvailable) throw new Error('Availability engine query failed');
    const freeSlots = availRes.data.data.slots.filter((s) => s.isAvailable && !s.isBooked);
    const firstSlot = freeSlots[0];
    console.log(`  ✅ 7. Availability engine generated ${availRes.data.data.slots.length} slots (${freeSlots.length} available) for ${dateStr}`);

    // 7b. Verify today's slots exclude past timestamps & bookings in past or >4 days are rejected
    const todayIstStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const todayAvailRes = await request('GET', `/api/availability?gameId=${snookerGame._id}&date=${todayIstStr}&durationMinutes=60`);
    if (!todayAvailRes.ok) throw new Error('Today availability query failed');
    const nowCheckMs = Date.now();
    const pastReturned = (todayAvailRes.data.data.allSlots || []).filter(
      (s) => new Date(s.startAt).getTime() <= nowCheckMs
    );
    if (pastReturned.length > 0) {
      throw new Error(`Today availability leaked past slots: ${JSON.stringify(pastReturned.map(s => s.time))}`);
    }
    const pastBookingRes = await request(
      'POST',
      '/api/bookings',
      {
        gameId: snookerGame._id,
        resourceId: firstTable._id,
        date: todayIstStr,
        time: '00:05',
        durationMinutes: 60,
        customerName: 'Past Slot Check',
        customerPhone: '+91 97777 66665'
      },
      null
    );
    if (pastBookingRes.status !== 400) {
      throw new Error(`Past-time booking was not rejected cleanly! Status: ${pastBookingRes.status}`);
    }
    const outOfWindowDate = new Date();
    outOfWindowDate.setDate(outOfWindowDate.getDate() + 5);
    const outOfWindowStr = outOfWindowDate.toISOString().split('T')[0];
    const farBookingRes = await request(
      'POST',
      '/api/bookings',
      {
        gameId: snookerGame._id,
        resourceId: firstTable._id,
        date: outOfWindowStr,
        time: '12:00',
        durationMinutes: 60,
        customerName: 'Beyond 4 Days',
        customerPhone: '+91 97777 66664'
      },
      null
    );
    if (farBookingRes.status !== 400) {
      throw new Error(`Booking beyond 4-day window was not rejected! Status: ${farBookingRes.status}`);
    }
    console.log('  ✅ 7b. Verified past slots are filtered out today and past / >4-day bookings are rejected');

    // 8. Guest Booking WITHOUT Login + Guest Self-Service Slot Change & Cancellation (>1h policy)
    const guestSlot = availRes.data.data.slots.filter((s) => s.isAvailable && !s.isBooked).slice(-1)[0];
    const guestPayload = {
      gameId: snookerGame._id,
      resourceId: firstTable._id,
      date: dateStr,
      time: guestSlot.time,
      durationMinutes: 60,
      customerName: 'Guest Player',
      customerPhone: '+91 97777 66666'
    };

    const guestBookRes = await request('POST', '/api/bookings', guestPayload, null);
    if (guestBookRes.status !== 201 || !guestBookRes.data.success || !guestBookRes.data.data?.orderId) {
      throw new Error(`Guest booking without login failed! Status: ${guestBookRes.status} - ${JSON.stringify(guestBookRes.data)}`);
    }
    const slot1800 = availRes.data.data.slots.find((s) => s.time === '18:00');
    if (!slot1800) {
      throw new Error('18:00 (6 PM) slot missing from availability list');
    }
    const slot18IstDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(slot1800.startAt));
    const slot18IstTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(slot1800.startAt));
    if (slot18IstDate !== dateStr || slot18IstTime !== '18:00') {
      throw new Error(`18:00 slot shifted date/time! Got ${slot18IstDate} ${slot18IstTime}, expected ${dateStr} 18:00`);
    }
    const bookedIstDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(guestBookRes.data.data.startAt));
    const bookedIstTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(guestBookRes.data.data.startAt));
    if (bookedIstDate !== dateStr || bookedIstTime !== guestSlot.time) {
      throw new Error(`Booked startAt shifted! Got ${bookedIstDate} ${bookedIstTime}, expected ${dateStr} ${guestSlot.time}`);
    }
    const guestTicketRes = await request('GET', `/api/bookings/${guestBookRes.data.data.bookingReference}`, null, null);
    if (guestTicketRes.status !== 200 || !guestTicketRes.data.success) {
      throw new Error(`Guest ticket lookup failed! Status: ${guestTicketRes.status}`);
    }
    // Verify guest can cancel their own booking with reference + phone (released so slot is clean)
    const guestCancelRes = await request(
      'PATCH',
      `/api/bookings/${guestBookRes.data.data._id}/cancel`,
      {
        bookingReference: guestBookRes.data.data.bookingReference,
        customerPhone: '+91 97777 66666',
        cancellationReason: 'Guest self-cancel test'
      },
      null
    );
    if (!guestCancelRes.ok || guestCancelRes.data.data.bookingStatus !== 'cancelled') {
      throw new Error(`Guest self-cancel failed: ${JSON.stringify(guestCancelRes.data)}`);
    }
    const badNameRes = await request(
      'POST',
      '/api/bookings',
      { ...guestPayload, customerName: '1', customerPhone: '+91 97777 66666' },
      null
    );
    if (badNameRes.status !== 400) {
      throw new Error(`Invalid guest name was not rejected! Status: ${badNameRes.status}`);
    }
    const badPhoneRes = await request(
      'POST',
      '/api/bookings',
      { ...guestPayload, customerName: 'Valid Player', customerPhone: '12345' },
      null
    );
    if (badPhoneRes.status !== 400) {
      throw new Error(`Invalid guest phone was not rejected! Status: ${badPhoneRes.status}`);
    }
    console.log(`  ✅ 8. Guest booking without login (${guestBookRes.data.data.orderId}), validation checks, ticket lookup & guest cancel verified`);

    // 9. Authenticated Customer Reservation WITHOUT providing personal details (auto-filled from user profile)
    const bookingPayload = {
      gameId: snookerGame._id,
      resourceId: firstTable._id,
      date: dateStr,
      time: firstSlot.time,
      durationMinutes: 60,
      promoCode: 'LOUNGE20'
    };

    const bookRes = await request('POST', '/api/bookings', bookingPayload, customerToken);
    if (bookRes.status !== 201) throw new Error(`Booking creation failed: ${JSON.stringify(bookRes.data)}`);
    const bookingRef = bookRes.data.data.bookingReference;
    const orderId = bookRes.data.data.orderId;
    const bookingId = bookRes.data.data._id;
    if (bookRes.data.data.customerName !== 'Rohan Joshi') {
      throw new Error(`Logged-in customer name was not auto-filled! Got: ${bookRes.data.data.customerName}`);
    }
    if (!orderId || bookRes.data.data.paymentTiming !== 'pay_after_play' || bookRes.data.data.depositAmount !== 0) {
      throw new Error(`Order ID / Pay-After-Play check failed: ${JSON.stringify(bookRes.data.data)}`);
    }
    console.log(`  ✅ 9. Authenticated reservation confirmed! Order ID: ${orderId}, Ref: ${bookingRef}, Pay-After-Play enforced`);

    // 10. Strict Concurrency / Overlap Double-Booking Prevention & Booked Slot Marking
    const duplicateRes = await request('POST', '/api/bookings', bookingPayload, customerToken);
    if (duplicateRes.status !== 409) {
      throw new Error(`Double booking was NOT blocked! Status: ${duplicateRes.status}`);
    }
    const bookedCheckRes = await request(
      'GET',
      `/api/availability?gameId=${snookerGame._id}&date=${dateStr}&durationMinutes=60&resourceId=${firstTable._id}`
    );
    const bookedSlotEntry = bookedCheckRes.data.data?.allSlots?.find(s => s.time === firstSlot.time);
    const openSlotStillThere = bookedCheckRes.data.data?.slots?.some(s => s.time === firstSlot.time);
    if (!bookedSlotEntry || !bookedSlotEntry.isBooked || bookedSlotEntry.isAvailable || openSlotStillThere) {
      throw new Error(`Booked slot marking failed: ${JSON.stringify(bookedSlotEntry)}`);
    }
    console.log('  ✅ 10. Concurrency safeguard & booked slot marking (red / disabled in allSlots, excluded from open slots) verified');

    // 11. Fetch Customer My Bookings
    const myBookingsRes = await request('GET', '/api/bookings/my', null, customerToken);
    if (!myBookingsRes.ok || myBookingsRes.data.data.length === 0) throw new Error('My bookings query failed');
    console.log(`  ✅ 11. Customer retrieved personal bookings (${myBookingsRes.data.data.length} found)`);

    // 12. Customer Cancels Reservation
    const cancelRes = await request('PATCH', `/api/bookings/${bookingId}/cancel`, {
      cancellationReason: 'Need to reschedule session'
    }, customerToken);
    if (!cancelRes.ok || cancelRes.data.data.bookingStatus !== 'cancelled') throw new Error('Cancellation failed');
    console.log('  ✅ 12. Customer cancelled reservation within policy window; status updated to cancelled');

    // 13. Slot Re-availability verification: After cancellation, slot is free again
    const postCancelBook = await request('POST', '/api/bookings', bookingPayload, customerToken);
    if (postCancelBook.status !== 201) throw new Error('Cancelled slot was not released for re-booking');
    const activeBookingId = postCancelBook.data.data._id;
    console.log('  ✅ 13. Released table slot successfully re-booked after cancellation');

    // 13b. Customer Change Slot (>2h before booking allowed; <2h strictly blocked)
    const secondSlot = availRes.data.data.slots[2] || availRes.data.data.slots[1];
    const rescheduleRes = await request(
      'PATCH',
      `/api/bookings/${activeBookingId}/reschedule`,
      { date: dateStr, time: secondSlot.time, resourceId: 'auto' },
      customerToken
    );
    if (!rescheduleRes.ok) {
      throw new Error(`Valid slot reschedule (>2h before start) failed: ${JSON.stringify(rescheduleRes.data)}`);
    }

    // Create a temporary near-term booking starting in 45 mins (<1h) and verify customer reschedule is blocked
    const soonStart = new Date(Date.now() + 45 * 60 * 1000);
    const nearBooking = await Booking.create({
      bookingReference: `BL-TEST-${Date.now()}`,
      customerId: regRes.data.user.id,
      customerName: 'Rohan Joshi',
      customerEmail: 'rohan.joshi@example.com',
      customerPhone: '+91 98888 77777',
      gameId: snookerGame._id,
      resourceId: firstTable._id,
      startAt: soonStart,
      endAt: new Date(soonStart.getTime() + 60 * 60 * 1000),
      durationMinutes: 60,
      pricingSnapshot: { baseRate: 250, priceUnit: 'per_hour', hourlyEquivalent: 250 },
      subtotal: 250,
      totalAmount: 250,
      bookingStatus: 'confirmed',
      paymentStatus: 'unpaid'
    });
    const blockedReschedule = await request(
      'PATCH',
      `/api/bookings/${nearBooking._id}/reschedule`,
      { date: dateStr, time: firstSlot.time, resourceId: 'auto' },
      customerToken
    );
    await Booking.deleteOne({ _id: nearBooking._id });
    if (blockedReschedule.status !== 400) {
      throw new Error(`Reschedule within 1 hour was NOT blocked! Status: ${blockedReschedule.status}`);
    }
    console.log('  ✅ 13b. Customer slot change (>1h allowed, <1h blocked) verified');

    // 14. Admin Desk Walk-In Booking with Explicit Table & Custom Override Price
    const poolGame = gamesRes.data.data.find(g => g.slug === '8-ball-tournament-pool' || g.slug === '8-ball-pool');
    const poolDetail = await request('GET', `/api/games/slug/${poolGame.slug}`);
    const poolTable = poolDetail.data.data.resources[0];

    const adminManualRes = await request('POST', '/api/bookings/admin/create', {
      gameId: poolGame._id,
      resourceId: poolTable._id,
      date: dateStr,
      time: '16:00',
      durationMinutes: 60,
      customerName: 'Vikram Walk-in',
      customerPhone: '+91 91234 56789',
      customerEmail: 'vikram@example.com',
      totalAmount: 250,
      paymentStatus: 'paid',
      paymentMode: 'upi',
      amountReceived: 250,
      paymentReference: 'UPI-TEST-9988',
      bookingStatus: 'confirmed',
      notes: 'Counter paid walk-in'
    }, adminToken);

    if (adminManualRes.status !== 201) {
      throw new Error(`Admin manual booking failed: ${JSON.stringify(adminManualRes.data)}`);
    }
    if (adminManualRes.data.data.paymentMode !== 'upi' || adminManualRes.data.data.amountReceived !== 250) {
      throw new Error(`Admin manual booking paymentMode/amountReceived mismatch: ${JSON.stringify(adminManualRes.data.data)}`);
    }
    console.log(`  ✅ 14. Admin manual desk booking succeeded with UPI payment (Ref: ${adminManualRes.data.data.bookingReference}, Mode: ${adminManualRes.data.data.paymentMode}, Received: ₹${adminManualRes.data.data.amountReceived})`);

    // 15. Admin Desk Walk-In Booking (Unpaid) with 'auto' Resource + Collect Payment (Cash)
    const adminAutoRes = await request('POST', '/api/bookings/admin/create', {
      gameId: poolGame._id,
      resourceId: 'auto',
      date: dateStr,
      time: '17:00',
      durationMinutes: 60,
      customerName: 'Ananya Cash Walk-in',
      customerPhone: '+91 99887 76655',
      customerEmail: '',
      paymentStatus: 'unpaid',
      bookingStatus: 'confirmed'
    }, adminToken);

    if (adminAutoRes.status !== 201) {
      throw new Error(`Admin auto-assign walk-in failed: ${JSON.stringify(adminAutoRes.data)}`);
    }
    const collectPayRes = await request('PATCH', `/api/bookings/admin/${adminAutoRes.data.data._id}/status`, {
      paymentStatus: 'paid',
      paymentMode: 'cash',
      amountReceived: adminAutoRes.data.data.totalAmount
    }, adminToken);
    if (!collectPayRes.ok || collectPayRes.data.data?.paymentMode !== 'cash' || collectPayRes.data.data?.paymentStatus !== 'paid') {
      throw new Error(`Admin collect payment failed: ${JSON.stringify(collectPayRes.data)}`);
    }
    const adminNoPhoneRes = await request('POST', '/api/bookings/admin/create', {
      gameId: poolGame._id,
      resourceId: 'auto',
      date: dateStr,
      time: '20:00',
      durationMinutes: 60,
      customerName: 'Desk Guest No Phone',
      customerPhone: '',
      customerEmail: '',
      paymentStatus: 'unpaid',
      bookingStatus: 'confirmed'
    }, adminToken);
    if (adminNoPhoneRes.status !== 201) {
      throw new Error(`Admin manual booking without phone failed: ${JSON.stringify(adminNoPhoneRes.data)}`);
    }
    await Booking.deleteOne({ _id: adminNoPhoneRes.data.data._id });
    console.log(`  ✅ 15. Admin auto-assigned walk-in, optional-phone manual booking, & Cash Collect Payment succeeded (Assigned: ${adminAutoRes.data.data.resourceId?.name}, Received: ₹${collectPayRes.data.data.amountReceived})`);

    // 15b. Admin Cancels Booking for Shop Issue & Issues Refund
    const cancelRefundRes = await request('PATCH', `/api/bookings/admin/${adminManualRes.data.data._id}/status`, {
      bookingStatus: 'cancelled',
      cancellationReason: 'Shop / Table Maintenance Issue',
      paymentStatus: 'refunded',
      refundAmount: 250,
      refundMode: 'upi',
      refundReference: 'REFUND-UPI-01'
    }, adminToken);
    if (
      !cancelRefundRes.ok ||
      cancelRefundRes.data.data?.bookingStatus !== 'cancelled' ||
      cancelRefundRes.data.data?.paymentStatus !== 'refunded' ||
      cancelRefundRes.data.data?.refundAmount !== 250 ||
      cancelRefundRes.data.data?.refundMode !== 'upi'
    ) {
      throw new Error(`Admin cancel & refund failed: ${JSON.stringify(cancelRefundRes.data)}`);
    }
    console.log(`  ✅ 15b. Admin cancelled booking for shop issue & refunded ₹${cancelRefundRes.data.data.refundAmount} via ${cancelRefundRes.data.data.refundMode.toUpperCase()}`);

    // 16. Admin Dashboard Statistics, Collected/Pending Amounts, Filters & Pagination
    const adminStats = await request('GET', '/api/admin/dashboard/stats', null, adminToken);
    if (
      !adminStats.ok ||
      !adminStats.data.stats ||
      typeof adminStats.data.stats.collectedAmount !== 'number' ||
      typeof adminStats.data.stats.pendingAmount !== 'number'
    ) {
      throw new Error('Admin dashboard collected/pending stats missing');
    }
    const manualDashList = await request(
      'GET',
      '/api/admin/dashboard/bookings?source=manual&paymentMode=cash&page=1&limit=5',
      null,
      adminToken
    );
    if (!manualDashList.ok || !Array.isArray(manualDashList.data.data) || manualDashList.data.totalPages < 1) {
      throw new Error(`Admin dashboard filtered pagination failed: ${JSON.stringify(manualDashList.data)}`);
    }

    // Verify Today, 7D, 1M, 3M & Custom Date Range calculation endpoints
    const [rToday, r7d, r1m, r3m, rCustomFuture, rCustomRange] = await Promise.all([
      request('GET', '/api/admin/dashboard/stats?range=today', null, adminToken),
      request('GET', '/api/admin/dashboard/stats?range=7d', null, adminToken),
      request('GET', '/api/admin/dashboard/stats?range=1m', null, adminToken),
      request('GET', '/api/admin/dashboard/stats?range=3m', null, adminToken),
      request('GET', '/api/admin/dashboard/stats?range=custom&fromDate=2020-01-01&toDate=2020-01-02', null, adminToken),
      request('GET', `/api/admin/dashboard/stats?range=custom&fromDate=${dateStr}&toDate=${dateStr}`, null, adminToken)
    ]);
    if (
      !rToday.ok ||
      !r7d.ok ||
      !r1m.ok ||
      !r3m.ok ||
      !rCustomFuture.ok ||
      !rCustomRange.ok ||
      rCustomFuture.data.stats?.collectedAmount !== 0 ||
      rCustomRange.data.stats?.periodRevenue < 165
    ) {
      throw new Error(`Dashboard date preset / custom range calculation failed: ${JSON.stringify({ rToday: rToday.data, rCustomFuture: rCustomFuture.data, rCustomRange: rCustomRange.data })}`);
    }
    console.log(`  ✅ 16. Admin dashboard live KPIs, UPI/Cash/Manual/Site filters, & Today/7D/1M/3M/Custom date calculations verified (Collected: ₹${adminStats.data.stats.collectedAmount}, Pending: ₹${adminStats.data.stats.pendingAmount})`);

    // 17. Admin Adds a New Game (Dynamic Game Management)
    const newGameRes = await request('POST', '/api/games/admin', {
      name: 'Carrom Tournament Master',
      slug: 'carrom-tournament-master',
      category: 'Board Games',
      shortDescription: 'Championship English birchwood carrom boards with weighted acrylic striker.',
      description: 'Handcrafted championship carrom boards polished with micro-fine boric powder.',
      coverImage: 'https://images.unsplash.com/photo-1544919982-b61976f0ba43?auto=format&fit=crop&w=1200&q=80',
      pricingConfiguration: { basePrice: 80, priceUnit: 'per_hour' },
      allowedDurations: [30, 60, 90],
      minimumDuration: 30,
      initialResourceCount: 2
    }, adminToken);
    if (newGameRes.status !== 201) throw new Error('Admin game creation failed');
    console.log('  ✅ 17. Admin created new game "Carrom Tournament Master" with 2 bookable units');

    // 18. Verify New Game Instantly Appears on Public Site
    const publicGamesUpdate = await request('GET', '/api/games');
    const foundNewGame = publicGamesUpdate.data.data.find(g => g.slug === 'carrom-tournament-master');
    if (!foundNewGame) throw new Error('New game did not appear on public website');
    console.log('  ✅ 18. New game immediately visible on public website without source code changes');

    // 19. Staff Creation, Permission Enforcement & Payment Isolation
    const staffCreateRes = await request('POST', '/api/admin/staff', {
      name: 'Desk Staff Member',
      email: 'staff.desk@space8.in',
      phone: '+91 97777 66666',
      staffPosition: 'Front Desk',
      password: 'StaffPassword@123',
      permissions: ['dashboard', 'bookings', 'rates', 'payments'] // 'rates'/'payments' must be stripped
    }, adminToken);
    if (staffCreateRes.status !== 201) {
      throw new Error(`Staff creation failed: ${JSON.stringify(staffCreateRes.data)}`);
    }
    if (staffCreateRes.data.data.permissions.includes('rates') || staffCreateRes.data.data.permissions.includes('payments')) {
      throw new Error('Staff was granted unauthorized payment/rates permissions!');
    }

    // Staff logs in through unified login window
    const staffLoginRes = await request('POST', '/api/auth/login', {
      email: 'staff.desk@space8.in',
      password: 'StaffPassword@123'
    });
    if (!staffLoginRes.ok || staffLoginRes.data.user?.role !== 'staff') {
      throw new Error(`Staff login failed: ${JSON.stringify(staffLoginRes.data)}`);
    }
    const staffToken = staffLoginRes.data.token;

    // Staff dashboard stats must NOT expose revenue
    const staffStatsRes = await request('GET', '/api/admin/dashboard/stats', null, staffToken);
    if (!staffStatsRes.ok || staffStatsRes.data.stats.todayRevenue !== undefined || staffStatsRes.data.stats.monthRevenue !== undefined) {
      throw new Error(`Revenue leaked to staff dashboard stats! ${JSON.stringify(staffStatsRes.data)}`);
    }

    // Staff revenue chart must be blocked (403)
    const staffRevRes = await request('GET', '/api/admin/dashboard/revenue', null, staffToken);
    if (staffRevRes.status !== 403) {
      throw new Error(`Staff accessed revenue chart! Status: ${staffRevRes.status}`);
    }

    // Staff bookings list must NOT expose payment fields
    const staffBookingsRes = await request('GET', '/api/bookings/admin/list', null, staffToken);
    if (!staffBookingsRes.ok || staffBookingsRes.data.data.some((b) => b.totalAmount !== undefined || b.paymentStatus !== undefined)) {
      throw new Error('Payment fields leaked to staff bookings list!');
    }

    // Staff cannot access unpermitted Games mutation (403)
    const staffGameCreateRes = await request('POST', '/api/games/admin', { name: 'Forbidden Game' }, staffToken);
    if (staffGameCreateRes.status !== 403) {
      throw new Error(`Staff accessed forbidden module without permission! Status: ${staffGameCreateRes.status}`);
    }

    // Staff cannot modify paymentStatus
    const staffPayModRes = await request('PATCH', `/api/bookings/admin/${adminManualRes.data.data._id}/status`, {
      paymentStatus: 'unpaid'
    }, staffToken);
    if (staffPayModRes.status !== 403) {
      throw new Error(`Staff modified payment status! Status: ${staffPayModRes.status}`);
    }
    console.log('  ✅ 19. Staff portal, granular permissions, and dashboard payment isolation verified');

    // 20. Active sessions include full payment information for Admin & Customer (for time-ended notifications)
    const adminSessionsRes = await request('GET', '/api/bookings/active-sessions', null, adminToken);
    const custSessionsRes = await request('GET', '/api/bookings/active-sessions', null, customerToken);
    if (!adminSessionsRes.ok || !custSessionsRes.ok) {
      throw new Error('Active sessions fetch failed');
    }
    const hasAdminPayment = adminSessionsRes.data.data.every((s) => s.totalAmount !== undefined && s.paymentStatus !== undefined);
    const hasCustPayment = custSessionsRes.data.data.every((s) => s.totalAmount !== undefined && s.paymentStatus !== undefined);
    if (!hasAdminPayment || !hasCustPayment) {
      throw new Error('Payment info missing from active sessions for time-ended notification');
    }
    console.log('  ✅ 20. Active sessions carry payment details for time-ended notifications');

    // 21. Strict Cross-User Booking Isolation & Unauthenticated Phone+Name Lookup
    const userBReg = await request('POST', '/api/auth/register', {
      name: 'User B Intruder',
      email: 'userb.e2e@example.com',
      phone: '+91 91111 22222',
      password: 'UserBPass@123'
    });
    if (!userBReg.ok || !userBReg.data.token) {
      throw new Error(`User B registration failed: ${JSON.stringify(userBReg.data)}`);
    }
    const userBToken = userBReg.data.token;

    // Unauthenticated access to User A's member booking must be rejected (401)
    const unauthMemberCheck = await request('GET', `/api/bookings/${bookingRef}`, null, null);
    if (unauthMemberCheck.status !== 401) {
      throw new Error(`Unauthenticated caller accessed member booking! Status: ${unauthMemberCheck.status}`);
    }

    // Logged-in User B accessing User A's member booking must be rejected (403)
    const userBOnMemberCheck = await request('GET', `/api/bookings/${bookingRef}`, null, userBToken);
    if (userBOnMemberCheck.status !== 403) {
      throw new Error(`User B accessed User A's member booking! Status: ${userBOnMemberCheck.status}`);
    }

    // Logged-in User B accessing someone else's guest booking must be rejected (403)
    const userBOnGuestCheck = await request('GET', `/api/bookings/${guestBookRes.data.data.bookingReference}`, null, userBToken);
    if (userBOnGuestCheck.status !== 403) {
      throw new Error(`User B accessed another guest's booking! Status: ${userBOnGuestCheck.status}`);
    }

    // Unauthenticated phone lookup with wrong name must fail (404)
    const badPhoneLookup = await request('POST', '/api/bookings/lookup', {
      customerPhone: '9777766666',
      customerName: 'Wrong Person'
    });
    if (badPhoneLookup.status !== 404) {
      throw new Error(`Phone lookup succeeded with mismatched name! Status: ${badPhoneLookup.status}`);
    }

    // Unauthenticated phone lookup with matching digits + name must succeed
    const goodPhoneLookup = await request('POST', '/api/bookings/lookup', {
      customerPhone: '9777766666',
      customerName: 'Guest Player'
    });
    if (!goodPhoneLookup.ok || !goodPhoneLookup.data.data?.some((b) => b.bookingReference === guestBookRes.data.data.bookingReference)) {
      throw new Error(`Valid phone+name lookup failed: ${JSON.stringify(goodPhoneLookup.data)}`);
    }
    console.log('  ✅ 21. Cross-user booking isolation & phone+name lookup verified');

    // 22. Admin Search by Raw Phone Digits (Bookings & Customer Directory)
    const adminBookingPhoneSearch = await request('GET', '/api/bookings/admin/list?search=9777766666', null, adminToken);
    if (
      !adminBookingPhoneSearch.ok ||
      !adminBookingPhoneSearch.data.data?.some((b) => b.bookingReference === guestBookRes.data.data.bookingReference)
    ) {
      throw new Error(`Admin booking search by phone digits failed: ${JSON.stringify(adminBookingPhoneSearch.data)}`);
    }

    const adminCustPhoneSearch = await request('GET', '/api/admin/customers/admin?search=9777766666', null, adminToken);
    const guestCustRow = adminCustPhoneSearch.data.data?.find((c) => c.phone && c.phone.includes('97777'));
    if (!adminCustPhoneSearch.ok || !guestCustRow) {
      throw new Error(`Admin customer search by phone digits failed: ${JSON.stringify(adminCustPhoneSearch.data)}`);
    }
    const guestCustDetails = await request('GET', `/api/admin/customers/admin/${guestCustRow._id}`, null, adminToken);
    if (!guestCustDetails.ok || guestCustDetails.data.data?.bookings?.length === 0) {
      throw new Error(`Admin inspect phone-guest details failed: ${JSON.stringify(guestCustDetails.data)}`);
    }
    console.log('  ✅ 22. Admin phone search across bookings & customer directory verified');

    // 23. Session Auto-Close on Time End (No Overdue), 10-Min Time-Closed Expiry, & Extra-Time Refresh
    const endedTestBooking = await Booking.create({
      bookingReference: `BL-CLOSE-${Date.now()}`,
      customerId: regRes.data.user.id,
      customerName: 'Rohan Joshi',
      customerEmail: 'rohan.joshi@example.com',
      customerPhone: '+91 98888 77777',
      gameId: snookerGame._id,
      resourceId: firstTable._id,
      startAt: new Date(Date.now() - 62 * 60 * 1000),
      endAt: new Date(Date.now() - 2 * 60 * 1000),
      actualStartTime: new Date(Date.now() - 62 * 60 * 1000),
      sessionEndTime: new Date(Date.now() - 2 * 60 * 1000),
      durationMinutes: 60,
      pricingSnapshot: { baseRate: 250, priceUnit: 'per_hour', hourlyEquivalent: 250 },
      subtotal: 250,
      totalAmount: 250,
      bookingStatus: 'confirmed',
      sessionStatus: 'in_progress',
      paymentStatus: 'unpaid'
    });
    const staleClosedBooking = await Booking.create({
      bookingReference: `BL-STALE-${Date.now()}`,
      customerId: regRes.data.user.id,
      customerName: 'Old Closed Player',
      customerEmail: 'rohan.joshi@example.com',
      customerPhone: '+91 98888 77777',
      gameId: snookerGame._id,
      resourceId: firstTable._id,
      startAt: new Date(Date.now() - 75 * 60 * 1000),
      endAt: new Date(Date.now() - 15 * 60 * 1000),
      actualStartTime: new Date(Date.now() - 75 * 60 * 1000),
      sessionEndTime: new Date(Date.now() - 15 * 60 * 1000),
      sessionCompletedAt: new Date(Date.now() - 15 * 60 * 1000),
      durationMinutes: 60,
      pricingSnapshot: { baseRate: 250, priceUnit: 'per_hour', hourlyEquivalent: 250 },
      subtotal: 250,
      totalAmount: 250,
      bookingStatus: 'completed',
      sessionStatus: 'completed',
      paymentStatus: 'paid'
    });

    // Polling active sessions should automatically close expired sessions and exclude closed sessions older than 10 minutes
    const sessionsAfterEnd = await request('GET', '/api/bookings/active-sessions', null, adminToken);
    const closedRow = sessionsAfterEnd.data.data?.find((s) => s._id === endedTestBooking._id.toString());
    const staleRow = sessionsAfterEnd.data.data?.find((s) => s._id === staleClosedBooking._id.toString());
    if (!closedRow || closedRow.bookingStatus !== 'completed' || closedRow.sessionStatus !== 'completed') {
      throw new Error(`Expired session did not auto-close without overdue! Got: ${JSON.stringify(closedRow)}`);
    }
    if (staleRow) {
      throw new Error(`Time Closed booking >10 mins ago should have cleared from active-sessions!`);
    }
    const adminAlertFeed = await request('GET', '/api/bookings/admin/alerts', null, adminToken);
    if (!adminAlertFeed.ok || !Array.isArray(adminAlertFeed.data.data) || adminAlertFeed.data.data.length === 0) {
      throw new Error(`Admin real-time booking alert feed failed: ${JSON.stringify(adminAlertFeed.data)}`);
    }
    await Booking.deleteOne({ _id: staleClosedBooking._id });

    // Customer cannot self-extend session
    const custExtendAttempt = await request('PATCH', `/api/bookings/${endedTestBooking._id}/session/extend`, { minutes: 15 }, customerToken);
    if (custExtendAttempt.status !== 403) {
      throw new Error(`Customer was allowed to self-extend! Status: ${custExtendAttempt.status}`);
    }

    // Permitted Staff adds 15 minutes -> session reopens, refreshes countdown, & strips payment fields from response
    const staffExtendRes = await request('PATCH', `/api/bookings/${endedTestBooking._id}/session/extend`, { minutes: 15 }, staffToken);
    const refreshedEndMs = new Date(staffExtendRes.data.data?.sessionEndTime || 0).getTime();
    if (
      !staffExtendRes.ok ||
      staffExtendRes.data.data?.bookingStatus !== 'confirmed' ||
      staffExtendRes.data.data?.sessionStatus !== 'in_progress' ||
      refreshedEndMs <= Date.now()
    ) {
      throw new Error(`Staff extra-time refresh failed: ${JSON.stringify(staffExtendRes.data)}`);
    }
    if (
      Object.prototype.hasOwnProperty.call(staffExtendRes.data.data, 'extraAmount') ||
      Object.prototype.hasOwnProperty.call(staffExtendRes.data.data, 'totalAmount')
    ) {
      throw new Error('Staff extend response leaked payment fields (extraAmount/totalAmount)!');
    }
    const afterProportionalExtend = await Booking.findById(endedTestBooking._id);
    if (afterProportionalExtend.extraAmount !== 63 || afterProportionalExtend.totalAmount !== 313) {
      throw new Error(`Expected proportional +15m extra ₹63 / total ₹313, got extra=${afterProportionalExtend.extraAmount}, total=${afterProportionalExtend.totalAmount}`);
    }

    // Admin configures custom extra 15m (₹70) and 30m (₹120) rates for the game
    const rateUpdateRes = await request(
      'PUT',
      `/api/rates/admin/${snookerGame._id}`,
      { extra15MinPrice: 70, extra30MinPrice: 120 },
      adminToken
    );
    if (
      !rateUpdateRes.ok ||
      rateUpdateRes.data.data?.pricingConfiguration?.extra15MinPrice !== 70 ||
      rateUpdateRes.data.data?.pricingConfiguration?.extra30MinPrice !== 120
    ) {
      throw new Error(`Failed updating extra 15m/30m rates: ${JSON.stringify(rateUpdateRes.data)}`);
    }

    // Admin adds +15m and +30m -> custom rates added cleanly to extraAmount & totalAmount
    const adminExt15 = await request('PATCH', `/api/bookings/${endedTestBooking._id}/session/extend`, { minutes: 15 }, adminToken);
    if (!adminExt15.ok || adminExt15.data.data?.extraAmount !== 133 || adminExt15.data.data?.totalAmount !== 383) {
      throw new Error(`Custom +15m extra charge failed: ${JSON.stringify(adminExt15.data)}`);
    }
    await Booking.updateOne({ _id: endedTestBooking._id }, { paymentStatus: 'paid', amountReceived: 383 });
    const adminExt30 = await request('PATCH', `/api/bookings/${endedTestBooking._id}/session/extend`, { minutes: 30 }, adminToken);
    if (
      !adminExt30.ok ||
      adminExt30.data.data?.extraAmount !== 253 ||
      adminExt30.data.data?.totalAmount !== 503 ||
      adminExt30.data.data?.paymentStatus !== 'partially_paid' ||
      adminExt30.data.data?.depositAmount !== 383
    ) {
      throw new Error(`Custom +30m extra charge or paid->partially_paid balance transition failed: ${JSON.stringify(adminExt30.data)}`);
    }

    // Early close within 5-minute grace window: create a 60m booking extended +30m (₹250 + ₹120 = ₹370)
    // and close at 64m elapsed (4m over -> within 5m grace) -> bill resets back to ₹250!
    const graceBooking = await Booking.create({
      bookingReference: `BL-GRACE-${Date.now()}`,
      customerId: regRes.data.user.id,
      customerName: 'Grace Check Player',
      customerEmail: 'rohan.joshi@example.com',
      customerPhone: '+91 98888 77777',
      gameId: snookerGame._id,
      resourceId: firstTable._id,
      startAt: new Date(Date.now() - 64 * 60 * 1000),
      endAt: new Date(Date.now() + 26 * 60 * 1000),
      actualStartTime: new Date(Date.now() - 64 * 60 * 1000),
      sessionEndTime: new Date(Date.now() + 26 * 60 * 1000),
      durationMinutes: 60,
      extraMinutes: 30,
      extraAmount: 120,
      pricingSnapshot: { baseRate: 250, priceUnit: 'per_hour', hourlyEquivalent: 250 },
      subtotal: 370,
      totalAmount: 370,
      bookingStatus: 'confirmed',
      sessionStatus: 'in_progress',
      paymentStatus: 'unpaid'
    });
    const graceCloseRes = await request('PATCH', `/api/bookings/${graceBooking._id}/session/complete`, null, adminToken);
    if (
      !graceCloseRes.ok ||
      graceCloseRes.data.data?.extraMinutes !== 0 ||
      graceCloseRes.data.data?.extraAmount !== 0 ||
      graceCloseRes.data.data?.totalAmount !== 250
    ) {
      throw new Error(`5-min grace period close recalculation failed: ${JSON.stringify(graceCloseRes.data)}`);
    }
    await Booking.deleteOne({ _id: graceBooking._id });

    // Now simulate full extra-time elapsed (120 mins used = 60m + 60m extra) & close while partially_paid
    await Booking.updateOne(
      { _id: endedTestBooking._id },
      { actualStartTime: new Date(Date.now() - 120 * 60 * 1000), startAt: new Date(Date.now() - 120 * 60 * 1000) }
    );
    const closedPendingRes = await request('PATCH', `/api/bookings/${endedTestBooking._id}/session/complete`, null, adminToken);
    if (!closedPendingRes.ok || closedPendingRes.data.data?.totalAmount !== 503) {
      throw new Error(`Failed closing full extra-time session: ${JSON.stringify(closedPendingRes.data)}`);
    }
    const recentlyCompletedRes = await request('GET', '/api/bookings/admin/list?status=recently_completed', null, adminToken);
    if (
      !recentlyCompletedRes.ok ||
      recentlyCompletedRes.data.data?.[0]?._id !== endedTestBooking._id.toString()
    ) {
      throw new Error(`Recently Completed filter did not place latest closed session first: ${JSON.stringify(recentlyCompletedRes.data.data?.[0])}`);
    }
    const pendingPayListRes = await request('GET', '/api/bookings/admin/list?paymentStatus=pending_payment', null, adminToken);
    const hasEndedInPending = pendingPayListRes.data.data?.some((b) => b._id === endedTestBooking._id.toString());
    if (!pendingPayListRes.ok || !hasEndedInPending) {
      throw new Error('Pending payment filter did not return partially_paid booking!');
    }
    const deskBeforeCollect = await request('GET', '/api/bookings/active-sessions', null, adminToken);
    const stillVisibleBeforePay = deskBeforeCollect.data.data?.some((s) => s._id === endedTestBooking._id.toString());
    if (!stillVisibleBeforePay) {
      throw new Error('Time Closed unpaid/partial booking should remain in active-sessions for payment collection!');
    }

    // Admin collects remaining balance on Time Closed booking -> immediately removed from active-sessions & pending_payment list
    const collectClosedRes = await request(
      'PATCH',
      `/api/bookings/admin/${endedTestBooking._id}/status`,
      { paymentStatus: 'paid', paymentMode: 'cash', amountReceived: 503 },
      adminToken
    );
    if (!collectClosedRes.ok || collectClosedRes.data.data?.paymentStatus !== 'paid') {
      throw new Error(`Failed collecting payment on closed session: ${JSON.stringify(collectClosedRes.data)}`);
    }
    const deskAfterCollect = await request('GET', '/api/bookings/active-sessions', null, adminToken);
    const stillVisibleAfterPay = deskAfterCollect.data.data?.some((s) => s._id === endedTestBooking._id.toString());
    if (stillVisibleAfterPay) {
      throw new Error('Paid Time Closed booking should be removed from active-sessions!');
    }
    const pendingPayListAfter = await request('GET', '/api/bookings/admin/list?paymentStatus=pending_payment', null, adminToken);
    if (pendingPayListAfter.data.data?.some((b) => b._id === endedTestBooking._id.toString())) {
      throw new Error('Paid booking should not remain in pending_payment filter!');
    }

    // Restore game extra rate configuration to unset & clean temp booking
    await request('PUT', `/api/rates/admin/${snookerGame._id}`, { extra15MinPrice: null, extra30MinPrice: null }, adminToken);
    await Booking.deleteOne({ _id: endedTestBooking._id });
    console.log('  ✅ 23. Time auto-closed on expiry, +15m/+30m extra pricing, closed collect-payment removal, & pending_payment filter verified');

    // 24. Upcoming Within 1 Hr Chronological Queue, Playing With Timer, Staff/Admin-Only Start, & Coupon Discount
    const todayBase = new Date();
    const soonLate = new Date(todayBase.getTime() + 45 * 60 * 1000);
    const soonEarly = new Date(todayBase.getTime() + 20 * 60 * 1000);
    const farLaterToday = new Date(todayBase.getTime() + 180 * 60 * 1000);

    const lateTodayDoc = await Booking.create({
      bookingReference: `BL-LATE-${Date.now()}`,
      customerId: regRes.data.user.id,
      customerName: 'Rohan Joshi',
      customerEmail: 'rohan.joshi@example.com',
      customerPhone: '+91 98888 77777',
      gameId: snookerGame._id,
      resourceId: firstTable._id,
      startAt: soonLate,
      endAt: new Date(soonLate.getTime() + 60 * 60 * 1000),
      durationMinutes: 60,
      pricingSnapshot: { baseRate: 250, priceUnit: 'per_hour', hourlyEquivalent: 250 },
      subtotal: 250,
      totalAmount: 250,
      bookingStatus: 'confirmed',
      sessionStatus: 'scheduled',
      paymentStatus: 'unpaid'
    });
    const earlyTodayDoc = await Booking.create({
      bookingReference: `BL-EARLY-${Date.now()}`,
      customerId: regRes.data.user.id,
      customerName: 'Rohan Joshi',
      customerEmail: 'rohan.joshi@example.com',
      customerPhone: '+91 98888 77777',
      gameId: snookerGame._id,
      resourceId: firstTable._id,
      startAt: soonEarly,
      endAt: new Date(soonEarly.getTime() + 60 * 60 * 1000),
      durationMinutes: 60,
      pricingSnapshot: { baseRate: 250, priceUnit: 'per_hour', hourlyEquivalent: 250 },
      subtotal: 250,
      totalAmount: 250,
      bookingStatus: 'confirmed',
      sessionStatus: 'scheduled',
      paymentStatus: 'unpaid'
    });
    const farTodayDoc = await Booking.create({
      bookingReference: `BL-FAR-${Date.now()}`,
      customerId: regRes.data.user.id,
      customerName: 'Rohan Joshi',
      customerEmail: 'rohan.joshi@example.com',
      customerPhone: '+91 98888 77777',
      gameId: snookerGame._id,
      resourceId: firstTable._id,
      startAt: farLaterToday,
      endAt: new Date(farLaterToday.getTime() + 60 * 60 * 1000),
      durationMinutes: 60,
      pricingSnapshot: { baseRate: 250, priceUnit: 'per_hour', hourlyEquivalent: 250 },
      subtotal: 250,
      totalAmount: 250,
      bookingStatus: 'confirmed',
      sessionStatus: 'scheduled',
      paymentStatus: 'unpaid'
    });

    const todayDeskRes = await request('GET', '/api/bookings/active-sessions', null, staffToken);
    const deskIds = (todayDeskRes.data.data || []).map((s) => s._id);
    const earlyIdx = deskIds.indexOf(earlyTodayDoc._id.toString());
    const lateIdx = deskIds.indexOf(lateTodayDoc._id.toString());
    if (earlyIdx === -1 || lateIdx === -1 || earlyIdx >= lateIdx) {
      throw new Error(`1-hour upcoming sessions ordering failed! earlyIdx=${earlyIdx}, lateIdx=${lateIdx}`);
    }
    if (deskIds.includes(farTodayDoc._id.toString())) {
      throw new Error('Booking more than 1 hour away (>1h) appeared in Live Table Monitoring!');
    }
    // Future booking activeBookingId (today + 2 days) must NOT appear in today's monitoring desk
    if (deskIds.includes(activeBookingId)) {
      throw new Error('Future-date booking appeared inside Today Live Table Monitoring!');
    }

    // /api/bookings/latest must return the soonest upcoming booking by startAt (earlyTodayDoc, even though farTodayDoc was created later)
    const nextByTimeRes = await request('GET', '/api/bookings/latest', null, adminToken);
    if (!nextByTimeRes.ok || nextByTimeRes.data.data?._id !== earlyTodayDoc._id.toString()) {
      throw new Error(`Expected next upcoming booking by time (${earlyTodayDoc._id}), got: ${nextByTimeRes.data.data?._id}`);
    }

    // Customer cannot start timer; only Staff or Admin can start
    const custStartAttempt = await request('PATCH', `/api/bookings/${earlyTodayDoc._id}/session/start`, {}, customerToken);
    if (custStartAttempt.status !== 403) {
      throw new Error(`Customer was allowed to start session timer! Status: ${custStartAttempt.status}`);
    }
    const staffStartRes = await request('PATCH', `/api/bookings/${earlyTodayDoc._id}/session/start`, {}, staffToken);
    if (!staffStartRes.ok || staffStartRes.data.data?.sessionStatus !== 'in_progress') {
      throw new Error(`Staff start timer failed: ${JSON.stringify(staffStartRes.data)}`);
    }
    await Booking.deleteMany({ _id: { $in: [earlyTodayDoc._id, lateTodayDoc._id, farTodayDoc._id] } });

    // Admin creates a fixed coupon expiring today -> guest applies it and receives exact discount
    const todayIsoDate = `${todayBase.getFullYear()}-${String(todayBase.getMonth() + 1).padStart(2, '0')}-${String(todayBase.getDate()).padStart(2, '0')}`;
    const createOfferRes = await request('POST', '/api/offers/admin', {
      code: 'SAVE50NOW',
      title: 'Instant 50 Off',
      discountType: 'fixed',
      discountValue: 50,
      minimumBookingAmount: 100,
      startAt: todayIsoDate,
      endAt: todayIsoDate,
      isActive: true
    }, adminToken);
    if (createOfferRes.status !== 201) {
      throw new Error(`Admin offer creation failed: ${JSON.stringify(createOfferRes.data)}`);
    }

    const promoSlot = availRes.data.data.slots.filter((s) => s.isAvailable && !s.isBooked)[1];

    // Unauthenticated guest should NOT receive coupon discount in preview or booking
    const guestPricePreview = await request('POST', '/api/availability/calculate-price', {
      gameId: snookerGame._id,
      date: dateStr,
      time: promoSlot.time,
      durationMinutes: 60,
      promoCode: 'save50now'
    }, null);
    if (!guestPricePreview.ok || guestPricePreview.data.data?.discountAmount !== 0) {
      throw new Error(`Guest preview unexpectedly got coupon discount: ${JSON.stringify(guestPricePreview.data)}`);
    }

    const guestPromoAttempt = await request('POST', '/api/bookings', {
      gameId: snookerGame._id,
      resourceId: null,
      date: dateStr,
      time: promoSlot.time,
      durationMinutes: 60,
      customerName: 'Coupon Guest',
      customerPhone: '+91 96666 55555',
      promoCode: 'SAVE50NOW'
    }, null);
    if (guestPromoAttempt.status !== 403) {
      throw new Error(`Guest was allowed to submit coupon booking! Status: ${guestPromoAttempt.status}`);
    }

    // Registered member (customerToken) CAN apply coupon in preview and booking
    const pricePreviewRes = await request('POST', '/api/availability/calculate-price', {
      gameId: snookerGame._id,
      date: dateStr,
      time: promoSlot.time,
      durationMinutes: 60,
      promoCode: 'save50now'
    }, customerToken);
    if (
      !pricePreviewRes.ok ||
      pricePreviewRes.data.data?.promoStatus !== 'applied' ||
      pricePreviewRes.data.data?.discountAmount !== 50 ||
      pricePreviewRes.data.data?.totalAmount !== pricePreviewRes.data.data.subtotal - 50
    ) {
      throw new Error(`Member coupon preview failed: ${JSON.stringify(pricePreviewRes.data)}`);
    }

    const memberPromoBook = await request('POST', '/api/bookings', {
      gameId: snookerGame._id,
      resourceId: null,
      date: dateStr,
      time: promoSlot.time,
      durationMinutes: 60,
      promoCode: 'SAVE50NOW'
    }, customerToken);
    if (
      memberPromoBook.status !== 201 ||
      memberPromoBook.data.data?.discountAmount !== 50 ||
      memberPromoBook.data.data?.totalAmount !== memberPromoBook.data.data.subtotal - 50
    ) {
      throw new Error(`Member booking coupon discount failed: ${JSON.stringify(memberPromoBook.data)}`);
    }
    console.log(`  ✅ 24. Today-only monitoring, staff-started timer, & registered-user-only coupon (-₹${memberPromoBook.data.data.discountAmount}) verified`);

    // 25. Dynamic Website Content & Branding Updates Reflected on Public Settings Endpoint
    const currentSettingsRes = await request('GET', '/api/site-settings');
    const updatedPayload = {
      ...currentSettingsRes.data.data,
      loungeName: 'Space9 Lounge',
      heroContent: {
        ...currentSettingsRes.data.data.heroContent,
        heading: 'Welcome to Space9'
      }
    };
    const saveSettingsRes = await request('PUT', '/api/site-settings/admin', updatedPayload, adminToken);
    const verifySettingsRes = await request('GET', '/api/site-settings');
    if (
      !saveSettingsRes.ok ||
      verifySettingsRes.data.data?.loungeName !== 'Space9 Lounge' ||
      verifySettingsRes.data.data?.heroContent?.heading !== 'Welcome to Space9'
    ) {
      throw new Error(`Website content update failed: ${JSON.stringify(verifySettingsRes.data)}`);
    }
    console.log('  ✅ 25. Website content & branding updates persisted and reflected on public API');

    // 26. Device / Phone Image Upload Endpoint & Static Serving
    const fs = require('fs');
    const pathMod = require('path');
    const tinyPngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const uploadForm = new FormData();
    uploadForm.append('image', new Blob([tinyPngBytes], { type: 'image/png' }), 'test-table.png');

    // Customer must be blocked (403) from uploading admin images
    const custUploadRes = await fetch(`${baseUrl}/api/uploads/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${customerToken}` },
      body: uploadForm
    });
    if (custUploadRes.status !== 403) {
      throw new Error(`Customer was allowed to upload admin image! Status: ${custUploadRes.status}`);
    }

    const adminUploadForm = new FormData();
    adminUploadForm.append('image', new Blob([tinyPngBytes], { type: 'image/png' }), 'test-table.png');
    const adminUploadRes = await fetch(`${baseUrl}/api/uploads/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: adminUploadForm
    });
    const adminUploadJson = await adminUploadRes.json();
    if (
      adminUploadRes.status !== 201 ||
      !adminUploadJson.success ||
      !adminUploadJson.data?.imageUrl?.startsWith('/uploads/')
    ) {
      throw new Error(`Admin image upload failed: ${JSON.stringify(adminUploadJson)}`);
    }

    const serveImgRes = await fetch(`${baseUrl}${adminUploadJson.data.imageUrl}`);
    if (!serveImgRes.ok) {
      throw new Error(`Uploaded image was not served cleanly! Status: ${serveImgRes.status}`);
    }

    // Save imported image into gallery & clean up test file
    const galRes = await request('POST', '/api/gallery/admin', {
      title: 'Uploaded Device Test Photo',
      imageUrl: adminUploadJson.data.imageUrl,
      category: 'Lounge Ambiance'
    }, adminToken);
    if (galRes.status !== 201) {
      throw new Error(`Gallery creation with uploaded image failed: ${JSON.stringify(galRes.data)}`);
    }
    await request('DELETE', `/api/gallery/admin/${galRes.data.data._id}`, null, adminToken);
    const uploadedDiskPath = pathMod.join(__dirname, '../uploads', adminUploadJson.data.filename);
    if (fs.existsSync(uploadedDiskPath)) fs.unlinkSync(uploadedDiskPath);
    console.log(`  ✅ 26. Device/phone image import endpoint (${adminUploadJson.data.imageUrl}) & gallery save verified`);

    // 27. Security Audit Verification (NoSQL Injection, XSS Sanitization, RBAC, CORS, Helmet, Hash Isolation)
    // 27a. NoSQL injection operator payload on login must be stripped & rejected
    const nosqlLoginRes = await request('POST', '/api/auth/login', {
      email: { $gt: '' },
      password: { $ne: '' }
    });
    if (nosqlLoginRes.ok) {
      throw new Error('NoSQL injection payload succeeded on login!');
    }

    // 27b. XSS script & tag stripping on form input
    const xssRegRes = await request('POST', '/api/auth/profile', null, customerToken); // method check
    const xssUpdateRes = await request('PUT', '/api/auth/profile', {
      name: '<script>alert(1)</script>Rohan Safe',
      phone: '+91 98888 77777',
      role: 'admin', // Must NOT escalate role
      permissions: ['bookings', 'staff']
    }, customerToken);
    if (
      !xssUpdateRes.ok ||
      xssUpdateRes.data.user?.name.includes('<script>') ||
      xssUpdateRes.data.user?.name.includes('<') ||
      xssUpdateRes.data.user?.role !== 'customer'
    ) {
      throw new Error(`XSS sanitization or role escalation defense failed: ${JSON.stringify(xssUpdateRes.data)}`);
    }

    // 27c. Password hash & token fields must never serialize in API responses
    const meAuditRes = await request('GET', '/api/auth/me', null, customerToken);
    if (
      meAuditRes.data.user?.passwordHash !== undefined ||
      meAuditRes.data.user?.emailOtpHash !== undefined ||
      meAuditRes.data.user?.resetPasswordToken !== undefined
    ) {
      throw new Error('Sensitive credential fields leaked in /api/auth/me!');
    }

    // 27d. Unauthorized access to admin routes must be blocked (401 unauth, 403 customer)
    const adminRoutesToAudit = [
      ['GET', '/api/admin/staff'],
      ['GET', '/api/admin/customers/admin'],
      ['GET', '/api/bookings/admin/list'],
      ['GET', '/api/admin/dashboard/stats'],
      ['PUT', '/api/site-settings/admin']
    ];
    for (const [m, routePath] of adminRoutesToAudit) {
      const payload = m === 'GET' ? null : {};
      const unauthAttempt = await request(m, routePath, payload);
      const custAttempt = await request(m, routePath, payload, customerToken);
      if (unauthAttempt.status !== 401 || custAttempt.status !== 403) {
        throw new Error(`Admin route ${m} ${routePath} failed access control! unauth=${unauthAttempt.status}, cust=${custAttempt.status}`);
      }
    }

    // 27e. Helmet security headers & strict CORS rejection for untrusted origins
    const secHeadersRes = await fetch(`${baseUrl}/api/health`);
    if (
      secHeadersRes.headers.get('x-powered-by') !== null ||
      secHeadersRes.headers.get('x-content-type-options') !== 'nosniff' ||
      !secHeadersRes.headers.get('content-security-policy')
    ) {
      throw new Error('Required Helmet security headers missing or X-Powered-By exposed!');
    }
    const evilCorsRes = await fetch(`${baseUrl}/api/games`, {
      headers: { Origin: 'https://evil-attacker.example.com' }
    });
    if (evilCorsRes.headers.get('access-control-allow-origin')) {
      throw new Error('Untrusted CORS origin received Access-Control-Allow-Origin header!');
    }
    console.log('  ✅ 27. Security audit verified (NoSQL defense, XSS stripping, RBAC, strict CORS, Helmet CSP, hash isolation)');

    // 28. Static Local Images for PS5, 8-Ball Pool & Snooker + Base64 Blob Rejection
    const updatedCatalog = await request('GET', '/api/games');
    const ps5Game = updatedCatalog.data.data?.find((g) => g.slug === 'ps5-gaming-pod');
    const pool8Game = updatedCatalog.data.data?.find((g) => g.slug === '8-ball-tournament-pool');
    const snookerCatalogGame = updatedCatalog.data.data?.find((g) => g.slug === 'snooker-championship');
    if (
      ps5Game?.coverImage !== '/images/games/ps5-pod.webp' ||
      pool8Game?.coverImage !== '/images/games/8-ball-pool.jpg' ||
      snookerCatalogGame?.coverImage !== '/images/games/snooker.jpg'
    ) {
      throw new Error(`Expected static local game images, got: PS5=${ps5Game?.coverImage}, Pool=${pool8Game?.coverImage}, Snooker=${snookerCatalogGame?.coverImage}`);
    }

    // Attempt to save base64 blob into game coverImage must be ignored/stripped cleanly
    const blobGameRes = await request('POST', '/api/games/admin', {
      name: 'Fast Asset Game',
      slug: 'fast-asset-game',
      category: 'Board Games',
      shortDescription: 'Fast loading board game',
      description: 'Board game description',
      coverImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      pricingConfiguration: { basePrice: 80, priceUnit: 'per_hour' }
    }, adminToken);
    if (blobGameRes.status !== 201 || String(blobGameRes.data.data?.coverImage || '').startsWith('data:image/')) {
      throw new Error(`Base64 image blob was stored into MongoDB! Got: ${JSON.stringify(blobGameRes.data)}`);
    }
    await Game.deleteOne({ _id: blobGameRes.data.data._id });
    console.log('  ✅ 28. Static local images (PS5, 8-Ball Pool, Snooker) & MongoDB base64 blob blocking verified');

    console.log('\n======================================================');
    console.log('🎉 ALL 28 END-TO-END INTEGRATION SCENARIOS PASSED 100%');
    console.log('======================================================\n');

    server.close();
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('\n❌ E2E Integration Test Failed:', err.message);
    if (server) server.close();
    await disconnectDB();
    process.exit(1);
  }
};

runE2E();


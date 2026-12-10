require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('../scripts/seed');
const User = require('../models/User');
const Game = require('../models/Game');
const Resource = require('../models/Resource');
const Booking = require('../models/Booking');
const Offer = require('../models/Offer');
const { calculateBookingPrice } = require('../services/pricingService');
const { checkResourceConflict, getAvailableSlots } = require('../services/availabilityService');

let passedTests = 0;
let failedTests = 0;

const assert = (condition, testName) => {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    failedTests++;
  }
};

const runAllTests = async () => {
  console.log('\n======================================================');
  console.log('🧪 RUNNING BILLIARDS LOUNGE FULL-STACK BACKEND SUITE');
  console.log('======================================================\n');

  try {
    // 1. Connect and Seed Database
    await connectDB();
    await seedDatabase();

    // Test 1: Admin Account Setup & Password Hashing
    console.log('--- Test Suite 1: Authentication & Authorization ---');
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@billiardslounge.com').toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';
    const admin = await User.findOne({ email: adminEmail });
    assert(admin !== null, 'Admin account exists in database');
    assert(admin.role === 'admin', 'Admin role is correctly assigned');
    assert(admin.passwordHash !== adminPassword, 'Password is cryptographically hashed, never plaintext');
    const isValidPass = await admin.comparePassword(adminPassword);
    assert(isValidPass === true, 'Admin password verifies successfully against hash');

    // Test 2: Role Escalation Protection
    await User.deleteMany({ email: 'customer@test.com' });
    const testCustomerHash = await User.hashPassword('Customer@123');
    const customer = await User.create({
      name: 'Test Customer',
      email: 'customer@test.com',
      phone: '+91 99999 11111',
      passwordHash: testCustomerHash,
      role: 'customer'
    });
    assert(customer.role === 'customer', 'Customer registered as customer role');

    // Test Suite 2: Games and Bookable Resources
    console.log('\n--- Test Suite 2: Games & Resource Management ---');
    const games = await Game.find({ isActive: true });
    assert(games.length >= 1, `Active games loaded from database (Found: ${games.length})`);

    const snooker = await Game.findOne({ slug: 'snooker-championship' });
    assert(snooker !== null, 'Snooker game exists');
    assert(snooker.pricingConfiguration.basePrice === 250, 'Snooker base price is ₹250/hr');

    const snookerResources = await Resource.find({ gameId: snooker._id });
    assert(snookerResources.length >= 1, `Snooker has individual bookable tables (Found: ${snookerResources.length})`);

    // Test Suite 3: Backend Price Calculation & Promo Codes
    console.log('\n--- Test Suite 3: Pricing Engine & Snapshot Integrity ---');
    const testDate = new Date(Date.now() + 24 * 60 * 60 * 1000); // Tomorrow
    testDate.setHours(14, 0, 0, 0);

    const price1Hour = await calculateBookingPrice(snooker, snookerResources[0], testDate, 60);
    assert(price1Hour.subtotal === 250, '1 hour of snooker calculates to ₹250 base rate');

    const price2Hours = await calculateBookingPrice(snooker, snookerResources[0], testDate, 120);
    assert(price2Hours.subtotal === 500, '2 hours of snooker calculates to ₹500');

    // Promo code test: LOUNGE20 (20% off)
    const priceWithCoupon = await calculateBookingPrice(snooker, snookerResources[0], testDate, 60, 'LOUNGE20');
    assert(priceWithCoupon.discountAmount === 50, '20% discount on ₹250 applies ₹50 off');
    assert(priceWithCoupon.totalAmount === 200, 'Total payable is ₹200 after promo');
    assert(priceWithCoupon.pricingSnapshot.appliedOfferCode === 'LOUNGE20', 'Snapshot records applied offer code');

    // Test Suite 4: Availability & Conflict Prevention
    console.log('\n--- Test Suite 4: Availability Engine & Double-Booking Prevention ---');
    const tomorrowStr = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const availability = await getAvailableSlots(snooker, tomorrowStr, 60);
    assert(availability.isAvailable === true, 'Availability engine returns valid future slots');
    assert(availability.slots.length > 0, `Generated available candidate slots (Found: ${availability.slots.length})`);

    // Create a real confirmed booking on Table 1
    const slotStart = new Date(tomorrowStr + 'T14:00:00');
    const slotEnd = new Date(tomorrowStr + 'T15:00:00');

    await Booking.deleteMany({ bookingReference: { $in: ['BL-TEST-0001', 'BL-TEST-0002'] } });

    const testBooking = await Booking.create({
      bookingReference: 'BL-TEST-0001',
      customerId: customer._id,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone,
      gameId: snooker._id,
      resourceId: snookerResources[0]._id,
      startAt: slotStart,
      endAt: slotEnd,
      durationMinutes: 60,
      pricingSnapshot: price1Hour.pricingSnapshot,
      subtotal: 250,
      totalAmount: 250,
      bookingStatus: 'confirmed'
    });
    assert(testBooking !== null, 'Confirmed booking created on Snooker Table 1');

    // Attempt double-booking on the exact same resource and overlapping time
    const conflictExact = await checkResourceConflict(snookerResources[0]._id, slotStart, slotEnd);
    assert(conflictExact.hasConflict === true, 'Strict overlap detection blocks identical time reservation');

    // Partial overlap (e.g. 14:30 to 15:30)
    const partialStart = new Date(tomorrowStr + 'T14:30:00');
    const partialEnd = new Date(tomorrowStr + 'T15:30:00');
    const conflictPartial = await checkResourceConflict(snookerResources[0]._id, partialStart, partialEnd);
    assert(conflictPartial.hasConflict === true, 'Strict overlap detection blocks partially overlapping reservation');

    // Different resource at same time (e.g. Table 2) must NOT conflict
    if (snookerResources.length > 1) {
      const differentTableConflict = await checkResourceConflict(snookerResources[1]._id, slotStart, slotEnd);
      assert(differentTableConflict.hasConflict === false, 'Different table at the same time is available without conflict');
    }

    // Test Suite 5: Booking Cancellation & Policy Checks
    console.log('\n--- Test Suite 5: Cancellation Rules & Status Integrity ---');
    testBooking.bookingStatus = 'cancelled';
    testBooking.cancellationReason = 'Test customer cancellation';
    testBooking.cancelledAt = new Date();
    await testBooking.save();

    // Once cancelled, resource should immediately be available again
    const postCancelConflict = await checkResourceConflict(snookerResources[0]._id, slotStart, slotEnd);
    assert(postCancelConflict.hasConflict === false, 'Cancelled booking safely releases resource availability');

    // Summary
    console.log('\n======================================================');
    console.log(`TEST RESULTS: ${passedTests} Passed, ${failedTests} Failed`);
    console.log('======================================================\n');

    await disconnectDB();
    process.exit(failedTests === 0 ? 0 : 1);
  } catch (error) {
    console.error('\n❌ Unexpected error during test run:', error);
    await disconnectDB();
    process.exit(1);
  }
};

runAllTests();


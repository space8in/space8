const BusinessHours = require('../models/BusinessHours');
const AvailabilityException = require('../models/AvailabilityException');
const Resource = require('../models/Resource');
const Booking = require('../models/Booking');
const SiteSettings = require('../models/SiteSettings');

/**
 * Checks whether a specific resource has a conflict for [startAt, endAt)
 * Returns { hasConflict: boolean, reason?: string, conflictingBooking?: Object }
 */
const checkResourceConflict = async (resourceId, startAt, endAt, excludeBookingId = null) => {
  const resource = await Resource.findById(resourceId);
  if (!resource) {
    return { hasConflict: true, reason: 'Selected table or resource does not exist.' };
  }

  if (!resource.isActive) {
    return { hasConflict: true, reason: `${resource.name} is currently inactive.` };
  }

  // Check maintenance periods on resource
  if (resource.maintenancePeriods && resource.maintenancePeriods.length > 0) {
    for (const period of resource.maintenancePeriods) {
      if (startAt < period.endAt && endAt > period.startAt) {
        return {
          hasConflict: true,
          reason: `${resource.name} is scheduled for maintenance during this time: ${period.reason || 'Maintenance'}`
        };
      }
    }
  }

  // Check existing confirmed and pending bookings
  const query = {
    resourceId,
    bookingStatus: { $in: ['confirmed', 'pending'] },
    startAt: { $lt: endAt },
    endAt: { $gt: startAt }
  };

  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  const conflictingBooking = await Booking.findOne(query);
  if (conflictingBooking) {
    return {
      hasConflict: true,
      reason: `${resource.name} is already reserved for this time slot.`,
      conflictingBooking
    };
  }

  return { hasConflict: false };
};

/**
 * Generates available slots for a given game, date (YYYY-MM-DD), durationMinutes, and optional resourceId
 */
const getAvailableSlots = async (game, dateString, durationMinutes, specificResourceId = null, excludeBookingId = null) => {
  const settings = (await SiteSettings.findOne()) || {};
  const bufferMinutes = settings.bookingSettings?.bufferTimeMinutes || 0;

  // Parse the date (assume local time zone e.g. Asia/Kolkata or user's local date YYYY-MM-DD)
  const [year, month, day] = dateString.split('-').map(Number);
  const targetDate = new Date(year, month - 1, day);
  const dayOfWeek = targetDate.getDay();

  // 1. Check Exceptions / Holidays for this date
  const exception = await AvailabilityException.findOne({ date: dateString });
  if (exception && exception.isClosed) {
    return {
      isAvailable: false,
      reason: `Closed on ${dateString}: ${exception.reason}`,
      slots: [],
      resources: []
    };
  }

  // 2. Check Standard Business Hours for this day of week
  let hours = await BusinessHours.findOne({ dayOfWeek });
  if (!hours) {
    // Default fallback hours: 10:00 to 23:30, open
    hours = {
      isClosed: false,
      openingTime: '10:00',
      closingTime: '23:30',
      breakPeriods: []
    };
  }

  if (hours.isClosed) {
    return {
      isAvailable: false,
      reason: `We are closed on ${hours.dayName || 'this day'}.`,
      slots: [],
      resources: []
    };
  }

  // Determine effective opening and closing times
  let openTimeStr = exception?.specialOpenTime || hours.openingTime || '10:00';
  let closeTimeStr = exception?.specialCloseTime || hours.closingTime || '23:30';

  const [openHour, openMin] = openTimeStr.split(':').map(Number);
  const [closeHour, closeMin] = closeTimeStr.split(':').map(Number);

  const dayStartTime = new Date(year, month - 1, day, openHour, openMin, 0, 0);
  const dayEndTime = new Date(year, month - 1, day, closeHour, closeMin, 0, 0);
  if (dayEndTime <= dayStartTime) {
    dayEndTime.setDate(dayEndTime.getDate() + 1);
  }

  // 3. Find active resources for this game
  let resourceQuery = { gameId: game._id, isActive: true };
  if (specificResourceId) {
    resourceQuery._id = specificResourceId;
  }
  const resources = await Resource.find(resourceQuery);

  if (resources.length === 0) {
    return {
      isAvailable: false,
      reason: 'No active tables or stations available for this game.',
      slots: [],
      allSlots: [],
      bookedPeriods: [],
      resources: []
    };
  }

  // 4. Fetch all bookings for these resources on this day
  const bookingQuery = {
    resourceId: { $in: resources.map(r => r._id) },
    bookingStatus: { $in: ['confirmed', 'pending'] },
    startAt: { $lt: dayEndTime },
    endAt: { $gt: new Date(dayStartTime.getTime() - bufferMinutes * 60 * 1000) }
  };
  if (excludeBookingId) {
    bookingQuery._id = { $ne: excludeBookingId };
  }
  const existingBookings = await Booking.find(bookingQuery).sort({ startAt: 1 });

  const resourceMap = new Map(resources.map((r) => [r._id.toString(), r.name]));
  const formatHHMM = (dt) =>
    `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;

  const bookedPeriods = existingBookings.map((b) => ({
    resourceId: b.resourceId,
    resourceName: resourceMap.get(b.resourceId.toString()) || 'Table',
    startTime: formatHHMM(new Date(b.startAt)),
    endTime: formatHHMM(new Date(b.endAt)),
    bookingStatus: b.bookingStatus
  }));

  // 5. Generate candidate time intervals based on game.bookingIncrement (default 30 mins)
  const incrementMinutes = game.bookingIncrement || 30;
  const slotCandidates = [];
  const allSlotCandidates = [];
  const now = new Date();
  const minNoticeMinutes = Number(settings.bookingSettings?.minimumNoticeMinutes || 0);
  const earliestAllowedStart = new Date(now.getTime() + minNoticeMinutes * 60 * 1000);

  let currentSlotStart = new Date(dayStartTime.getTime());

  while (true) {
    const currentSlotEnd = new Date(currentSlotStart.getTime() + durationMinutes * 60 * 1000);

    // If slot extends past closing time, stop
    if (currentSlotEnd > dayEndTime) {
      break;
    }

    // Skip slots in the past or within minimum notice
    if (currentSlotStart <= earliestAllowedStart) {
      currentSlotStart = new Date(currentSlotStart.getTime() + incrementMinutes * 60 * 1000);
      continue;
    }

    // Check if slot overlaps with any break period
    let overlapsBreak = false;
    if (hours.breakPeriods && hours.breakPeriods.length > 0) {
      for (const bp of hours.breakPeriods) {
        const [bStartH, bStartM] = bp.start.split(':').map(Number);
        const [bEndH, bEndM] = bp.end.split(':').map(Number);
        const breakStart = new Date(year, month - 1, day, bStartH, bStartM, 0, 0);
        const breakEnd = new Date(year, month - 1, day, bEndH, bEndM, 0, 0);

        if (currentSlotStart < breakEnd && currentSlotEnd > breakStart) {
          overlapsBreak = true;
          break;
        }
      }
    }

    if (!overlapsBreak) {
      // Find which resources are free for this slot
      const availableResourcesForSlot = [];

      for (const res of resources) {
        // Check maintenance on resource
        let inMaintenance = false;
        if (res.maintenancePeriods && res.maintenancePeriods.length > 0) {
          for (const m of res.maintenancePeriods) {
            if (currentSlotStart < m.endAt && currentSlotEnd > m.startAt) {
              inMaintenance = true;
              break;
            }
          }
        }

        if (inMaintenance) continue;

        // Check bookings for this resource
        const hasBookingConflict = existingBookings.some(b => {
          if (b.resourceId.toString() !== res._id.toString()) return false;
          // Apply buffer time if configured
          const effectiveEnd = new Date(b.endAt.getTime() + bufferMinutes * 60 * 1000);
          return currentSlotStart < effectiveEnd && currentSlotEnd > b.startAt;
        });

        if (!hasBookingConflict) {
          availableResourcesForSlot.push({
            _id: res._id,
            name: res.name,
            resourceCode: res.resourceCode,
            capacity: res.capacity
          });
        }
      }

      // Format time string HH:mm
      const hoursStr = String(currentSlotStart.getHours()).padStart(2, '0');
      const minsStr = String(currentSlotStart.getMinutes()).padStart(2, '0');
      const endHoursStr = String(currentSlotEnd.getHours()).padStart(2, '0');
      const endMinsStr = String(currentSlotEnd.getMinutes()).padStart(2, '0');

      const slotEntry = {
        time: `${hoursStr}:${minsStr}`,
        endTime: `${endHoursStr}:${endMinsStr}`,
        startAt: currentSlotStart.toISOString(),
        endAt: currentSlotEnd.toISOString(),
        isAvailable: availableResourcesForSlot.length > 0,
        isBooked: availableResourcesForSlot.length === 0,
        availableCount: availableResourcesForSlot.length,
        availableResources: availableResourcesForSlot
      };

      allSlotCandidates.push(slotEntry);

      if (availableResourcesForSlot.length > 0) {
        slotCandidates.push(slotEntry);
      }
    }

    // Step forward by increment
    currentSlotStart = new Date(currentSlotStart.getTime() + incrementMinutes * 60 * 1000);
  }

  let unavailableReason = null;
  if (allSlotCandidates.length === 0) {
    unavailableReason =
      now >= dayStartTime
        ? `No ${durationMinutes}-minute slots remaining today before closing (${closeTimeStr}). Try a shorter duration or choose tomorrow.`
        : `No ${durationMinutes}-minute slots fit within operating hours (${openTimeStr} – ${closeTimeStr}).`;
  } else if (slotCandidates.length === 0) {
    unavailableReason = 'All remaining time slots for this date are already booked.';
  }

  return {
    isAvailable: slotCandidates.length > 0,
    reason: unavailableReason,
    date: dateString,
    durationMinutes,
    openingTime: openTimeStr,
    closingTime: closeTimeStr,
    slots: slotCandidates,
    allSlots: allSlotCandidates,
    bookedPeriods,
    resources: resources.map(r => ({
      _id: r._id,
      name: r.name,
      resourceCode: r.resourceCode,
      capacity: r.capacity
    }))
  };
};

module.exports = {
  checkResourceConflict,
  getAvailableSlots
};


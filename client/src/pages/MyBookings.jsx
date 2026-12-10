import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  getMyBookings,
  getBookingByIdentifier,
  lookupBookingsByPhone,
  cancelBooking,
  rescheduleBooking,
  getAvailability
} from '../services/bookingService';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useSessionTimer } from '../context/SessionTimerContext';
import LatestBookingCard from '../components/booking/LatestBookingCard';
import { getGuestBookingRefs, saveGuestBookingRef } from '../utils/guestBookingsStorage';
import {
  CalendarCheck,
  Clock,
  XCircle,
  Eye,
  AlertTriangle,
  AlertCircle,
  ShieldCheck,
  Calendar,
  Edit3,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Search
} from 'lucide-react';
import toast from 'react-hot-toast';

const ONE_HOUR_MS = 1 * 60 * 60 * 1000;

const formatSlotDisplayTime = (time24) => {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
};

const toLocalDateInput = (dateObj) => {
  const d = new Date(dateObj);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const MyBookings = () => {
  const { isAuthenticated } = useAuth();
  const { currencySymbol, settings } = useSettings();
  const { latestBooking, refreshSessions } = useSessionTimer();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('upcoming'); // 'upcoming', 'completed', 'cancelled', 'all'
  const [expandedId, setExpandedId] = useState(null);
  const [lookupCode, setLookupCode] = useState('');
  const [lookupMode, setLookupMode] = useState('phone'); // 'phone' | 'order'
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupName, setLookupName] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  // Cancellation Modal State
  const [cancellingBooking, setCancellingBooking] = useState(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Reschedule / Change Slot Modal State
  const [reschedulingBooking, setReschedulingBooking] = useState(null);
  const [newDate, setNewDate] = useState('');
  const [newResourceId, setNewResourceId] = useState('auto');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [availableResources, setAvailableResources] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState(null);
  const [selectedNewSlot, setSelectedNewSlot] = useState(null);
  const [submittingReschedule, setSubmittingReschedule] = useState(false);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      let merged = [];

      if (isAuthenticated) {
        // Logged-in members see only their own bookings (never stale localStorage bookings from other users)
        const res = await getMyBookings();
        if (res.success && Array.isArray(res.data)) {
          merged = res.data;
        }
      } else {
        const guestRefs = getGuestBookingRefs();
        if (guestRefs.length > 0) {
          const guestResults = await Promise.all(
            guestRefs.map((ref) => getBookingByIdentifier(ref).catch(() => null))
          );
          merged = guestResults
            .filter((r) => r?.success && r.data && !r.data.customerId)
            .map((r) => r.data);
        }
      }

      merged.sort((a, b) => new Date(b.startAt) - new Date(a.startAt));
      setBookings(merged);
    } catch (err) {
      toast.error('Failed to retrieve bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [isAuthenticated]);

  const handleTrackByOrderId = async (e) => {
    e.preventDefault();
    setLookingUp(true);
    try {
      if (lookupMode === 'phone') {
        if (!lookupPhone.trim() || !lookupName.trim()) {
          toast.error('Enter both your mobile number and booked full name.');
          setLookingUp(false);
          return;
        }
        const res = await lookupBookingsByPhone(lookupPhone.trim(), lookupName.trim());
        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          res.data.forEach((b) => {
            if (!b.customerId && b.bookingReference) {
              saveGuestBookingRef(b.bookingReference);
            }
          });
          setBookings((prev) => {
            const seen = new Set(prev.map((item) => item._id));
            const combined = [...prev];
            res.data.forEach((item) => {
              if (!seen.has(item._id)) {
                combined.push(item);
              }
            });
            combined.sort((a, b) => new Date(b.startAt) - new Date(a.startAt));
            return combined;
          });
          toast.success(`Found ${res.data.length} reservation(s) for this phone!`);
        } else {
          toast.error('No matching bookings found for this phone and name.');
        }
      } else {
        const clean = lookupCode.trim().toUpperCase();
        if (!clean) return;
        const res = await getBookingByIdentifier(clean);
        if (res.success && res.data) {
          if (!res.data.customerId) {
            saveGuestBookingRef(res.data.bookingReference);
          }
          setLookupCode('');
          await fetchBookings();
          refreshSessions();
          toast.success(`Loaded booking ${res.data.orderId || res.data.bookingReference}`);
        } else {
          toast.error('Booking not found.');
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Booking not found or access denied.');
    } finally {
      setLookingUp(false);
    }
  };

  // Fetch available slots whenever rescheduling modal date/resource changes
  useEffect(() => {
    if (!reschedulingBooking || !newDate) return;

    const gameId = reschedulingBooking.gameId?._id || reschedulingBooking.gameId;
    if (!gameId) return;

    const loadSlots = async () => {
      setLoadingSlots(true);
      setSlotError(null);
      setSelectedNewSlot(null);
      try {
        const res = await getAvailability(
          gameId,
          newDate,
          reschedulingBooking.durationMinutes || 60,
          newResourceId === 'auto' ? null : newResourceId,
          reschedulingBooking._id
        );
        if (res.success) {
          const allList = res.data.allSlots || res.data.slots || [];
          if (allList.length === 0 && !res.data.isAvailable) {
            setSlotError(res.data.reason || 'No slots available for this date.');
            setAvailableSlots([]);
          } else {
            setAvailableSlots(allList);
          }
          if (res.data.resources) {
            setAvailableResources(res.data.resources);
          }
        }
      } catch (err) {
        setSlotError(err.response?.data?.message || 'Unable to load available time slots.');
        setAvailableSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    };

    loadSlots();
  }, [reschedulingBooking, newDate, newResourceId]);

  const openRescheduleModal = (booking) => {
    const startDate = new Date(booking.startAt);
    const todayStr = toLocalDateInput(new Date());
    const bookingDateStr = toLocalDateInput(startDate);
    setReschedulingBooking(booking);
    setNewDate(bookingDateStr >= todayStr ? bookingDateStr : todayStr);
    setNewResourceId('auto');
    setSelectedNewSlot(null);
    setSlotError(null);
  };

  const handleConfirmReschedule = async () => {
    if (!reschedulingBooking || !selectedNewSlot) return;
    setSubmittingReschedule(true);
    try {
      const res = await rescheduleBooking(reschedulingBooking._id, {
        date: newDate,
        time: selectedNewSlot.time,
        resourceId: newResourceId,
        bookingReference: reschedulingBooking.bookingReference,
        customerPhone: reschedulingBooking.customerPhone
      });
      if (res.success) {
        toast.success('Your booking slot has been updated!');
        setReschedulingBooking(null);
        setSelectedNewSlot(null);
        await fetchBookings();
        refreshSessions();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change booking slot.');
    } finally {
      setSubmittingReschedule(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingBooking) return;
    setSubmittingCancel(true);
    try {
      const res = await cancelBooking(cancellingBooking._id, cancellationReason, {
        bookingReference: cancellingBooking.bookingReference,
        customerPhone: cancellingBooking.customerPhone
      });
      if (res.success) {
        toast.success('Booking cancelled. Resource released.');
        setCancellingBooking(null);
        setCancellationReason('');
        fetchBookings();
        refreshSessions();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel booking.');
    } finally {
      setSubmittingCancel(false);
    }
  };

  const now = new Date();
  const todayStr = toLocalDateInput(now);
  const maxDays =
    reschedulingBooking?.gameId?.advanceBookingDays ||
    settings?.bookingSettings?.maxAdvanceDays ||
    14;
  const maxDateStr = toLocalDateInput(new Date(now.getTime() + maxDays * 24 * 60 * 60 * 1000));

  const filteredBookings = bookings.filter((b) => {
    const startDt = new Date(b.startAt);
    const endDt = new Date(b.endAt || startDt.getTime() + (b.durationMinutes || 60) * 60000);
    if (activeTab === 'upcoming') {
      return endDt > now && ['confirmed', 'pending', 'in_progress'].includes(b.bookingStatus);
    } else if (activeTab === 'completed') {
      return b.bookingStatus === 'completed' || (endDt <= now && b.bookingStatus === 'confirmed');
    } else if (activeTab === 'cancelled') {
      return b.bookingStatus === 'cancelled';
    }
    return true;
  });

  return (
    <div className="my-bookings-page py-12">
      <div className="container">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <div>
            <span className="badge badge-gold mb-1">
              {isAuthenticated ? 'Customer Dashboard' : 'Your Reservations'}
            </span>
            <h1 className="text-3xl font-serif">My Lounge Reservations</h1>
          </div>
          <Link to="/book" className="btn btn-primary btn-sm flex items-center gap-1">
            <CalendarCheck size={16} />
            <span>Book New Session</span>
          </Link>
        </div>

        {/* Guest Phone / Order ID Lookup Bar (hidden duplicate lookup for unauthenticated guests, or quick Order ID check) */}
        {!isAuthenticated && (
          <form
            onSubmit={handleTrackByOrderId}
            className="card mb-6 p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLookupMode('phone')}
                  className={`btn btn-sm ${lookupMode === 'phone' ? 'btn-primary' : 'btn-outline'}`}
                >
                  Find by Phone
                </button>
                <button
                  type="button"
                  onClick={() => setLookupMode('order')}
                  className={`btn btn-sm ${lookupMode === 'order' ? 'btn-primary' : 'btn-outline'}`}
                >
                  Find by Order ID
                </button>
              </div>
              <Link to="/login" className="btn btn-gold btn-sm">
                Sign In
              </Link>
            </div>

            {lookupMode === 'phone' ? (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-1 min-w-0" style={{ minWidth: '180px' }}>
                  <Search size={16} className="text-burgundy flex-shrink-0" />
                  <input
                    type="tel"
                    placeholder="Mobile Number (e.g. 9876543210)"
                    value={lookupPhone}
                    onChange={(e) => setLookupPhone(e.target.value)}
                    className="form-control"
                    style={{ flex: 1 }}
                  />
                </div>
                <input
                  type="text"
                  placeholder="Booked Full Name"
                  value={lookupName}
                  onChange={(e) => setLookupName(e.target.value)}
                  className="form-control flex-1"
                  style={{ minWidth: '160px' }}
                />
                <button
                  type="submit"
                  disabled={lookingUp || !lookupPhone.trim() || !lookupName.trim()}
                  className="btn btn-outline btn-sm"
                >
                  {lookingUp ? 'Searching...' : 'Get My Bookings'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Search size={16} className="text-burgundy flex-shrink-0" />
                  <input
                    type="text"
                    placeholder="Find booking by Order ID (e.g. ORD-...) or Reference (BL-...)"
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value)}
                    className="form-control"
                    style={{ flex: 1 }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookingUp || !lookupCode.trim()}
                  className="btn btn-outline btn-sm"
                >
                  {lookingUp ? 'Searching...' : 'Find Booking'}
                </button>
              </div>
            )}
          </form>
        )}

        {/* Latest Reservation Details & Live Session Status */}
        {(latestBooking || bookings[0]) && (
          <LatestBookingCard
            booking={latestBooking || bookings[0]}
            onSessionUpdated={fetchBookings}
          />
        )}

        {/* Tab Filters */}
        <div className="card mb-6 p-2 bg-secondary flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`btn btn-sm ${activeTab === 'upcoming' ? 'btn-gold' : 'btn-outline'}`}
          >
            Upcoming (
            {bookings.filter(b => new Date(b.endAt || b.startAt) > now && ['confirmed', 'pending', 'in_progress'].includes(b.bookingStatus)).length}
            )
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={`btn btn-sm ${activeTab === 'completed' ? 'btn-gold' : 'btn-outline'}`}
          >
            Past &amp; Completed (
            {bookings.filter(b => b.bookingStatus === 'completed' || (new Date(b.endAt || b.startAt) <= now && b.bookingStatus === 'confirmed')).length}
            )
          </button>
          <button
            onClick={() => setActiveTab('cancelled')}
            className={`btn btn-sm ${activeTab === 'cancelled' ? 'btn-gold' : 'btn-outline'}`}
          >
            Cancelled ({bookings.filter(b => b.bookingStatus === 'cancelled').length})
          </button>
          <button
            onClick={() => setActiveTab('all')}
            className={`btn btn-sm ${activeTab === 'all' ? 'btn-gold' : 'btn-outline'}`}
          >
            All ({bookings.length})
          </button>
        </div>

        {/* Bookings List */}
        {loading ? (
          <div className="flex flex-col gap-3">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="my-booking-compact animate-pulse" style={{ height: '82px' }} />
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="card text-center py-14">
            <Calendar size={40} className="text-burgundy mx-auto mb-3 opacity-60" />
            <h3 className="text-xl font-bold font-serif mb-1">No {activeTab} Bookings</h3>
            <p className="text-secondary text-sm mb-5">
              Make a reservation to see your Order ID and slot details here.
            </p>
            <Link to="/book" className="reserve-pill-cta mx-auto">
              <span>Start a booking</span>
              <span className="reserve-pill-arrow">
                <ArrowRight size={18} />
              </span>
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredBookings.map((b, idx) => {
              const start = new Date(b.startAt);
              const end = new Date(b.endAt);
              const msUntilStart = start.getTime() - now.getTime();
              const isUpcomingConfirmed = end > now && ['confirmed', 'pending', 'in_progress'].includes(b.bookingStatus);
              const canManageRecord =
                isAuthenticated || (!b.customerId && Boolean(b.bookingReference && b.customerPhone));
              const isEligibleToChangeSlot =
                canManageRecord &&
                isUpcomingConfirmed &&
                b.sessionStatus !== 'in_progress' &&
                msUntilStart > ONE_HOUR_MS;
              const isEligibleToCancel =
                canManageRecord &&
                isUpcomingConfirmed &&
                msUntilStart > ONE_HOUR_MS;
              const isExpanded = expandedId === b._id || (expandedId === null && idx === 0);

              const statusBadgeClass =
                b.bookingStatus === 'confirmed'
                  ? 'badge-success'
                  : b.bookingStatus === 'cancelled'
                  ? 'badge-danger'
                  : 'badge-warning';

              return (
                <div key={b._id} className="my-booking-compact">
                  {/* Compact Summary Row (Video 0:00 & 1:39 style) */}
                  <div
                    className="flex items-center justify-between gap-3 cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? '__none__' : b._id)}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {b.gameId?.coverImage && (
                        <img
                          src={b.gameId.coverImage}
                          alt=""
                          className="w-12 h-12 rounded-md object-cover border border-color flex-shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-serif font-extrabold text-base text-main uppercase truncate">
                            {b.gameId?.name || 'Lounge Activity'}
                          </h4>
                          <span className={`badge ${statusBadgeClass}`} style={{ fontSize: '0.62rem', padding: '0.12rem 0.48rem' }}>
                            {b.bookingStatus}
                          </span>
                        </div>
                        <p className="text-xs text-secondary truncate mt-0.5">
                          {start.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} •{' '}
                          {start.toLocaleTimeString('en-IN', { timeStyle: 'short' })}
                          <span className="font-mono text-gold font-bold ml-2">
                            {b.orderId || b.bookingReference}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className="text-right">
                        <p className="font-serif font-bold text-base text-burgundy">
                          {currencySymbol}{b.totalAmount}
                        </p>
                        <span className="text-xxs text-muted block">
                          {b.paymentStatus === 'paid'
                            ? 'Paid'
                            : b.paymentStatus === 'refunded'
                            ? 'Refunded'
                            : 'Pay after play'}
                        </span>
                      </div>
                      {isExpanded ? (
                        <ChevronUp size={18} className="text-muted" />
                      ) : (
                        <ChevronDown size={18} className="text-muted" />
                      )}
                    </div>
                  </div>

                  {/* Expanded Details & Actions */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-color flex flex-col gap-2.5">
                      <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                        <div>
                          <span className="text-muted">Order ID: </span>
                          <span className="font-mono font-bold text-burgundy">
                            {b.orderId || b.bookingReference}
                          </span>
                          {b.orderId && (
                            <span className="text-muted font-mono ml-2">({b.bookingReference})</span>
                          )}
                        </div>
                        <div>
                          <span className="text-muted">Table: </span>
                          <span className="font-bold text-main">
                            {b.resourceId?.name || 'Assigned'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-secondary flex-wrap">
                        <span className="flex items-center gap-1">
                          <Clock size={13} className="text-gold" />
                          {start.toLocaleTimeString('en-IN', { timeStyle: 'short' })} – {end.toLocaleTimeString('en-IN', { timeStyle: 'short' })} ({b.durationMinutes}m)
                        </span>
                        <span className="badge badge-gold" style={{ fontSize: '0.65rem' }}>
                          {b.paymentStatus === 'paid'
                            ? `Paid (${b.paymentMode?.toUpperCase() || 'Desk'})`
                            : b.paymentStatus === 'refunded'
                            ? `Refunded ${currencySymbol}${b.refundAmount || b.totalAmount}`
                            : 'Pay After Play (Cash / UPI)'}
                        </span>
                      </div>

                      {isUpcomingConfirmed && !isEligibleToChangeSlot && (
                        <p className="text-xs text-warning flex items-center gap-1">
                          <Clock size={12} />
                          <span>
                            {!canManageRecord
                              ? 'Sign in to cancel or reschedule this booking.'
                              : 'Slot changes & cancellations lock within 1 hour of start time.'}
                          </span>
                        </p>
                      )}

                      {b.bookingStatus === 'cancelled' && b.cancellationReason && (
                        <p className="text-xs text-danger">
                          Reason: {b.cancellationReason}
                        </p>
                      )}

                      {b.paymentStatus === 'refunded' && (
                        <p className="text-xs text-success font-bold">
                          Refunded: {currencySymbol}{b.refundAmount || b.totalAmount}
                          {b.refundMode ? ` via ${b.refundMode.toUpperCase()}` : ''}
                        </p>
                      )}

                      <div className="flex items-center gap-2 flex-wrap pt-1">
                        <Link
                          to={`/booking-confirmation/${b.bookingReference}`}
                          className="btn btn-outline btn-xs rounded-full flex items-center gap-1"
                        >
                          <Eye size={13} />
                          <span>Ticket</span>
                        </Link>

                        {isEligibleToChangeSlot && (
                          <button
                            onClick={() => openRescheduleModal(b)}
                            className="btn btn-gold btn-xs rounded-full flex items-center gap-1 font-bold"
                            title="Change slot (allowed more than 2 hours before start time)"
                          >
                            <Edit3 size={13} />
                            <span>Change Slot</span>
                          </button>
                        )}

                        {isEligibleToCancel && (
                          <button
                            onClick={() => setCancellingBooking(b)}
                            className="btn btn-danger btn-xs rounded-full flex items-center gap-1"
                          >
                            <XCircle size={13} />
                            <span>Cancel</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Change Slot / Reschedule Modal */}
        {reschedulingBooking &&
          typeof document !== 'undefined' &&
          createPortal(
            <div className="modal-overlay" onClick={() => !submittingReschedule && setReschedulingBooking(null)}>
              <div className="modal-content" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3 className="font-serif font-bold text-lg text-gold flex items-center gap-2">
                    <Edit3 size={18} />
                    <span>Change Booking Slot</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setReschedulingBooking(null)}
                    className="btn btn-outline btn-sm"
                  >
                    ✕
                  </button>
                </div>

                <div className="modal-body">
                  {/* Current Slot Info */}
                  <div className="p-3 bg-secondary rounded-lg border border-color mb-4 text-xs">
                    <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
                      <span className="font-mono font-bold text-gold">
                        Ref: {reschedulingBooking.bookingReference}
                      </span>
                      <span className="badge badge-gold" style={{ fontSize: '0.68rem' }}>
                        {reschedulingBooking.durationMinutes} Mins
                      </span>
                    </div>
                    <p className="font-bold text-sm text-main">
                      {reschedulingBooking.gameId?.name} — {reschedulingBooking.resourceId?.name}
                    </p>
                    <p className="text-muted mt-0.5">
                      Current Time:{' '}
                      <strong className="text-secondary">
                        {new Date(reschedulingBooking.startAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })}
                      </strong>
                    </p>
                  </div>

                  <div className="p-2.5 bg-deep-bg rounded border border-color text-xs text-secondary mb-4 flex items-center gap-2">
                    <ShieldCheck size={16} className="text-gold flex-shrink-0" />
                    <span>
                      Slot Policy: Available more than 1 hour before your scheduled start time.
                    </span>
                  </div>

                  {/* Date & Table Pickers */}
                  <div className="grid grid-cols-1 md-grid-cols-2 gap-3 mb-4">
                    <div className="form-group mb-0">
                      <label className="form-label text-xs font-bold">New Booking Date</label>
                      <input
                        type="date"
                        min={todayStr}
                        max={maxDateStr}
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="form-control text-sm"
                      />
                    </div>

                    <div className="form-group mb-0">
                      <label className="form-label text-xs font-bold">Table / Station Preference</label>
                      <select
                        value={newResourceId}
                        onChange={(e) => setNewResourceId(e.target.value)}
                        className="form-select text-sm"
                      >
                        <option value="auto">⚡ Auto-Assign Best Available Table</option>
                        {availableResources.map((r) => (
                          <option key={r._id} value={r._id}>
                            {r.name} ({r.resourceCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Available Slots Grid */}
                  <div>
                    <label className="form-label text-xs font-bold mb-2">
                      Select New Available Time ({newDate})
                    </label>
                    {loadingSlots ? (
                      <div className="text-center py-8 text-xs text-muted">
                        Checking live table availability...
                      </div>
                    ) : slotError ? (
                      <div className="p-4 text-center bg-secondary rounded-lg border border-color">
                        <AlertCircle size={22} className="text-warning mx-auto mb-1" />
                        <p className="text-xs font-bold text-main">{slotError}</p>
                      </div>
                    ) : availableSlots.length === 0 ? (
                      <div className="p-4 text-center bg-secondary rounded-lg border border-color">
                        <p className="text-xs text-secondary">
                          No open slots found for this date/table. Try another date.
                        </p>
                      </div>
                    ) : (
                      <div className="time-slots-grid">
                        {availableSlots.map((slot) => {
                          const isBooked = slot.isBooked || slot.isAvailable === false;
                          const isSelected = !isBooked && selectedNewSlot?.time === slot.time;
                          return (
                            <button
                              key={slot.time}
                              type="button"
                              disabled={isBooked}
                              onClick={() => {
                                if (isBooked) return;
                                setSelectedNewSlot(slot);
                              }}
                              className={`time-slot-pill ${isBooked ? 'booked' : isSelected ? 'selected' : ''}`}
                            >
                              <span className="slot-time-text">{formatSlotDisplayTime(slot.time)}</span>
                              <span className="slot-range-sub">to {formatSlotDisplayTime(slot.endTime)}</span>
                              {isBooked ? (
                                <span className="slot-booked-text">Booked</span>
                              ) : (
                                <span className="slot-capacity-text">
                                  {slot.availableCount} free
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {selectedNewSlot && (
                      <div className="mt-3 p-2.5 rounded bg-secondary border border-gold text-xs flex items-center justify-between">
                        <span className="text-secondary">New Selected Time:</span>
                        <strong className="text-gold">
                          {newDate} • {formatSlotDisplayTime(selectedNewSlot.time)} – {formatSlotDisplayTime(selectedNewSlot.endTime)}
                        </strong>
                      </div>
                    )}
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    onClick={() => setReschedulingBooking(null)}
                    className="btn btn-outline btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submittingReschedule || !selectedNewSlot}
                    onClick={handleConfirmReschedule}
                    className="btn btn-gold btn-sm font-bold"
                  >
                    {submittingReschedule ? 'Updating Slot...' : 'Confirm Slot Change'}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* Cancellation Modal */}
        {cancellingBooking &&
          typeof document !== 'undefined' &&
          createPortal(
            <div className="modal-overlay" onClick={() => !submittingCancel && setCancellingBooking(null)}>
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3 className="font-serif font-bold text-lg text-danger flex items-center gap-2">
                    <AlertTriangle size={20} />
                    <span>Cancel Reservation</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCancellingBooking(null)}
                    className="btn btn-outline btn-sm"
                  >
                    ✕
                  </button>
                </div>

                <div className="modal-body">
                  <p className="text-sm text-secondary mb-3">
                    Are you sure you wish to cancel reservation{' '}
                    <strong className="text-gold">{cancellingBooking.bookingReference}</strong> for{' '}
                    {cancellingBooking.gameId?.name}?
                  </p>

                  <div className="p-3 bg-secondary rounded border border-color text-xs text-muted mb-4">
                    <ShieldCheck size={16} className="text-gold inline mr-1" />
                    <span>Cancellation Policy: Allowed up to 1 hour before the start time. Cancelled slots immediately release table availability.</span>
                    {cancellingBooking.paymentStatus === 'paid' && (
                      <span className="block text-gold mt-1 font-semibold">
                        Paid amount ({currencySymbol}{cancellingBooking.amountReceived || cancellingBooking.totalAmount}) will be eligible for refund by the lounge desk.
                      </span>
                    )}
                  </div>

                  <div className="form-group mb-0">
                    <label className="form-label">Reason for Cancellation (Optional)</label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Schedule conflict, travel delay..."
                      value={cancellationReason}
                      onChange={(e) => setCancellationReason(e.target.value)}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    onClick={() => setCancellingBooking(null)}
                    className="btn btn-outline btn-sm"
                  >
                    Keep Reservation
                  </button>
                  <button
                    type="button"
                    disabled={submittingCancel}
                    onClick={handleConfirmCancel}
                    className="btn btn-danger btn-sm"
                  >
                    {submittingCancel ? 'Cancelling...' : 'Confirm Cancellation'}
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>
    </div>
  );
};

export default MyBookings;

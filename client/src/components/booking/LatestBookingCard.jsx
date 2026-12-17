import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useSessionTimer } from '../../context/SessionTimerContext';
import { formatVenueDate, formatVenueTime } from '../../utils/venueDate';
import {
  CalendarCheck,
  Clock,
  Layers,
  User,
  Phone,
  Ticket,
  Play,
  PlusCircle,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const LatestBookingCard = ({ booking, isAdminView = false, onSessionUpdated }) => {
  const { user, isStaff } = useAuth();
  const { currencySymbol } = useSettings();
  const { handleStartSession, handleExtendSession, handleCompleteSession } = useSessionTimer();
  const [collapsed, setCollapsed] = useState(false);
  const [now, setNow] = useState(new Date().getTime());

  // Update timer every second only in Admin / Staff desk view
  useEffect(() => {
    if (!isAdminView) return undefined;
    const timer = setInterval(() => setNow(new Date().getTime()), 1000);
    return () => clearInterval(timer);
  }, [isAdminView]);

  if (!booking) return null;

  const startDate = booking.actualStartTime ? new Date(booking.actualStartTime) : new Date(booking.startAt);
  const scheduledStart = new Date(booking.startAt);
  const scheduledEnd = new Date(booking.endAt);
  const totalDuration = (booking.durationMinutes || 60) + (booking.extraMinutes || 0);

  // Calculate session end time
  let endMs;
  if (booking.sessionEndTime) {
    endMs = new Date(booking.sessionEndTime).getTime();
  } else {
    endMs = startDate.getTime() + totalDuration * 60 * 1000;
  }

  const isCancelled = booking.bookingStatus === 'cancelled';
  const isClosedByStatus = booking.bookingStatus === 'completed' || booking.sessionStatus === 'completed';
  // Play countdown ONLY starts once Staff or Admin starts the session
  const hasStarted = booking.sessionStatus === 'in_progress';
  const diffMs = endMs - now;
  const isTimeClosed = !isCancelled && (isClosedByStatus || (hasStarted && diffMs <= 0));

  // Format remaining time (stops cleanly at 00:00 once closed — no overdue counting)
  const remainingTotalSeconds = isTimeClosed ? 0 : Math.max(0, Math.floor(diffMs / 1000));
  const remainingMins = Math.floor(remainingTotalSeconds / 60);
  const remainingSecs = remainingTotalSeconds % 60;

  const statusClass =
    booking.bookingStatus === 'confirmed'
      ? 'badge-success'
      : booking.bookingStatus === 'completed'
      ? 'badge-gold'
      : booking.bookingStatus === 'cancelled'
      ? 'badge-danger'
      : 'badge-warning';

  return (
    <div
      className="card mb-8 border-gold shadow-lg relative overflow-hidden"
      style={{
        border: '1.5px solid var(--accent-gold-border)'
      }}
    >
      {/* Top Banner Ribbon */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-border flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="badge badge-gold flex items-center gap-1 font-bold text-xs uppercase tracking-wide">
            <Ticket size={13} />
            <span>
              {isAdminView
                ? hasStarted
                  ? 'Current Playing Session'
                  : !isTimeClosed && !isCancelled
                  ? 'Next Upcoming Reservation'
                  : 'Recent Lounge Reservation'
                : !isTimeClosed && !isCancelled
                ? 'Your Upcoming Booking'
                : 'Your Booking Bill Summary'}
            </span>
          </span>
          <span className="font-mono text-xs text-secondary">
            Order: <strong className="text-burgundy">{booking.orderId || booking.bookingReference}</strong>
            {booking.orderId && <span className="text-muted ml-1">({booking.bookingReference})</span>}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className={`badge ${statusClass} text-xs uppercase`}>
            {booking.bookingStatus}
          </span>
          {!isStaff && (
            booking.paymentStatus === 'paid' ? (
              <span className="badge badge-success text-xs">Paid</span>
            ) : (
              <span className="badge badge-warning text-xs">Payment {booking.paymentStatus}</span>
            )
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="text-secondary hover:text-gold ml-2 text-xs flex items-center gap-1"
            style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
          >
            {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Main Details Grid */}
          <div className="grid grid-cols-1 sm-grid-cols-2 lg-grid-cols-4 gap-4 py-2">
            {/* Game & Table */}
            <div>
              <span className="text-xs text-muted block flex items-center gap-1">
                <Layers size={13} className="text-gold" /> Game & Table
              </span>
              <p className="font-bold text-main text-base mt-0.5">
                {booking.gameId?.name || 'Unassigned Game'}
              </p>
              <p className="text-xs text-gold font-bold">
                {booking.resourceId?.name || 'Assigned Station'}
              </p>
            </div>

            {/* Customer (if admin) or Booking Date */}
            <div>
              {isAdminView ? (
                <>
                  <span className="text-xs text-muted block flex items-center gap-1">
                    <User size={13} className="text-gold" /> Customer Details
                  </span>
                  <p className="font-bold text-main mt-0.5">{booking.customerName}</p>
                  <p className="text-xs text-secondary flex items-center gap-1">
                    <Phone size={11} /> {booking.customerPhone}
                  </p>
                </>
              ) : (
                <>
                  <span className="text-xs text-muted block flex items-center gap-1">
                    <CalendarCheck size={13} className="text-gold" /> Scheduled Date
                  </span>
                  <p className="font-bold text-main text-base mt-0.5">
                    {formatVenueDate(scheduledStart, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    })}
                  </p>
                  <span className="text-xs text-secondary">
                    {formatVenueTime(scheduledStart)} – {formatVenueTime(scheduledEnd)}
                  </span>
                </>
              )}
            </div>

            {/* Booking Date, Start Time & Booked Duration */}
            <div>
              <span className="text-xs text-muted block flex items-center gap-1">
                <Clock size={13} className="text-gold" /> Date, Start Time &amp; Duration
              </span>
              <p className="text-xs font-bold text-burgundy mt-0.5">
                {formatVenueDate(scheduledStart, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric'
                })}
              </p>
              <p className="font-bold text-main">
                Start: <span className="font-mono text-gold">{formatVenueTime(startDate)}</span>
              </p>
              <p className="text-xs text-secondary">
                Booked: <strong className="text-main">{booking.durationMinutes} Mins</strong>
                {booking.extraMinutes > 0 && <span className="text-gold font-bold"> (+{booking.extraMinutes}m extra)</span>}
              </p>
            </div>

            {/* Amount & Quick Action */}
            <div className="flex flex-col justify-between">
              {!isStaff ? (
                <div>
                  <span className="text-xs text-muted block">Payable Total</span>
                  <span className="font-serif text-xl font-bold text-gold">
                    {currencySymbol}{booking.totalAmount}
                  </span>
                  {booking.extraAmount > 0 && (
                    <span className="text-xxs text-secondary block">
                      Incl. +{currencySymbol}{booking.extraAmount} extra
                    </span>
                  )}
                </div>
              ) : (
                <div>
                  <span className="text-xs text-muted block">Status</span>
                  <span className="text-sm font-bold text-gold uppercase">
                    {booking.sessionStatus?.replace('_', ' ') || booking.bookingStatus}
                  </span>
                </div>
              )}
              {!isAdminView && (
                <div className="mt-2">
                  <Link
                    to={`/booking-confirmation/${booking.bookingReference}`}
                    className="btn btn-outline btn-xs flex items-center gap-1"
                  >
                    <ExternalLink size={12} />
                    <span>View Bill / Ticket</span>
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Live Session Timer & Desk Controls — Admin & Staff Operations View Only */}
          {isAdminView && (
            <div
              className="mt-4 pt-4 border-t border-border flex items-center justify-between flex-wrap gap-4 p-3 rounded bg-secondary"
            >
              {/* Timer Display */}
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center ${
                    isTimeClosed
                      ? 'bg-danger/20 text-danger border border-danger'
                      : hasStarted && !isCancelled
                      ? 'bg-success/20 text-success border border-success'
                      : 'bg-secondary text-muted'
                  }`}
                >
                  {isTimeClosed ? <CheckCircle2 size={18} /> : <Clock size={18} />}
                </div>

                <div>
                  <span className="text-xs text-muted block font-semibold">
                    {isCancelled
                      ? '❌ Reservation Cancelled'
                      : isTimeClosed
                      ? '✅ Time Closed'
                      : hasStarted
                      ? '🟢 Active Session In Progress'
                      : '⏳ Scheduled Session'}
                  </span>

                  {isCancelled ? (
                    <p className="font-mono font-bold text-danger text-sm">
                      Cancelled
                    </p>
                  ) : isTimeClosed ? (
                    <p className="font-mono font-bold text-danger text-base">
                      00:00 • Session Closed
                    </p>
                  ) : hasStarted ? (
                    <p className="font-mono font-bold text-success text-base">
                      {remainingMins}m {remainingSecs}s remaining
                    </p>
                  ) : (
                    <p className="text-xs text-secondary">
                      Scheduled for{' '}
                      <strong className="text-main">
                        {formatVenueDate(scheduledStart, { day: 'numeric', month: 'short', year: 'numeric' })}
                      </strong>{' '}
                      at {formatVenueTime(scheduledStart)}
                    </p>
                  )}
                </div>
              </div>

              {/* Action Buttons (Admin/Staff Desk Controls Only) */}
              <div className="flex items-center gap-2 flex-wrap">
                {!isCancelled ? (
                  <>
                    {!hasStarted && booking.sessionStatus !== 'in_progress' && !isTimeClosed && (
                      <button
                        onClick={async () => {
                          await handleStartSession(booking._id);
                          if (onSessionUpdated) onSessionUpdated();
                        }}
                        className="btn btn-gold btn-xs flex items-center gap-1 font-bold"
                      >
                        <Play size={13} />
                        <span>Start Session Timer</span>
                      </button>
                    )}

                    <button
                      onClick={async () => {
                        await handleExtendSession(booking._id, 15);
                        if (onSessionUpdated) onSessionUpdated();
                      }}
                      className="btn btn-outline btn-xs flex items-center gap-1"
                      title="Add 15 extra minutes & refresh timer"
                    >
                      <PlusCircle size={13} />
                      <span>+15m</span>
                    </button>

                    <button
                      onClick={async () => {
                        await handleExtendSession(booking._id, 30);
                        if (onSessionUpdated) onSessionUpdated();
                      }}
                      className="btn btn-outline btn-xs flex items-center gap-1"
                      title="Add 30 extra minutes & refresh timer"
                    >
                      <PlusCircle size={13} />
                      <span>+30m</span>
                    </button>

                    {!isTimeClosed && (
                      <button
                        onClick={async () => {
                          await handleCompleteSession(booking._id);
                          if (onSessionUpdated) onSessionUpdated();
                        }}
                        className="btn btn-outline btn-xs text-gold flex items-center gap-1"
                      >
                        <CheckCircle2 size={13} />
                        <span>Close Session</span>
                      </button>
                    )}
                  </>
                ) : (
                  <span className="badge badge-gold text-xs uppercase">
                    {booking.bookingStatus}
                  </span>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default LatestBookingCard;


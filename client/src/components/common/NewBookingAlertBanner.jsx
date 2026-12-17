import React from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useSessionTimer } from '../../context/SessionTimerContext';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { formatVenueDate, formatVenueTime, buildTelUrl } from '../../utils/venueDate';
import { BellRing, PhoneCall, Layers, Clock, X, ArrowRight, Sparkles } from 'lucide-react';

const NewBookingAlertBanner = () => {
  const navigate = useNavigate();
  const { isAdmin, isStaff } = useAuth();
  const { currencySymbol } = useSettings();
  const { newBookingAlerts, dismissNewBookingAlert, clearNewBookingAlerts } = useSessionTimer();

  if ((!isAdmin && !isStaff) || !newBookingAlerts || newBookingAlerts.length === 0) {
    return null;
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        bottom: '1.25rem',
        right: '1.25rem',
        zIndex: 99990,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
        width: 'min(390px, calc(100vw - 1.5rem))',
        pointerEvents: 'none'
      }}
    >
      {newBookingAlerts.slice(0, 3).map((booking) => {
        const orderId = booking.orderId || booking.bookingReference;
        const telHref = buildTelUrl(booking.customerPhone);
        return (
          <div
            key={booking._id}
            className="card shadow-2xl relative overflow-hidden"
            style={{
              pointerEvents: 'auto',
              padding: '1rem 1.1rem',
              border: '1.5px solid var(--accent-gold, #D4AF70)',
              borderLeft: '5px solid var(--primary-burgundy, #7D0A28)',
              background: 'var(--card-hover-bg)',
              backdropFilter: 'blur(22px)',
              borderRadius: '16px',
              animation: 'slideUp 0.28s cubic-bezier(0.22, 1, 0.36, 1)'
            }}
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-full bg-gold/20 text-gold border border-gold/40 flex items-center justify-center flex-shrink-0">
                  <BellRing size={16} />
                </span>
                <div className="min-w-0">
                  <span className="badge badge-gold text-xxs uppercase tracking-wider inline-flex items-center gap-1">
                    <Sparkles size={10} /> New Booking Received
                  </span>
                  <p className="font-mono text-xs font-bold text-burgundy truncate mt-0.5">
                    {orderId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissNewBookingAlert(booking._id)}
                className="btn btn-outline btn-xs p-1 flex-shrink-0"
                aria-label="Dismiss booking alert"
              >
                <X size={14} />
              </button>
            </div>

            <div className="p-2.5 rounded-lg bg-secondary border border-color text-xs flex flex-col gap-1.5 mb-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-main text-sm truncate">
                  {booking.customerName}
                </span>
                {isAdmin && booking.totalAmount !== undefined && (
                  <span className="font-serif font-bold text-gold text-sm flex-shrink-0">
                    {currencySymbol}{booking.totalAmount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-secondary truncate">
                <Layers size={12} className="text-gold flex-shrink-0" />
                <span className="truncate">
                  {booking.gameId?.name || 'Game'} •{' '}
                  <strong className="text-main">{booking.resourceId?.name || 'Assigned Table'}</strong>
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-secondary">
                <Clock size={12} className="text-gold flex-shrink-0" />
                <span>
                  {formatVenueDate(booking.startAt, { weekday: 'short', day: 'numeric', month: 'short' })} •{' '}
                  {formatVenueTime(booking.startAt)} ({booking.durationMinutes}m)
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              {telHref ? (
                <a
                  href={telHref}
                  className="btn btn-outline btn-xs text-success flex items-center gap-1"
                  style={{ textDecoration: 'none' }}
                >
                  <PhoneCall size={12} />
                  <span>Call {booking.customerPhone}</span>
                </a>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-1.5">
                {newBookingAlerts.length > 1 && (
                  <button
                    type="button"
                    onClick={clearNewBookingAlerts}
                    className="btn btn-outline btn-xs"
                  >
                    Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    dismissNewBookingAlert(booking._id);
                    navigate('/admin/bookings');
                  }}
                  className="btn btn-gold btn-xs font-bold flex items-center gap-1"
                >
                  <span>View Booking</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>,
    document.body
  );
};

export default NewBookingAlertBanner;

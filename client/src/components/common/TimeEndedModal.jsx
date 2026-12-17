import React, { useState, useEffect } from 'react';
import { useSessionTimer } from '../../context/SessionTimerContext';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { playTimeEndedSound } from '../../utils/soundAlert';
import { updateAdminBookingStatus } from '../../services/adminService';
import { formatVenueTime } from '../../utils/venueDate';
import toast from 'react-hot-toast';
import {
  BellRing,
  Clock,
  User,
  Phone,
  Layers,
  PlusCircle,
  CheckCircle2,
  Volume2,
  X,
  Sparkles,
  CreditCard,
  Banknote,
  Smartphone
} from 'lucide-react';

const TimeEndedModal = () => {
  const { isAdmin, isStaff, hasPermission } = useAuth();
  const { currencySymbol, loungeName } = useSettings();
  const {
    activeAlertSession,
    setActiveAlertSession,
    dismissAlert,
    handleExtendSession,
    handleCompleteSession,
    refreshSessions
  } = useSessionTimer();

  const [showCollectForm, setShowCollectForm] = useState(false);
  const [collectMode, setCollectMode] = useState('upi');
  const [amountReceived, setAmountReceived] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [collecting, setCollecting] = useState(false);

  useEffect(() => {
    if (activeAlertSession) {
      const tAmt = Number(activeAlertSession.totalAmount || 0);
      const dAmt = Number(activeAlertSession.depositAmount || 0);
      const pStatus = activeAlertSession.paymentStatus || 'unpaid';
      const due =
        pStatus === 'paid'
          ? 0
          : pStatus === 'partially_paid'
          ? Math.max(0, tAmt - dAmt)
          : tAmt;
      setShowCollectForm(false);
      setCollectMode('upi');
      setAmountReceived(String(due));
      setPaymentRef('');
    }
  }, [activeAlertSession?._id, activeAlertSession?.paymentStatus]);

  if ((!isAdmin && !isStaff) || !activeAlertSession) return null;

  const session = activeAlertSession;
  const isCompleted = session.alertType === 'session_completed';
  const canManageSession = isAdmin || (isStaff && hasPermission('bookings'));

  // Format start time in venue timezone
  const startDate = session.actualStartTime ? new Date(session.actualStartTime) : new Date(session.startAt);
  const startTimeStr = formatVenueTime(startDate);

  // Booked duration
  const totalDuration = (session.durationMinutes || 60) + (session.extraMinutes || 0);

  // Payment details calculation (shown to Admin and Customer; hidden from Staff)
  const showPaymentInfo = !isStaff && session.totalAmount !== undefined;
  const totalAmount = Number(session.totalAmount || 0);
  const depositAmount = Number(session.depositAmount || 0);
  const discountAmount = Number(session.discountAmount || 0);
  const paymentStatus = session.paymentStatus || 'unpaid';
  const balanceDue =
    paymentStatus === 'paid'
      ? 0
      : paymentStatus === 'partially_paid'
      ? Math.max(0, totalAmount - depositAmount)
      : totalAmount;

  const paymentBadgeClass =
    paymentStatus === 'paid'
      ? 'badge-success'
      : paymentStatus === 'partially_paid' || paymentStatus === 'pending'
      ? 'badge-warning'
      : 'badge-danger';

  const symbol = currencySymbol || '₹';

  const handleCollectPayment = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amountReceived);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      toast.error('Please enter a valid received amount.');
      return;
    }

    try {
      setCollecting(true);
      const res = await updateAdminBookingStatus(session._id, {
        paymentStatus: 'paid',
        paymentMode: collectMode,
        amountReceived: numericAmount,
        paymentReference: paymentRef.trim() || undefined
      });
      const updatedBooking = res.data?.data || res.data?.booking;
      setActiveAlertSession((prev) =>
        prev && prev._id === session._id
          ? {
              ...prev,
              paymentStatus: 'paid',
              paymentMode: updatedBooking?.paymentMode || collectMode,
              amountReceived: updatedBooking?.amountReceived ?? numericAmount,
              paymentReference: updatedBooking?.paymentReference || paymentRef.trim() || prev.paymentReference
            }
          : prev
      );
      setShowCollectForm(false);
      toast.success(`Payment collected via ${collectMode.toUpperCase()} (${symbol}${numericAmount})`);
      refreshSessions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment collection');
    } finally {
      setCollecting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: 'rgba(31, 10, 18, 0.5)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem'
      }}
    >
      <div
        className="card max-w-lg w-full relative shadow-2xl"
        style={{
          border: isCompleted ? '2px solid var(--success)' : '2px solid var(--accent-gold)',
          boxShadow: isCompleted
            ? '0 20px 50px rgba(21, 115, 71, 0.25)'
            : '0 20px 50px rgba(74, 4, 22, 0.35)',
          background: 'var(--card-hover-bg)',
          backdropFilter: 'blur(24px)',
          borderRadius: 'var(--radius-lg, 18px)',
          padding: '1.75rem',
          maxHeight: '92vh',
          overflowY: 'auto'
        }}
      >
        {/* Close / Dismiss Icon */}
        <button
          type="button"
          onClick={() => dismissAlert(session._id)}
          className="absolute top-4 right-4 text-secondary hover:text-gold transition-colors"
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.25rem' }}
          title="Dismiss Alert"
        >
          <X size={22} />
        </button>

        {/* Header Alert Badge */}
        <div className="flex items-center gap-3 mb-4">
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center ${
              isCompleted ? 'bg-success/20 text-success border border-success' : 'bg-danger/20 text-danger border border-danger'
            }`}
            style={{
              width: '48px',
              height: '48px',
              minWidth: '48px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            {isCompleted ? (
              <CheckCircle2 size={26} className="text-success" />
            ) : (
              <BellRing size={26} className="text-danger" />
            )}
          </div>
          <div>
            <span
              className={`badge ${isCompleted ? 'badge-success' : 'badge-danger'} text-xs uppercase tracking-wider mb-0.5`}
            >
              {isCompleted ? 'Session Closed' : 'Time Closed'} • {session.orderId || session.bookingReference}
            </span>
            <h2 className="text-xl md-text-2xl font-serif font-bold text-main" style={{ lineHeight: 1.2 }}>
              {isCompleted ? 'Playing Time Closed!' : 'Playing Time Has Ended!'}
            </h2>
          </div>
        </div>

        {/* Dynamic Contextual Message */}
        <p className="text-secondary text-sm mb-4 leading-relaxed">
          {canManageSession ? (
            isCompleted ? (
              <span>This session has been officially marked as complete. The table is now ready for the next booking.</span>
            ) : (
              <span>The booked playing duration on this table has ended. Please notify the players to extend or wrap up.</span>
            )
          ) : (
            isCompleted ? (
              <span>Your playing time has concluded. Thank you for playing at <strong className="text-gold">{loungeName}</strong>!</span>
            ) : (
              <span>Your reserved session time on this table is now over. Please visit the reception desk to settle or extend your game.</span>
            )
          )}
        </p>

        {/* Session Details Box */}
        <div
          className="p-4 rounded-lg mb-4 bg-secondary border border-color"
          style={{
            borderRadius: 'var(--radius-md, 12px)'
          }}
        >
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-xs text-muted flex items-center gap-1">
                <Layers size={13} className="text-gold" /> Game &amp; Table
              </span>
              <p className="font-bold text-main mt-0.5 truncate">
                {session.gameId?.name || `${loungeName} Game`}
              </p>
              <p className="text-xs text-gold font-bold truncate">
                {session.resourceId?.name || 'Assigned Table'}
              </p>
            </div>

            <div>
              <span className="text-xs text-muted flex items-center gap-1">
                <User size={13} className="text-gold" /> Player / Customer
              </span>
              <p className="font-bold text-main mt-0.5 truncate">{session.customerName}</p>
              {session.customerPhone && (
                <p className="text-xs text-secondary flex items-center gap-1 mt-0.5 truncate">
                  <Phone size={11} /> {session.customerPhone}
                </p>
              )}
            </div>

            <div className="pt-2 border-t border-color">
              <span className="text-xs text-muted flex items-center gap-1">
                <Clock size={13} className="text-gold" /> Start Time
              </span>
              <p className="font-mono font-bold text-main text-sm mt-0.5">
                {startTimeStr}
              </p>
            </div>

            <div className="pt-2 border-t border-color">
              <span className="text-xs text-muted flex items-center gap-1">
                <Clock size={13} className={isCompleted ? 'text-success' : 'text-danger'} /> Booked Duration
              </span>
              <p className={`font-mono font-bold text-sm mt-0.5 ${isCompleted ? 'text-success' : 'text-danger'}`}>
                {totalDuration} Minutes
              </p>
            </div>
          </div>
        </div>

        {/* Payment Information Box (Shown to Admin & Customer) */}
        {showPaymentInfo && (
          <div
            className="p-4 rounded-lg mb-4 bg-secondary border border-gold"
            style={{
              borderRadius: 'var(--radius-md, 12px)'
            }}
          >
            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-color">
              <span className="text-xs font-bold uppercase tracking-wider text-gold flex items-center gap-1.5">
                <CreditCard size={14} /> Payment Information
              </span>
              <span className={`badge ${paymentBadgeClass} text-xs uppercase`}>
                {paymentStatus.replace('_', ' ')}
              </span>
            </div>

            <div className="flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-secondary">Session Total Amount:</span>
                <span className="font-bold text-main">{symbol}{totalAmount}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-secondary">Promo Discount Applied:</span>
                  <span className="font-bold text-success">-{symbol}{discountAmount}</span>
                </div>
              )}

              {depositAmount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-secondary">Advance Deposit:</span>
                  <span className="font-bold text-gold">{symbol}{depositAmount}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-color text-sm">
                <span className="font-bold text-main">Balance Due:</span>
                <span
                  className={`font-serif font-bold text-base ${
                    balanceDue === 0 ? 'text-success' : 'text-gold'
                  }`}
                >
                  {symbol}{balanceDue}
                </span>
              </div>

              {session.paymentMode && (
                <div className="flex items-center justify-between">
                  <span className="text-secondary">Payment Mode:</span>
                  <span className="badge badge-gold text-xs uppercase">{session.paymentMode}</span>
                </div>
              )}

              {Number(session.amountReceived) > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-secondary">Amount Received:</span>
                  <span className="font-bold text-success">{symbol}{session.amountReceived}</span>
                </div>
              )}

              {session.paymentReference && (
                <div className="text-xs text-muted mt-1 font-mono">
                  Ref: {session.paymentReference}
                </div>
              )}

              {isAdmin && paymentStatus !== 'paid' && (
                <div className="mt-3 pt-2.5 border-t border-color">
                  {!showCollectForm ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAmountReceived(String(balanceDue));
                        setShowCollectForm(true);
                      }}
                      className="btn btn-gold btn-sm w-full justify-center"
                    >
                      <CreditCard size={15} /> Collect Payment ({symbol}{balanceDue})
                    </button>
                  ) : (
                    <form onSubmit={handleCollectPayment} className="flex flex-col gap-2.5 mt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-secondary font-semibold">Amount to Be Paid:</span>
                        <span className="font-serif font-bold text-gold text-sm">{symbol}{balanceDue}</span>
                      </div>

                      <div>
                        <label className="text-xs text-secondary block mb-1">Payment Mode</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setCollectMode('upi')}
                            className={`btn btn-sm justify-center ${collectMode === 'upi' ? 'btn-gold' : 'btn-outline'}`}
                          >
                            <Smartphone size={14} /> UPI
                          </button>
                          <button
                            type="button"
                            onClick={() => setCollectMode('cash')}
                            className={`btn btn-sm justify-center ${collectMode === 'cash' ? 'btn-gold' : 'btn-outline'}`}
                          >
                            <Banknote size={14} /> Cash
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="text-xs text-secondary block mb-1">
                          Amount Received ({symbol})
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          required
                          className="form-control"
                          value={amountReceived}
                          onChange={(e) => setAmountReceived(e.target.value)}
                        />
                      </div>

                      {collectMode === 'upi' && (
                        <div>
                          <label className="text-xs text-secondary block mb-1">UPI Reference (Optional)</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="e.g. UPI Ref / Txn ID"
                            value={paymentRef}
                            onChange={(e) => setPaymentRef(e.target.value)}
                          />
                        </div>
                      )}

                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setShowCollectForm(false)}
                          className="btn btn-outline btn-sm flex-1 justify-center"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={collecting}
                          className="btn btn-gold btn-sm flex-1 justify-center"
                        >
                          {collecting ? 'Saving...' : 'Confirm Received'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Sound Status & Replay Chime Control */}
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-color">
          <div className="flex items-center gap-2 text-xs text-gold">
            <Volume2 size={16} />
            <span>Alert chime notification active</span>
          </div>
          <button
            type="button"
            onClick={() => playTimeEndedSound()}
            className="btn btn-outline btn-sm text-xs py-1 px-3"
            style={{ fontSize: '0.75rem' }}
          >
            Replay Chime Sound
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          {canManageSession ? (
            <>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExtendSession(session._id, 15)}
                  className="btn btn-outline btn-sm flex items-center gap-1 text-xs"
                  title="Add 15 extra minutes & refresh timer"
                >
                  <PlusCircle size={14} />
                  <span>+15m</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendSession(session._id, 30)}
                  className="btn btn-outline btn-sm flex items-center gap-1 text-xs"
                  title="Add 30 extra minutes & refresh timer"
                >
                  <PlusCircle size={14} />
                  <span>+30m</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {!isCompleted && (
                  <button
                    type="button"
                    onClick={() => handleCompleteSession(session._id)}
                    className="btn btn-gold btn-sm flex items-center gap-1 text-xs font-bold"
                  >
                    <CheckCircle2 size={14} />
                    <span>Close Session</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismissAlert(session._id)}
                  className="btn btn-outline btn-sm text-xs text-secondary"
                >
                  Dismiss
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between gap-2">
              <span className="text-xs text-muted flex items-center gap-1">
                <Sparkles size={13} className="text-gold" /> {loungeName} Desk Alert
              </span>
              <button
                type="button"
                onClick={() => dismissAlert(session._id)}
                className="btn btn-gold btn-sm px-6 font-bold"
              >
                Got It / Dismiss
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TimeEndedModal;

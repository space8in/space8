import React, { useState, useEffect } from 'react';
import { useSessionTimer } from '../../context/SessionTimerContext';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { playTimeEndedSound } from '../../utils/soundAlert';
import { requestNotificationPermission } from '../../utils/notificationHelper';
import { formatVenueDate, formatVenueTime } from '../../utils/venueDate';
import {
  Clock,
  Play,
  PlusCircle,
  CheckCircle2,
  Volume2,
  BellRing,
  AlertTriangle,
  RefreshCw,
  CreditCard
} from 'lucide-react';
import toast from 'react-hot-toast';

const ActiveTableTimersDesk = ({ onOpenManualBooking, onSessionUpdated, onCollectPayment }) => {
  const { isAdmin } = useAuth();
  const { currencySymbol } = useSettings();
  const {
    activeSessions,
    handleStartSession,
    handleExtendSession,
    handleCompleteSession,
    refreshSessions
  } = useSessionTimer();

  const [now, setNow] = useState(new Date().getTime());
  const [busyId, setBusyId] = useState(null);
  const [customMinsMap, setCustomMinsMap] = useState({});

  const todayRef = new Date();
  const oneHourAheadMs = now + 60 * 60 * 1000;
  const TEN_MINUTES_MS = 10 * 60 * 1000;

  // Show ONLY:
  // 1) Currently playing tables (sessionStatus === 'in_progress') with live timer
  // 2) Upcoming bookings starting within the next 1 hour (ready for Staff/Admin to Start Timer)
  // 3) Recently time-closed sessions for up to 10 minutes after closing, then auto-hide
  // Sorted with active playing tables first, then chronologically by scheduled start time.
  const runningSessions = (activeSessions || [])
    .filter((s) => {
      if (s.bookingStatus === 'cancelled' || s.bookingStatus === 'no_show') return false;

      const isClosed = s.bookingStatus === 'completed' || s.sessionStatus === 'completed';
      if (isClosed) {
        if (s.paymentStatus === 'paid') return false;
        const closedAtMs = s.sessionCompletedAt
          ? new Date(s.sessionCompletedAt).getTime()
          : s.sessionEndTime
          ? new Date(s.sessionEndTime).getTime()
          : new Date(s.endAt || s.updatedAt || s.startAt).getTime();
        return now - closedAtMs <= TEN_MINUTES_MS;
      }

      if (s.sessionStatus === 'in_progress') return true;

      const sStartMs = new Date(s.startAt).getTime();
      const sEndMs = new Date(s.endAt || sStartMs).getTime();
      return sStartMs <= oneHourAheadMs && sEndMs > now - TEN_MINUTES_MS;
    })
    .sort((a, b) => {
      const aPlaying = a.sessionStatus === 'in_progress' ? 0 : 1;
      const bPlaying = b.sessionStatus === 'in_progress' ? 0 : 1;
      if (aPlaying !== bPlaying) return aPlaying - bPlaying;
      return new Date(a.startAt).getTime() - new Date(b.startAt).getTime();
    });

  const todayLabel = formatVenueDate(todayRef, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  // Second-by-second ticker
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date().getTime()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleTestSound = () => {
    playTimeEndedSound();
    toast.success('Alert chime test played! Sound is functional.', { icon: '🔔' });
  };

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    if (result === 'granted') {
      toast.success('Desktop pop notifications enabled!');
    } else if (result === 'unsupported') {
      toast.error('Browser does not support desktop notifications.');
    } else {
      toast.error('Notification permission was not granted.');
    }
  };

  const runAction = async (id, fn) => {
    setBusyId(id);
    try {
      await fn();
      if (onSessionUpdated) onSessionUpdated();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="card mb-8 border-gold p-5"
    >
      {/* Header bar */}
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-border flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-full bg-gold/20 text-gold flex items-center justify-center">
            <Clock size={20} />
          </div>
          <div>
            <h2 className="text-xl font-serif font-bold text-main flex items-center gap-2 flex-wrap">
              <span>Live Playing &amp; Next 1 Hr Queue</span>
              <span className="badge badge-gold text-xs">{todayLabel}</span>
              <span className="badge badge-success text-xs">{runningSessions.length} Active / Soon</span>
            </h2>
            <p className="text-xs text-secondary">
              Shows active playing tables with live timers and upcoming bookings within 1 hour. Click <strong>Start Timer Now</strong> when players begin.
            </p>
          </div>
        </div>

        {/* Global Sound & Notification Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleTestSound}
            className="btn btn-outline btn-xs flex items-center gap-1.5 text-gold border-gold/40 hover:border-gold"
            title="Preview the time-ended alert sound"
          >
            <Volume2 size={14} />
            <span>Test Sound Chime</span>
          </button>

          <button
            type="button"
            onClick={handleEnableNotifications}
            className="btn btn-outline btn-xs flex items-center gap-1.5 text-secondary"
            title="Enable browser pop notifications"
          >
            <BellRing size={14} />
            <span>Enable Popups</span>
          </button>

          <button
            type="button"
            onClick={() => refreshSessions()}
            className="btn btn-outline btn-xs p-1.5 text-secondary"
            title="Refresh session statuses"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Sessions Grid */}
      {runningSessions.length === 0 ? (
        <div className="text-center py-8 text-secondary">
          <Clock size={32} className="mx-auto text-muted mb-2 opacity-50" />
          <p className="font-semibold text-sm">No tables currently playing or upcoming within 1 hour.</p>
          <p className="text-xs text-muted mt-1">
            Bookings starting in the next 1 hour and active playing sessions with live timers appear here automatically.
          </p>
          {onOpenManualBooking && (
            <button
              type="button"
              onClick={onOpenManualBooking}
              className="btn btn-gold btn-xs mt-3 flex items-center gap-1 mx-auto"
            >
              <PlusCircle size={14} />
              <span>Record Walk-in Booking</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md-grid-cols-2 lg-grid-cols-3 gap-4">
          {runningSessions.map((session) => {
            const scheduledStart = new Date(session.startAt);
            const startDate = session.actualStartTime
              ? new Date(session.actualStartTime)
              : scheduledStart;
            const totalDuration = (session.durationMinutes || 60) + (session.extraMinutes || 0);

            let endMs;
            if (session.sessionEndTime) {
              endMs = new Date(session.sessionEndTime).getTime();
            } else {
              endMs = startDate.getTime() + totalDuration * 60 * 1000;
            }

            const isClosedByStatus =
              session.bookingStatus === 'completed' || session.sessionStatus === 'completed';
            // Timer runs ONLY when Staff or Admin explicitly starts the session
            const hasStarted = session.sessionStatus === 'in_progress';
            const diffMs = endMs - now;
            const isTimeClosed = isClosedByStatus || (hasStarted && diffMs <= 0);
            const isBusy = busyId === session._id;

            // Timer stops cleanly at 00:00 when closed (never counts up overdue)
            const remainingTotalSecs = isTimeClosed ? 0 : Math.max(0, Math.floor(diffMs / 1000));
            const remainingMins = Math.floor(remainingTotalSecs / 60);
            const remainingSecs = remainingTotalSecs % 60;

            return (
              <div
                key={session._id}
                className={`card p-4 relative transition-all ${
                  isTimeClosed
                    ? 'border-danger shadow-lg'
                    : hasStarted
                    ? 'border-gold'
                    : 'border-border'
                }`}
                style={{
                  backgroundColor: isTimeClosed ? 'var(--danger-light)' : 'var(--card-bg)',
                  borderWidth: '1.5px'
                }}
              >
                {/* Status pill */}
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-sm text-gold">
                    {session.resourceId?.name || 'Table / Station'}
                  </span>
                  {isTimeClosed ? (
                    <span className="badge badge-danger text-xs font-bold flex items-center gap-1">
                      <AlertTriangle size={11} /> TIME CLOSED
                    </span>
                  ) : hasStarted ? (
                    <span className="badge badge-success text-xs font-bold">
                      IN PLAY
                    </span>
                  ) : (
                    <span className="badge badge-warning text-xs">
                      MONITORING
                    </span>
                  )}
                </div>

                {/* Game & Customer details */}
                <p className="text-xs text-muted mb-1">{session.gameId?.name}</p>
                <div className="flex items-center justify-between text-xs text-secondary mb-3">
                  <span className="font-bold text-main">{session.customerName}</span>
                  <span>{session.customerPhone}</span>
                </div>

                {/* Date, Slot Time & Booked Duration Boxes */}
                <div className="grid grid-cols-2 gap-2 p-2 rounded mb-3 bg-deep-bg border border-border/50 text-xs">
                  <div>
                    <span className="text-muted block text-xxs">
                      {formatVenueDate(scheduledStart, { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                    <strong className="text-main font-mono">
                      {hasStarted
                        ? `Run: ${formatVenueTime(startDate)}`
                        : `Slot: ${formatVenueTime(scheduledStart)}`}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted block text-xxs">Booked Duration</span>
                    <strong className="text-gold font-mono">
                      {session.durationMinutes}m
                      {session.extraMinutes > 0 && ` (+${session.extraMinutes}m)`}
                    </strong>
                  </div>
                </div>

                {/* Countdown Timer Display */}
                <div
                  className="py-2.5 px-3 rounded text-center mb-3"
                  style={{
                    backgroundColor: isTimeClosed
                      ? 'rgba(197, 48, 48, 0.1)'
                      : 'rgba(125, 10, 40, 0.06)',
                    border: `1px solid ${isTimeClosed ? 'var(--danger)' : 'var(--border-color)'}`
                  }}
                >
                  <span className="text-xxs uppercase tracking-wider block text-muted mb-0.5">
                    {isTimeClosed ? 'Session Time Closed' : hasStarted ? 'Remaining Play Time' : 'Awaiting Staff / Admin Start'}
                  </span>
                  <div
                    className={`font-mono text-xl font-bold tracking-wider ${
                      isTimeClosed ? 'text-danger' : 'text-main'
                    }`}
                  >
                    {isTimeClosed ? (
                      '00:00'
                    ) : hasStarted ? (
                      `${String(remainingMins).padStart(2, '0')}:${String(remainingSecs).padStart(2, '0')}`
                    ) : (
                      'Not Started'
                    )}
                  </div>
                </div>

                {/* Session Desk Action Buttons */}
                <div className="flex items-center justify-between gap-1.5 flex-wrap pt-2 border-t border-border/50">
                  {!hasStarted && session.sessionStatus !== 'in_progress' && !isTimeClosed ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => runAction(session._id, () => handleStartSession(session._id))}
                      className="btn btn-gold btn-xs w-full flex items-center justify-center gap-1 font-bold"
                    >
                      <Play size={12} />
                      <span>{isBusy ? 'Starting...' : 'Start Timer Now'}</span>
                    </button>
                  ) : (
                    <>
                      <div className="flex items-center gap-1 flex-wrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(session._id, () => handleExtendSession(session._id, 15))}
                          className="btn btn-outline btn-xs px-2"
                          title="Add 15 minutes & refresh timer"
                        >
                          +15m
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(session._id, () => handleExtendSession(session._id, 30))}
                          className="btn btn-outline btn-xs px-2"
                          title="Add 30 minutes & refresh timer"
                        >
                          +30m
                        </button>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            max="240"
                            placeholder="Min"
                            value={customMinsMap[session._id] ?? ''}
                            onChange={(e) =>
                              setCustomMinsMap((prev) => ({ ...prev, [session._id]: e.target.value }))
                            }
                            className="form-control text-xs px-1.5"
                            style={{ width: '52px', height: '26px', padding: '0 6px' }}
                          />
                          <button
                            type="button"
                            disabled={isBusy || !(parseInt(customMinsMap[session._id], 10) > 0)}
                            onClick={() => {
                              const mins = parseInt(customMinsMap[session._id], 10);
                              if (!mins || mins < 1) return;
                              runAction(session._id, async () => {
                                await handleExtendSession(session._id, mins);
                                setCustomMinsMap((prev) => ({ ...prev, [session._id]: '' }));
                              });
                            }}
                            className="btn btn-gold btn-xs px-2"
                            title="Add custom minutes & refresh timer"
                          >
                            +Add
                          </button>
                        </div>
                      </div>

                      {!isTimeClosed ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runAction(session._id, () => handleCompleteSession(session._id))}
                          className="btn btn-outline btn-xs text-gold flex items-center gap-1"
                          title="Close & complete session early"
                        >
                          <CheckCircle2 size={12} />
                          <span>{isBusy ? 'Closing...' : 'Close'}</span>
                        </button>
                      ) : (
                        isAdmin &&
                        session.paymentStatus !== 'paid' &&
                        session.paymentStatus !== 'refunded' &&
                        onCollectPayment && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onCollectPayment(session)}
                            className="btn btn-gold btn-xs flex items-center gap-1 font-bold"
                            title="Collect pending payment & remove from queue"
                          >
                            <CreditCard size={12} />
                            <span>
                              Collect {currencySymbol}
                              {Math.max(
                                0,
                                Number(session.totalAmount || 0) -
                                  (session.paymentStatus === 'partially_paid'
                                    ? Number(session.depositAmount || 0)
                                    : 0)
                              )}
                            </span>
                          </button>
                        )
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ActiveTableTimersDesk;

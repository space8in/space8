import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useSettings } from './SettingsContext';
import {
  getActiveSessions,
  getRecentBookingAlerts,
  getLatestBooking,
  getBookingByIdentifier,
  startSessionTimer,
  extendSessionTimer,
  completeSessionTimer,
  acknowledgeTimeEnded
} from '../services/bookingService';
import { getGuestBookingRefs } from '../utils/guestBookingsStorage';
import {
  playTimeEndedSound,
  playNewBookingSound,
  setOperationsAudioAllowed
} from '../utils/soundAlert';
import { formatVenueDate, formatVenueTime } from '../utils/venueDate';
import {
  sendDesktopPopNotification,
  requestNotificationPermission,
  setOperationsNotificationsAllowed
} from '../utils/notificationHelper';
import toast from 'react-hot-toast';

const SessionTimerContext = createContext(null);

export const SessionTimerProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const { currencySymbol } = useSettings();
  const isOperationsUser = Boolean(
    isAuthenticated && (user?.role === 'admin' || user?.role === 'staff')
  );

  useEffect(() => {
    setOperationsAudioAllowed(isOperationsUser);
    setOperationsNotificationsAllowed(isOperationsUser);
    if (!isOperationsUser) {
      alertedBookingsRef.current.clear();
      seenRecentBookingIdsRef.current = null;
    }
    return () => {
      setOperationsAudioAllowed(false);
      setOperationsNotificationsAllowed(false);
    };
  }, [isOperationsUser]);
  const [activeSessions, setActiveSessions] = useState([]);
  const [latestBooking, setLatestBooking] = useState(null);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Expired / completed session alerts waiting for acknowledgment
  const [expiredAlerts, setExpiredAlerts] = useState([]);
  const [activeAlertSession, setActiveAlertSession] = useState(null);

  // Real-time incoming user booking alerts for Admin / Staff
  const [newBookingAlerts, setNewBookingAlerts] = useState([]);

  // Keep track of which sessions have already triggered sound alert during this lifecycle for this client
  const alertedBookingsRef = useRef(new Set());
  const seenRecentBookingIdsRef = useRef(null);

  // Fetch active sessions and latest booking
  // Only Admin/Staff poll live session timers & alerts; customers only receive their booking/bill summary.
  const refreshSessions = useCallback(async () => {
    if (!isOperationsUser) {
      setActiveSessions([]);
      setExpiredAlerts([]);
      setActiveAlertSession(null);
      setNewBookingAlerts([]);
      seenRecentBookingIdsRef.current = null;

      if (!isAuthenticated) {
        const guestRefs = getGuestBookingRefs();
        if (guestRefs.length === 0) {
          setLatestBooking(null);
          return;
        }
        try {
          const res = await getBookingByIdentifier(guestRefs[0]).catch(() => null);
          if (res?.success && res.data && res.data.bookingStatus !== 'cancelled') {
            setLatestBooking(res.data);
          } else {
            setLatestBooking(null);
          }
        } catch {
          setLatestBooking(null);
        }
        return;
      }

      try {
        const latestRes = await getLatestBooking().catch(() => ({ success: false, data: null }));
        if (latestRes.success) {
          setLatestBooking(latestRes.data || null);
        }
      } catch {
        // Quiet fail
      }
      return;
    }

    try {
      const [sessionsRes, latestRes, alertsRes] = await Promise.all([
        getActiveSessions().catch(() => ({ success: false, data: [] })),
        getLatestBooking().catch(() => ({ success: false, data: null })),
        getRecentBookingAlerts().catch(() => ({ success: false, data: [] }))
      ]);

      if (alertsRes.success && Array.isArray(alertsRes.data)) {
        const recentList = alertsRes.data;
        if (seenRecentBookingIdsRef.current === null) {
          seenRecentBookingIdsRef.current = new Set(recentList.map((b) => b._id));
        } else {
          const brandNew = recentList.filter(
            (b) => !seenRecentBookingIdsRef.current.has(b._id)
          );
          if (brandNew.length > 0) {
            brandNew.forEach((b) => seenRecentBookingIdsRef.current.add(b._id));
            setNewBookingAlerts((prev) => {
              const existingIds = new Set(prev.map((x) => x._id));
              const merged = [...brandNew.filter((x) => !existingIds.has(x._id)), ...prev];
              return merged.slice(0, 6);
            });

            if (soundEnabled) {
              playNewBookingSound();
            }

            const firstNew = brandNew[0];
            const dateStr = formatVenueDate(firstNew.startAt, { day: 'numeric', month: 'short' });
            const timeStr = formatVenueTime(firstNew.startAt);
            sendDesktopPopNotification(
              `🎱 New Booking: ${firstNew.customerName}`,
              `${firstNew.gameId?.name || 'Game'} (${firstNew.resourceId?.name || 'Table'}) on ${dateStr} at ${timeStr}`
            );
          }
        }
      }

      if (sessionsRes.success) {
        const freshList = sessionsRes.data || [];
        setActiveSessions(freshList);

        // If Staff/Admin added extra time OR Admin collected payment on a closed session, clear stale alerts
        const nowMs = Date.now();
        const activeIds = new Set(freshList.map((s) => s._id));
        const extendedIds = new Set(
          freshList
            .filter((s) => {
              const endTs = s.sessionEndTime ? new Date(s.sessionEndTime).getTime() : 0;
              return s.sessionStatus === 'in_progress' && s.bookingStatus !== 'completed' && endTs > nowMs;
            })
            .map((s) => s._id)
        );
        const shouldClearAlert = (item) =>
          extendedIds.has(item._id) ||
          ((item.bookingStatus === 'completed' || item.sessionStatus === 'completed') &&
            !activeIds.has(item._id));
        setExpiredAlerts((prev) => prev.filter((item) => !shouldClearAlert(item)));
        setActiveAlertSession((prev) => (prev && shouldClearAlert(prev) ? null : prev));
      }
      if (latestRes.success) {
        setLatestBooking(latestRes.data || null);
      }
    } catch (err) {
      // Quiet fail
    }
  }, [isAuthenticated, isOperationsUser]);

  // Poll every 3 seconds for Admin/Staff; refresh cleanly when user auth changes
  useEffect(() => {
    refreshSessions();
    if (!isOperationsUser) return undefined;
    const interval = setInterval(refreshSessions, 3000);
    return () => clearInterval(interval);
  }, [refreshSessions, isOperationsUser]);

  // Request browser notification permission ONLY for Admin / Staff operations accounts
  useEffect(() => {
    if (isOperationsUser) {
      requestNotificationPermission();
    }
  }, [isOperationsUser]);

  // Core ticker: Admin / Staff only — never trigger session popups, sounds, or alerts for customers
  useEffect(() => {
    if (!isOperationsUser || !activeSessions || activeSessions.length === 0) return;

    const timer = setInterval(() => {
      const now = new Date().getTime();
        const isAdmin = user?.role === 'admin';
        const isStaff = user?.role === 'staff';
        const roleKey = isAdmin ? 'admin' : isStaff ? 'staff' : 'cust';
        const symbol = currencySymbol || '₹';

      activeSessions.forEach((session) => {
        // Calculate end timestamp
        let endMs;
        if (session.sessionEndTime) {
          endMs = new Date(session.sessionEndTime).getTime();
        } else {
          const baseStart = session.actualStartTime ? new Date(session.actualStartTime) : new Date(session.startAt);
          const totalMins = (session.durationMinutes || 60) + (session.extraMinutes || 0);
          endMs = baseStart.getTime() + totalMins * 60 * 1000;
        }

        // Play time ONLY starts running once Staff/Admin explicitly starts the session timer
        const hasStarted = session.sessionStatus === 'in_progress';
        const isTimeExpired = hasStarted && now >= endMs;
        const isCompleted = session.bookingStatus === 'completed' || session.sessionStatus === 'completed';

        const formatPaymentSummary = () => {
          if (isStaff || session.totalAmount === undefined) return '';
          const pStatus = (session.paymentStatus || 'unpaid').replace('_', ' ').toUpperCase();
          return ` | Total: ${symbol}${session.totalAmount} (${pStatus})`;
        };

        // -------------------------------------------------------------------
        // 1. PLAYING TIME ENDED -> AUTO-CLOSE & NOTIFY
        // -------------------------------------------------------------------
        const expiredKey = `${session._id}_${endMs}_expired_${roleKey}`;
        const isExpiredNotifiedRole = isAdmin
          ? session.timeEndedNotifiedAdmin
          : isStaff
          ? session.timeEndedNotifiedStaff
          : session.timeEndedNotifiedCustomer;

        if (
          hasStarted &&
          isTimeExpired &&
          session.bookingStatus !== 'cancelled' &&
          !alertedBookingsRef.current.has(expiredKey) &&
          !isExpiredNotifiedRole &&
          !(isCompleted && (isAdmin ? session.sessionCompletedNotifiedAdmin : isStaff ? session.sessionCompletedNotifiedStaff : session.sessionCompletedNotifiedCustomer))
        ) {
          alertedBookingsRef.current.add(expiredKey);

          if (soundEnabled) {
            playTimeEndedSound();
          }

          const tableName = session.resourceId?.name || 'Table';
          const gameName = session.gameId?.name || 'Session';
          const paymentSuffix = formatPaymentSummary();

          sendDesktopPopNotification(
            `🔔 Playing Time Ended: ${gameName} - ${tableName}`,
            `Session for ${session.customerName} (${session.durationMinutes}m) is now closed.${paymentSuffix}`
          );

          toast.error(
            `⏰ Playing time ended for ${tableName} (${session.customerName})${paymentSuffix}!`,
            {
              duration: 9000,
              icon: '🔔'
            }
          );

          const alertPayload = { ...session, bookingStatus: 'completed', sessionStatus: 'completed', alertType: 'time_expired' };
          setExpiredAlerts((prev) => [...prev.filter((item) => item._id !== session._id), alertPayload]);
          setActiveAlertSession(alertPayload);

          if (isAuthenticated) {
            acknowledgeTimeEnded(session._id, { type: 'expired' })
              .then((res) => {
                if (res?.success && res.data) {
                  setActiveSessions((prev) =>
                    prev.map((item) => (item._id === session._id ? res.data : item))
                  );
                }
              })
              .catch(() => {});
          }
        }

        // -------------------------------------------------------------------
        // 2. SESSION COMPLETED MANUALLY BEFORE SCHEDULED END
        // -------------------------------------------------------------------
        const completedKey = `${session._id}_${endMs}_completed_${roleKey}`;
        const isCompletedNotifiedRole = isAdmin
          ? session.sessionCompletedNotifiedAdmin
          : isStaff
          ? session.sessionCompletedNotifiedStaff
          : session.sessionCompletedNotifiedCustomer;

        if (
          isCompleted &&
          !isTimeExpired &&
          !alertedBookingsRef.current.has(completedKey) &&
          !isCompletedNotifiedRole
        ) {
          alertedBookingsRef.current.add(completedKey);

          if (soundEnabled) {
            playTimeEndedSound();
          }

          const tableName = session.resourceId?.name || 'Table';
          const gameName = session.gameId?.name || 'Session';
          const paymentSuffix = formatPaymentSummary();

          sendDesktopPopNotification(
            `✅ Session Completed: ${gameName} - ${tableName}`,
            `Playing session for ${session.customerName} is completed.${paymentSuffix}`
          );

          toast.success(
            `✅ Session completed for ${tableName}${paymentSuffix}!`,
            {
              duration: 8000,
              icon: '🎉'
            }
          );

          const alertPayload = { ...session, alertType: 'session_completed' };
          setExpiredAlerts((prev) => [...prev.filter((item) => item._id !== session._id), alertPayload]);
          setActiveAlertSession(alertPayload);

          if (isAuthenticated) {
            acknowledgeTimeEnded(session._id, { type: 'completed' }).catch(() => {});
          }
        }
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOperationsUser, activeSessions, soundEnabled, user, currencySymbol]);

  // Actions
  const handleStartSession = async (bookingId) => {
    try {
      const res = await startSessionTimer(bookingId);
      if (res.success) {
        toast.success('Session timer started! Countdown active.');
        if (isOperationsUser && soundEnabled) {
          playTimeEndedSound();
        }
        refreshSessions();
        return res.data;
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start session timer');
    }
  };

  const handleExtendSession = async (bookingId, minutes = 15) => {
    try {
      const res = await extendSessionTimer(bookingId, minutes);
      if (res.success && res.data) {
        toast.success(`Added +${minutes}m extra time — timer refreshed!`);
        // Clear any old expired/completed alert keys for this booking so it can alert again at the new end time
        for (const key of Array.from(alertedBookingsRef.current)) {
          if (key.startsWith(`${bookingId}_`)) {
            alertedBookingsRef.current.delete(key);
          }
        }
        setExpiredAlerts((prev) => prev.filter((item) => item._id !== bookingId));
        if (activeAlertSession?._id === bookingId) {
          setActiveAlertSession(null);
        }
        // Update live session & latest booking immediately before next poll
        setActiveSessions((prev) => {
          const exists = prev.some((item) => item._id === bookingId);
          return exists
            ? prev.map((item) => (item._id === bookingId ? res.data : item))
            : [res.data, ...prev];
        });
        setLatestBooking((prev) => (prev && prev._id === bookingId ? res.data : prev));
        refreshSessions();
        return res.data;
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add extra time');
    }
  };

  const handleCompleteSession = async (bookingId) => {
    try {
      const res = await completeSessionTimer(bookingId);
      if (res.success) {
        toast.success('Session marked as completed.');
        if (isOperationsUser && soundEnabled) {
          playTimeEndedSound();
        }
        // Immediately remove completed session from live active list and alerts
        setActiveSessions((prev) => prev.filter((item) => item._id !== bookingId));
        setExpiredAlerts((prev) => prev.filter((item) => item._id !== bookingId));
        if (activeAlertSession?._id === bookingId) {
          setActiveAlertSession(null);
        }
        setLatestBooking((prev) =>
          prev && prev._id === bookingId
            ? { ...prev, bookingStatus: 'completed', sessionStatus: 'completed' }
            : prev
        );
        refreshSessions();
        return res.data;
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to complete session');
    }
  };

  const dismissAlert = (bookingId) => {
    setExpiredAlerts((prev) => prev.filter((item) => item._id !== bookingId));
    if (activeAlertSession?._id === bookingId) {
      setActiveAlertSession(null);
    }
  };

  const dismissNewBookingAlert = (bookingId) => {
    setNewBookingAlerts((prev) => prev.filter((item) => item._id !== bookingId));
  };

  const clearNewBookingAlerts = () => {
    setNewBookingAlerts([]);
  };

  return (
    <SessionTimerContext.Provider
      value={{
        activeSessions,
        latestBooking,
        loadingSessions,
        soundEnabled,
        setSoundEnabled,
        expiredAlerts,
        activeAlertSession,
        setActiveAlertSession,
        dismissAlert,
        newBookingAlerts,
        dismissNewBookingAlert,
        clearNewBookingAlerts,
        handleStartSession,
        handleExtendSession,
        handleCompleteSession,
        refreshSessions
      }}
    >
      {children}
    </SessionTimerContext.Provider>
  );
};

export const useSessionTimer = () => {
  const context = useContext(SessionTimerContext);
  if (!context) {
    throw new Error('useSessionTimer must be used within a SessionTimerProvider');
  }
  return context;
};

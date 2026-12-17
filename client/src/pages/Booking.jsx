import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useSessionTimer } from '../context/SessionTimerContext';
import { saveGuestBookingRef } from '../utils/guestBookingsStorage';
import {
  toVenueYMD,
  VENUE_TIMEZONE,
  validatePersonName,
  validateMobilePhone
} from '../utils/venueDate';
import { getGames, getCachedGames } from '../services/gameService';
import {
  getAvailability,
  calculatePrice,
  createBooking
} from '../services/bookingService';
import confetti from 'canvas-confetti';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  Layers,
  Tag,
  User,
  AlertCircle,
  ShieldCheck,
  X,
  Lock
} from 'lucide-react';

const formatDurationLabel = (mins) => {
  if (mins === 60) return '1 hour';
  if (mins > 60 && mins % 60 === 0) return `${mins / 60} hours`;
  if (mins > 60) return `${mins / 60} hrs`;
  return `${mins} min`;
};

const formatDatePill = (dateStr, index) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const weekday = dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: VENUE_TIMEZONE });
  return {
    top: index === 0 ? 'Today' : weekday,
    num: d,
    bottom: index === 0 ? weekday : dt.toLocaleDateString('en-US', { month: 'short', timeZone: VENUE_TIMEZONE })
  };
};

const formatLocalYMD = (dt) => toVenueYMD(dt);

const formatDisplayTime = (time24) => {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
};

const Booking = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, register } = useAuth();
  const { currencySymbol } = useSettings();
  const { refreshSessions } = useSessionTimer();

  const initialOnlineGames = getCachedGames().filter((g) => g.onlineBookingEnabled);
  const preselectedGameId = searchParams.get('gameId');
  const initialSelectedGame = preselectedGameId
    ? initialOnlineGames.find((g) => g._id === preselectedGameId) || null
    : null;

  const [currentStep, setCurrentStep] = useState(initialSelectedGame ? 2 : 1);
  const [games, setGames] = useState(initialOnlineGames);
  const [loadingGames, setLoadingGames] = useState(initialOnlineGames.length === 0);

  // Selected Booking State
  const [selectedGame, setSelectedGame] = useState(initialSelectedGame);
  const [selectedResource, setSelectedResource] = useState('auto');
  const [selectedDate, setSelectedDate] = useState(() => formatLocalYMD(new Date()));
  const [selectedDuration, setSelectedDuration] = useState(() => {
    if (!initialSelectedGame) return null;
    return Array.isArray(initialSelectedGame.allowedDurations) &&
      initialSelectedGame.allowedDurations.length > 0
      ? initialSelectedGame.allowedDurations[0]
      : initialSelectedGame.minimumDuration || 60;
  });
  const [selectedSlot, setSelectedSlot] = useState(null);

  // Availability State
  const [availableSlots, setAvailableSlots] = useState([]);
  const [gameResources, setGameResources] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState(null);

  // Customer Input
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [accountPassword, setAccountPassword] = useState('');
  const [promoCode, setPromoCode] = useState(searchParams.get('promo') || '');

  // Pricing & Submit State
  const [pricingDetails, setPricingDetails] = useState(null);
  const [calculatingPrice, setCalculatingPrice] = useState(false);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name || '');
      setCustomerEmail((prev) => prev || user.email || '');
      setCustomerPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    const loadGames = async () => {
      try {
        const res = await getGames();
        if (res.success) {
          const activeOnline = res.data.filter((g) => g.onlineBookingEnabled);
          setGames(activeOnline);

          const preselectedId = searchParams.get('gameId');
          if (preselectedId) {
            const found = activeOnline.find((g) => g._id === preselectedId);
            if (found) {
              setSelectedGame((prev) => {
                if (prev && prev._id === found._id) return found;
                handleSelectGame(found);
                return found;
              });
            }
          }
        }
      } catch (err) {
        toast.error('Failed to load games catalog');
      } finally {
        setLoadingGames(false);
      }
    };
    loadGames();
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [currentStep]);

  const handleSelectGame = (game) => {
    setSelectedGame(game);
    const defaultDur =
      Array.isArray(game.allowedDurations) && game.allowedDurations.length > 0
        ? game.allowedDurations[0]
        : game.minimumDuration || 60;
    setSelectedDuration(defaultDur);
    setSelectedSlot(null);
    setSelectedResource('auto');
    setPricingDetails(null);
    setCurrentStep(2);
  };

  // Date pills list (strictly latest 4 days: Today + next 3 days)
  const todayStr = toVenueYMD(new Date());
  const maxDays = Math.min(selectedGame?.advanceBookingDays || 3, 3);
  const [todayY, todayM, todayD] = todayStr.split('-').map(Number);
  const maxDateStr = toVenueYMD(new Date(Date.UTC(todayY, todayM - 1, todayD + maxDays, 12, 0, 0)));

  const datePillOptions = useMemo(() => {
    const list = [];
    const count = Math.min(maxDays + 1, 4);
    for (let i = 0; i < count; i++) {
      list.push(toVenueYMD(new Date(Date.UTC(todayY, todayM - 1, todayD + i, 12, 0, 0))));
    }
    return list;
  }, [maxDays, todayY, todayM, todayD]);

  // Clamp selectedDate inside the 4-day booking window if needed
  useEffect(() => {
    if (selectedDate < todayStr) {
      setSelectedDate(todayStr);
    } else if (selectedDate > maxDateStr) {
      setSelectedDate(maxDateStr);
    }
  }, [selectedDate, todayStr, maxDateStr]);

  // Fetch available slots whenever game, date, duration, or resource changes
  useEffect(() => {
    if (!selectedGame || !selectedDate || !selectedDuration) return;

    const fetchSlots = async () => {
      setLoadingSlots(true);
      setSlotError(null);
      setSelectedSlot(null);
      setShowDetailsModal(false);
      try {
        const res = await getAvailability(
          selectedGame._id,
          selectedDate,
          selectedDuration,
          selectedResource === 'auto' ? null : selectedResource
        );

        if (res.success) {
          const rawList = res.data.allSlots || res.data.slots || [];
          const nowMs = Date.now();
          const [selY, selM, selD] = selectedDate.split('-').map(Number);
          const filteredList = rawList.filter((slot) => {
            if (!slot?.time) return false;
            if (slot.startAt) {
              return new Date(slot.startAt).getTime() > nowMs;
            }
            const [hh, mm] = slot.time.split(':').map(Number);
            const fallbackStartMs = new Date(selY, selM - 1, selD, hh, mm, 0, 0).getTime();
            return fallbackStartMs > nowMs;
          });
          setGameResources(res.data.resources || []);

          if (filteredList.length === 0) {
            setSlotError(res.data.reason || 'No slots remaining on this date.');
            setAvailableSlots([]);
          } else {
            setAvailableSlots(filteredList);
          }
        }
      } catch (err) {
        setSlotError(err.response?.data?.message || 'Error fetching available time slots.');
        setAvailableSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    };

    fetchSlots();
  }, [selectedGame, selectedDate, selectedDuration, selectedResource]);

  // Recalculate price whenever slot/duration/promo changes
  useEffect(() => {
    if (!selectedGame || !selectedDate || !selectedSlot || !selectedDuration) {
      setPricingDetails(null);
      return;
    }

    const fetchPrice = async () => {
      setCalculatingPrice(true);
      try {
        if (!isAuthenticated && promoCode) {
          setPromoCode('');
        }
        const res = await calculatePrice({
          gameId: selectedGame._id,
          resourceId: selectedResource === 'auto' ? null : selectedResource,
          date: selectedDate,
          time: selectedSlot.time,
          durationMinutes: selectedDuration,
          promoCode: isAuthenticated ? promoCode.trim() : ''
        });

        if (res.success) {
          setPricingDetails(res.data);
        }
      } catch (err) {
        console.error('Price calculation error:', err);
      } finally {
        setCalculatingPrice(false);
      }
    };

    fetchPrice();
  }, [selectedGame, selectedDate, selectedSlot, selectedDuration, selectedResource, promoCode, isAuthenticated]);

  const handleOpenDetailsPopup = () => {
    if (!selectedGame || !selectedDuration || !selectedSlot) {
      toast.error('Please pick a date, duration, and available time slot first.');
      return;
    }
    setShowDetailsModal(true);
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();

    if (!selectedGame || !selectedDuration || !selectedSlot) {
      toast.error('Please pick a duration and available time slot.');
      return;
    }

    if (!isAuthenticated) {
      if (!validatePersonName(customerName)) {
        toast.error('Please enter a valid full name (at least 2 letters, no numbers).');
        return;
      }

      if (!validateMobilePhone(customerPhone)) {
        toast.error('Please enter a valid 10-digit mobile number (e.g. +91 98765 43210).');
        return;
      }

      if (accountPassword.trim()) {
        if (!customerEmail.trim() || !/\S+@\S+\.\S+/.test(customerEmail.trim())) {
          toast.error('Please enter a valid Email Address to register your account.');
          return;
        }
        if (accountPassword.trim().length < 6) {
          toast.error('Password must be at least 6 characters long.');
          return;
        }
      }
    }

    setSubmittingBooking(true);
    try {
      if (!isAuthenticated && accountPassword.trim()) {
        const regRes = await register({
          name: customerName.trim(),
          email: customerEmail.trim(),
          phone: customerPhone.trim(),
          password: accountPassword.trim()
        });
        if (!regRes?.success) {
          setSubmittingBooking(false);
          return;
        }
        setAccountPassword('');
      }

      const payload = {
        gameId: selectedGame._id,
        resourceId: selectedResource === 'auto' ? null : selectedResource,
        date: selectedDate,
        time: selectedSlot.time,
        durationMinutes: selectedDuration,
        promoCode: (isAuthenticated || accountPassword.trim()) ? promoCode.trim() : ''
      };

      if (!isAuthenticated && !accountPassword.trim()) {
        payload.customerName = customerName.trim();
        payload.customerPhone = customerPhone.trim();
        if (customerEmail.trim()) {
          payload.customerEmail = customerEmail.trim();
        }
      }

      const res = await createBooking(payload);

      if (res.success) {
        if (res.data?.bookingReference) {
          saveGuestBookingRef(res.data.bookingReference);
        }
        refreshSessions();
        setShowDetailsModal(false);
        try {
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch {}
        toast.success(`Booked! Order ID: ${res.data.orderId || res.data.bookingReference}`);
        navigate(`/booking-confirmation/${res.data.bookingReference}`);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to confirm booking. Please pick another slot.';
      toast.error(msg);
      if (err.response?.status === 409) {
        setSelectedSlot(null);
        setShowDetailsModal(false);
      }
    } finally {
      setSubmittingBooking(false);
    }
  };

  const formattedSelectedDate = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).toLocaleDateString('en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: VENUE_TIMEZONE
    });
  }, [selectedDate]);

  // Estimate rate badge when duration is selected before slot is clicked
  const estimatedRateForDuration = useMemo(() => {
    if (!selectedGame || !selectedDuration) return null;
    const base = Number(selectedGame.pricingConfiguration?.basePrice || 0);
    const unit = selectedGame.pricingConfiguration?.priceUnit || 'per_hour';
    if (unit === 'per_30_min') {
      return Math.round((base * selectedDuration) / 30);
    }
    return Math.round((base * selectedDuration) / 60);
  }, [selectedGame, selectedDuration]);

  return (
    <div className="booking-page py-8">
      <div className="container max-w-4xl mx-auto">
        {/* =================================================================
            STEP 1: "WHAT ARE YOU PLAYING TODAY?" (Video UI)
           ================================================================= */}
        {currentStep === 1 && (
          <div key="booking-step-1" className="panel-reveal-smooth">
            <div className="mb-6">
              <h1 className="text-3xl md-text-4xl font-serif font-extrabold text-main leading-tight">
                What are you <span className="text-burgundy italic">playing</span> today?
              </h1>
              <p className="text-secondary text-sm mt-1">
                Select a game to check live slot times and reserve your table.
              </p>
            </div>

            {loadingGames ? (
              <div className="grid grid-cols-1 md-grid-cols-2 gap-5">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="card p-0 overflow-hidden animate-pulse" style={{ height: '295px' }} />
                ))}
              </div>
            ) : (
              <div className="play-cards-stack">
                {games.map((g) => {
                  const unitLabel = g.pricingConfiguration?.priceUnit === 'per_30_min' ? '30 min' : 'hr';
                  return (
                    <div
                      key={g._id}
                      onClick={() => handleSelectGame(g)}
                      className="play-card"
                    >
                      <div className="play-card-img-wrap">
                        <img src={g.coverImage} alt={g.name} />
                        <div className="game-card-badge-top">
                          <span className="badge badge-gold">{g.category}</span>
                        </div>
                      </div>

                      <div className="play-card-body">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="font-serif font-extrabold text-lg text-main uppercase truncate">
                              {g.name}
                            </h3>
                            <p className="text-xs text-secondary line-clamp-2 mt-0.5">
                              {g.shortDescription}
                            </p>
                          </div>
                          <span className="play-card-circle-btn">
                            <ArrowRight size={18} />
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-color">
                          <span className="text-xs text-muted">Starting from</span>
                          <span className="font-serif font-bold text-base text-burgundy">
                            {currencySymbol}{g.pricingConfiguration?.basePrice}
                            <span className="text-xs text-muted font-normal">/{unitLabel}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =================================================================
            STEP 2: SINGLE-SCROLL DATE, DURATION, TABLE & TIME SELECTION
           ================================================================= */}
        {currentStep === 2 && selectedGame && (
          <div className="booking-stack-shell">
            <div key={`booking-step-2-${selectedGame._id}`} className="panel-reveal-smooth">
            {/* Top Navigation Bar */}
            <div className="flex items-center gap-3 mb-4">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="menu-circle-btn"
                title="Back to games"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="min-w-0">
                <h1 className="font-serif font-extrabold text-xl md-text-2xl text-main uppercase truncate">
                  {selectedGame.name}
                </h1>
                <p className="text-xs text-secondary">
                  Select date, duration &amp; live time slot
                </p>
              </div>
            </div>

            {/* Game Preview Header Card */}
            <div className="booking-glass-block p-0 overflow-hidden mb-4">
              <div style={{ height: '145px', position: 'relative' }}>
                <img
                  src={selectedGame.coverImage}
                  alt={selectedGame.name}
                  className="w-full h-full object-cover"
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(to top, rgba(45, 4, 16, 0.78), rgba(45, 4, 16, 0.12))',
                    padding: '1rem 1.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end'
                  }}
                >
                  <span className="text-xs font-bold uppercase tracking-wider" style={{ color: '#F6DFAF' }}>
                    {selectedGame.category}
                  </span>
                  <p className="text-xs text-white opacity-90 line-clamp-2">
                    {selectedGame.shortDescription}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {/* 1. DATE PILLS CARD */}
              <div className="booking-glass-block">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-bold text-sm text-main">Date</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-burgundy">
                      {formattedSelectedDate}
                    </span>
                    <label
                      className="text-xs text-gold cursor-pointer inline-flex items-center"
                      title="Choose custom date"
                    >
                      <Calendar size={14} />
                      <input
                        type="date"
                        min={todayStr}
                        max={maxDateStr}
                        value={selectedDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          if (val < todayStr) setSelectedDate(todayStr);
                          else if (val > maxDateStr) setSelectedDate(maxDateStr);
                          else setSelectedDate(val);
                        }}
                        style={{
                          position: 'absolute',
                          opacity: 0,
                          width: '1px',
                          height: '1px',
                          pointerEvents: 'none'
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="date-pills-row">
                  {datePillOptions.map((dStr, idx) => {
                    const pill = formatDatePill(dStr, idx);
                    const isActive = selectedDate === dStr;
                    return (
                      <button
                        key={dStr}
                        type="button"
                        onClick={() => setSelectedDate(dStr)}
                        className={`date-pill-btn ${isActive ? 'active' : ''}`}
                      >
                        <span className="text-xxs text-muted font-semibold">{pill.top}</span>
                        <span className="text-base font-extrabold text-main">{pill.num}</span>
                        <span className="text-xxs text-secondary">{pill.bottom}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. DURATION CARD */}
              <div className="booking-glass-block">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-bold text-sm text-main">Duration</span>
                  <span className="text-xs font-semibold text-gold">
                    {selectedDuration
                      ? `${formatDurationLabel(selectedDuration)} • ${currencySymbol}${estimatedRateForDuration}`
                      : 'Choose a length'}
                  </span>
                </div>

                <div className="duration-pill-grid">
                  {selectedGame.allowedDurations?.map((dur) => {
                    const isActive = selectedDuration === dur;
                    return (
                      <button
                        key={dur}
                        type="button"
                        onClick={() => setSelectedDuration(dur)}
                        className={`duration-choice-pill ${isActive ? 'active' : ''}`}
                      >
                        {isActive && <Check size={15} />}
                        <span>{formatDurationLabel(dur)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. TABLE / STATION CARD */}
              {gameResources.length > 0 && (
                <div className="booking-glass-block">
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-sm text-main flex items-center gap-1.5">
                      <Layers size={15} className="text-burgundy" />
                      <span>Table / Station</span>
                    </span>
                    <span className="text-xs text-muted">
                      {selectedResource === 'auto' ? 'Auto-Assign Best Free Table' : 'Specific Table'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedResource('auto')}
                      className={`btn btn-xs rounded-full ${
                        selectedResource === 'auto' ? 'btn-primary' : 'btn-outline'
                      }`}
                    >
                      Auto-Assign Best Table
                    </button>
                    {gameResources.map((r) => (
                      <button
                        key={r._id}
                        type="button"
                        onClick={() => setSelectedResource(r._id)}
                        className={`btn btn-xs rounded-full ${
                          selectedResource === r._id ? 'btn-primary' : 'btn-outline'
                        }`}
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. TIME SLOTS CARD */}
              <div className="booking-glass-block">
                <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                  <span className="font-bold text-sm text-main">Time Slots</span>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    {availableSlots.length > 0 && (
                      <span className="text-xxs font-semibold text-secondary">
                        <span className="text-success font-bold">
                          {availableSlots.filter((s) => !s.isBooked && s.isAvailable !== false).length} Available
                        </span>
                        {' • '}
                        <span className="text-danger font-bold">
                          {availableSlots.filter((s) => s.isBooked || s.isAvailable === false).length} Booked
                        </span>
                      </span>
                    )}
                    <span className="text-xs font-semibold text-burgundy">
                      {selectedSlot
                        ? `${formatDisplayTime(selectedSlot.time)} – ${formatDisplayTime(selectedSlot.endTime)}`
                        : 'Choose a slot'}
                    </span>
                  </div>
                </div>

                {!selectedDuration ? (
                  <div className="text-center py-6 text-secondary">
                    <Clock size={22} className="mx-auto text-gold mb-1.5" />
                    <p className="text-xs font-bold text-main">Pick a duration first</p>
                    <p className="text-xs text-muted mt-0.5">
                      Available times depend on how long you&apos;d like to play.
                    </p>
                  </div>
                ) : loadingSlots ? (
                  <div className="text-center py-6 text-muted text-xs">
                    Checking live table availability...
                  </div>
                ) : slotError ? (
                  <div className="p-4 text-center bg-secondary rounded-lg border border-color">
                    <AlertCircle size={20} className="text-warning mx-auto mb-1" />
                    <p className="text-xs font-bold text-main">{slotError}</p>
                  </div>
                ) : availableSlots.length === 0 ? (
                  <div className="p-4 text-center bg-secondary rounded-lg border border-color">
                    <p className="text-xs text-secondary">
                      No slots free for this duration on {formattedSelectedDate}.
                    </p>
                  </div>
                ) : (
                  <div className="time-slots-grid">
                    {availableSlots.map((slot) => {
                      const isBooked = slot.isBooked || slot.isAvailable === false;
                      const isSelected = !isBooked && selectedSlot?.time === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={isBooked}
                          onClick={() => {
                            if (isBooked) return;
                            setSelectedSlot(slot);
                          }}
                          className={`time-slot-pill ${isBooked ? 'booked' : isSelected ? 'selected' : ''}`}
                          title={
                            isBooked
                              ? `${formatDisplayTime(slot.time)} – ${formatDisplayTime(slot.endTime)} is already booked`
                              : `${formatDisplayTime(slot.time)} – ${formatDisplayTime(slot.endTime)} (${slot.availableCount} free)`
                          }
                        >
                          <span className="slot-time-text">{formatDisplayTime(slot.time)}</span>
                          <span className="slot-range-sub">
                            to {formatDisplayTime(slot.endTime)}
                          </span>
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
              </div>
            </div>
            </div>

            {/* Sticky Bottom Floating Bar with Next Button */}
            <div className="booking-sticky-bar">
              <div className="min-w-0">
                {!selectedSlot ? (
                  <>
                    <p className="font-bold text-sm text-main truncate">Select a time slot</p>
                    <p className="text-xs text-secondary truncate">
                      {estimatedRateForDuration
                        ? `${currencySymbol}${estimatedRateForDuration} total`
                        : 'Pick date, duration & time above'}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-bold text-sm text-burgundy truncate">
                      {selectedGame.name} • {formatDisplayTime(selectedSlot.time)}
                    </p>
                    <p className="text-xs text-secondary truncate">
                      {calculatingPrice
                        ? 'Calculating...'
                        : `${formattedSelectedDate} • ${currencySymbol}${pricingDetails?.totalAmount ?? estimatedRateForDuration}`}
                      {pricingDetails?.discountAmount > 0 && ` (Saved ${currencySymbol}${pricingDetails.discountAmount})`}
                    </p>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={handleOpenDetailsPopup}
                disabled={!selectedSlot || !selectedDuration}
                className="booking-sticky-next-btn"
                title={selectedSlot ? 'Next: Enter details & confirm booking' : 'Select a time slot first'}
              >
                <span>Next</span>
                <ArrowRight size={17} />
              </button>
            </div>

            {/* Step 3 Popup: Responsive Portal Modal above Navbar & WhatsApp */}
            {showDetailsModal &&
              selectedSlot &&
              typeof document !== 'undefined' &&
              createPortal(
                <div
                  className="modal-overlay"
                  onClick={() => {
                    if (!submittingBooking) setShowDetailsModal(false);
                  }}
                >
                  <div
                    className="modal-content modal-content--booking"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="modal-header">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <User size={17} className="text-burgundy flex-shrink-0" />
                        <h3 className="font-serif font-bold text-base md-text-lg text-main truncate">
                          {isAuthenticated ? 'Confirm Booking' : 'Your Booking Details'}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowDetailsModal(false)}
                        disabled={submittingBooking}
                        className="menu-circle-btn flex-shrink-0"
                        style={{ width: '34px', height: '34px' }}
                        aria-label="Close booking details popup"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <form onSubmit={handleConfirmBooking} className="modal-booking-form">
                      <div className="modal-body flex flex-col gap-3">
                        {/* Compact Selected Slot Summary */}
                        <div className="p-3 bg-secondary rounded-lg border border-color flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-sm text-main truncate">{selectedGame.name}</p>
                            <p className="text-xs text-secondary">
                              {formattedSelectedDate} • {formatDisplayTime(selectedSlot.time)} ({formatDurationLabel(selectedDuration)})
                            </p>
                            <p className="text-xxs text-muted mt-0.5 truncate">
                              {selectedResource === 'auto'
                                ? 'Auto-Assigned Best Free Table'
                                : gameResources.find((r) => r._id === selectedResource)?.name || 'Selected Table'}
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            {pricingDetails?.discountAmount > 0 && (
                              <span className="text-xs text-muted line-through mr-1.5">
                                {currencySymbol}{pricingDetails.subtotal}
                              </span>
                            )}
                            <span className="font-serif font-extrabold text-lg text-burgundy block">
                              {calculatingPrice
                                ? '...'
                                : `${currencySymbol}${pricingDetails?.totalAmount ?? estimatedRateForDuration ?? selectedGame.pricingConfiguration?.basePrice}`}
                            </span>
                            {pricingDetails?.discountAmount > 0 && (
                              <span className="text-xxs text-success font-semibold block">
                                Saved {currencySymbol}{pricingDetails.discountAmount}
                              </span>
                            )}
                          </div>
                        </div>

                        {isAuthenticated ? (
                          <div className="p-3 bg-secondary rounded-lg border border-success flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-2 text-xs min-w-0">
                              <ShieldCheck size={16} className="text-success flex-shrink-0" />
                              <div className="min-w-0">
                                <strong className="text-main block truncate">Booking as {user?.name || 'Member'}</strong>
                                <span className="text-secondary block truncate">
                                  Using your saved profile ({user?.phone || user?.email})
                                </span>
                              </div>
                            </div>
                            <span className="badge badge-success">1-Tap Ready</span>
                          </div>
                        ) : (
                          <>
                            <div className="p-2.5 bg-secondary rounded-lg border border-color flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-xs text-secondary">
                                Book as guest, or enter a password below to register &amp; auto-login.
                              </span>
                              <Link
                                to="/login"
                                state={{ from: { pathname: '/book', search: `?gameId=${selectedGame._id}` } }}
                                className="text-xs font-semibold text-burgundy underline flex-shrink-0"
                              >
                                Sign In
                              </Link>
                            </div>

                            <div className="grid grid-cols-1 md-grid-cols-2 gap-3">
                              <div className="form-group mb-0">
                                <label className="form-label text-xs">Full Name *</label>
                                <input
                                  type="text"
                                  required
                                  minLength={2}
                                  maxLength={60}
                                  placeholder="Your Name"
                                  value={customerName}
                                  onChange={(e) => setCustomerName(e.target.value)}
                                  className="form-control"
                                />
                                {customerName.trim() && !validatePersonName(customerName) && (
                                  <span className="text-xxs text-danger font-semibold mt-1 block">
                                    Enter at least 2 letters (no numbers).
                                  </span>
                                )}
                              </div>
                              <div className="form-group mb-0">
                                <label className="form-label text-xs">Mobile Number *</label>
                                <input
                                  type="tel"
                                  required
                                  placeholder="+91 98765 43210"
                                  value={customerPhone}
                                  onChange={(e) => setCustomerPhone(e.target.value)}
                                  className="form-control"
                                />
                                {customerPhone.trim() && !validateMobilePhone(customerPhone) && (
                                  <span className="text-xxs text-danger font-semibold mt-1 block">
                                    Enter a valid 10-digit mobile number.
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md-grid-cols-2 gap-3">
                              <div className="form-group mb-0">
                                <label className="form-label text-xs">
                                  Email Address {accountPassword.trim() ? '*' : '(Optional)'}
                                </label>
                                <input
                                  type="email"
                                  required={Boolean(accountPassword.trim())}
                                  placeholder="you@example.com"
                                  value={customerEmail}
                                  onChange={(e) => setCustomerEmail(e.target.value)}
                                  className="form-control"
                                />
                              </div>
                              <div className="form-group mb-0">
                                <label className="form-label text-xs flex items-center gap-1">
                                  <Lock size={12} className="text-burgundy" />
                                  <span>Password (Optional to Register)</span>
                                </label>
                                <input
                                  type="password"
                                  placeholder="Min 6 chars — auto-signs you in"
                                  value={accountPassword}
                                  onChange={(e) => setAccountPassword(e.target.value)}
                                  className="form-control"
                                />
                              </div>
                            </div>
                          </>
                        )}

                        {/* Promo / Coupon Code (Registered / Signed-In Members Only) */}
                        {isAuthenticated && (
                          <div className="form-group mb-0">
                            <label className="form-label text-xs flex items-center gap-1">
                              <Tag size={12} className="text-gold" /> Promo / Coupon Code (Optional)
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. CUE50 or LOUNGE20"
                              value={promoCode}
                              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                              className="form-control font-mono uppercase"
                            />
                            {promoCode.trim() && pricingDetails && (
                              pricingDetails.discountAmount > 0 ? (
                                <span className="text-xxs mt-1 block font-semibold text-success">
                                  {pricingDetails.promoMessage ||
                                    `Coupon '${promoCode.trim()}' applied! Saving ${currencySymbol}${pricingDetails.discountAmount}.`}
                                </span>
                              ) : pricingDetails.promoStatus === 'invalid' && pricingDetails.promoMessage ? (
                                <span className="text-xxs mt-1 block font-semibold text-danger">
                                  {pricingDetails.promoMessage}
                                </span>
                              ) : null
                            )}
                          </div>
                        )}

                        <div className="p-2.5 bg-secondary rounded-lg border border-color flex items-center gap-2 text-xs text-secondary">
                          <ShieldCheck size={16} className="text-success flex-shrink-0" />
                          <span>
                            Total Payable: <strong className="text-main">{currencySymbol}
                            {pricingDetails?.totalAmount ?? estimatedRateForDuration ?? selectedGame.pricingConfiguration?.basePrice}</strong> (Cash or UPI at desk)
                          </span>
                        </div>
                      </div>

                      <div className="modal-footer">
                        <button
                          type="button"
                          onClick={() => setShowDetailsModal(false)}
                          disabled={submittingBooking}
                          className="btn btn-outline btn-sm"
                        >
                          Back
                        </button>
                        <button
                          type="submit"
                          disabled={submittingBooking}
                          className="btn btn-primary btn-sm flex items-center gap-1.5"
                        >
                          <span>
                            {submittingBooking
                              ? accountPassword.trim() && !isAuthenticated
                                ? 'Registering & Booking...'
                                : 'Booking...'
                              : accountPassword.trim() && !isAuthenticated
                              ? 'Register & Proceed'
                              : 'Proceed Booking'}
                          </span>
                          <ArrowRight size={15} />
                        </button>
                      </div>
                    </form>
                  </div>
                </div>,
                document.body
              )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Booking;

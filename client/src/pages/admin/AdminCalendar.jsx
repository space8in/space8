import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  getAdminBookings,
  getAdminGames,
  getAdminResources
} from '../../services/adminService';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import {
  toVenueYMD,
  formatVenueTime,
  formatVenueDateTime,
  VENUE_TIMEZONE
} from '../../utils/venueDate';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Eye,
  User,
  Phone,
  X
} from 'lucide-react';
import toast from 'react-hot-toast';

const toLocalDateStr = (val) => toVenueYMD(val);

const formatDisplayDate = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: VENUE_TIMEZONE
  });
};

const AdminCalendar = () => {
  const { currencySymbol } = useSettings();
  const { isAdmin } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('month'); // 'month', 'week', 'day'
  const [bookings, setBookings] = useState([]);
  const [games, setGames] = useState([]);
  const [resources, setResources] = useState([]);
  const [selectedGameFilter, setSelectedGameFilter] = useState('');
  const [selectedResourceFilter, setSelectedResourceFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Selected day full booking list modal window
  const [selectedDayStr, setSelectedDayStr] = useState(null);
  const [dayStatusFilter, setDayStatusFilter] = useState('all');

  // Single booking inspector modal
  const [inspectBooking, setInspectBooking] = useState(null);

  useEffect(() => {
    const loadPrereqs = async () => {
      try {
        const [gRes, rRes] = await Promise.all([getAdminGames(), getAdminResources()]);
        if (gRes.success) setGames(gRes.data);
        if (rRes.success) setResources(rRes.data);
      } catch {
        // Ignore non-critical filter load error
      }
    };
    loadPrereqs();
  }, []);

  const fetchCalendarBookings = async () => {
    setLoading(true);
    try {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();

      const startDate = new Date(year, month - 1, 20).toISOString();
      const endDate = new Date(year, month + 2, 10).toISOString();

      const params = {
        startDate,
        endDate,
        limit: 500
      };

      if (selectedGameFilter) params.gameId = selectedGameFilter;
      if (selectedResourceFilter) params.resourceId = selectedResourceFilter;

      const res = await getAdminBookings(params);
      if (res.success) {
        setBookings(res.data || []);
      }
    } catch (err) {
      toast.error('Failed to load calendar appointments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalendarBookings();
  }, [currentDate, selectedGameFilter, selectedResourceFilter]);

  const getBookingsForDate = (dateStr) =>
    bookings
      .filter((b) => toLocalDateStr(b.startAt) === dateStr)
      .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

  const openDayWindow = (dateStr) => {
    setDayStatusFilter('all');
    setSelectedDayStr(dateStr);
  };

  // Calendar Navigation
  const prevPeriod = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    } else if (viewMode === 'week') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 7);
      setCurrentDate(d);
    } else {
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 1);
      setCurrentDate(d);
    }
  };

  const nextPeriod = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    } else if (viewMode === 'week') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + 7);
      setCurrentDate(d);
    } else {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + 1);
      setCurrentDate(d);
    }
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = toLocalDateStr(new Date());

  // Build Month grid cells
  const calendarDays = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarDays.push({ dayNumber: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarDays.push({
      dayNumber: d,
      dateStr: dStr,
      bookings: getBookingsForDate(dStr)
    });
  }

  // Build Week days around currentDate
  const weekStart = new Date(currentDate);
  weekStart.setDate(currentDate.getDate() - currentDate.getDay());
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    const dStr = toLocalDateStr(d);
    return {
      dayNumber: d.getDate(),
      label: formatDisplayDate(dStr).split(',').slice(0, 2).join(','),
      dateStr: dStr,
      bookings: getBookingsForDate(dStr)
    };
  });

  const currentDayStr = toLocalDateStr(currentDate);
  const currentDayBookings = getBookingsForDate(currentDayStr);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const selectedDayBookings = selectedDayStr
    ? getBookingsForDate(selectedDayStr).filter(
        (b) => dayStatusFilter === 'all' || b.bookingStatus === dayStatusFilter
      )
    : [];

  const renderStatusBadge = (status) => {
    if (status === 'confirmed') return 'badge-success';
    if (status === 'completed') return 'badge-gold';
    if (status === 'cancelled' || status === 'no_show') return 'badge-danger';
    return 'badge-warning';
  };

  return (
    <div className="admin-calendar-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Visual Schedule</span>
          <h1 className="text-3xl font-serif">Booking Calendar</h1>
          <p className="text-secondary text-sm mt-0.5">
            Click any date on the calendar to view that day&apos;s full booking list in order of time.
          </p>
        </div>

        {/* View Mode & Period Navigation */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1 bg-secondary p-1 rounded-md border border-color">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`btn btn-sm ${viewMode === 'month' ? 'btn-gold' : 'btn-outline'}`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`btn btn-sm ${viewMode === 'week' ? 'btn-gold' : 'btn-outline'}`}
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`btn btn-sm ${viewMode === 'day' ? 'btn-gold' : 'btn-outline'}`}
            >
              Day
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={prevPeriod} className="btn btn-outline btn-sm p-2">
              <ChevronLeft size={16} />
            </button>
            <span className="font-serif font-bold text-base px-2">
              {viewMode === 'day'
                ? formatDisplayDate(currentDayStr)
                : `${monthNames[month]} ${year}`}
            </span>
            <button type="button" onClick={nextPeriod} className="btn btn-outline btn-sm p-2">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card mb-6 p-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={selectedGameFilter}
              onChange={(e) => setSelectedGameFilter(e.target.value)}
              className="form-select text-sm"
              style={{ width: 'auto', minWidth: '150px', maxWidth: '100%' }}
            >
              <option value="">All Games</option>
              {games.map((g) => (
                <option key={g._id} value={g._id}>{g.name}</option>
              ))}
            </select>

            <select
              value={selectedResourceFilter}
              onChange={(e) => setSelectedResourceFilter(e.target.value)}
              className="form-select text-sm"
              style={{ width: 'auto', minWidth: '170px', maxWidth: '100%' }}
            >
              <option value="">All Tables / Resources</option>
              {resources.map((r) => (
                <option key={r._id} value={r._id}>{r.name} ({r.resourceCode})</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-4 text-xs text-secondary flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-success inline-block" /> Confirmed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-primary-burgundy inline-block" /> Completed
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-danger inline-block" /> Cancelled
            </span>
          </div>
        </div>
      </div>

      {loading && (
        <div className="text-center py-6 text-xs text-muted">Refreshing calendar appointments...</div>
      )}

      {/* MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="card p-0 overflow-hidden">
          <div className="table-responsive">
            <div style={{ minWidth: '720px' }}>
              <div className="grid grid-cols-7 text-center bg-secondary py-2 border-b border-color text-xs font-bold text-gold uppercase tracking-wider">
                <div>Sun</div>
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
              </div>

              <div className="grid grid-cols-7 auto-rows-fr">
                {calendarDays.map((cell, idx) => {
                  if (!cell.dayNumber) {
                    return (
                      <div
                        key={idx}
                        className="bg-secondary/40 border-r border-b border-color min-h-28 p-2"
                      />
                    );
                  }

                  const isToday = todayStr === cell.dateStr;

                  return (
                    <div
                      key={idx}
                      onClick={() => openDayWindow(cell.dateStr)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && openDayWindow(cell.dateStr)}
                      className={`border-r border-b border-color min-h-28 p-2 flex flex-col justify-between transition-colors hover:bg-secondary/70 cursor-pointer ${
                        isToday ? 'bg-secondary/80 border-gold' : ''
                      }`}
                      title={`Click to view all bookings on ${cell.dateStr}`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday ? 'bg-primary-burgundy text-white font-extrabold' : 'text-main'
                          }`}
                        >
                          {cell.dayNumber}
                        </span>
                        {cell.bookings.length > 0 && (
                          <span className="text-xs text-gold font-bold">
                            {cell.bookings.length} {cell.bookings.length === 1 ? 'booking' : 'bookings'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-1 overflow-y-auto max-h-24">
                        {cell.bookings.slice(0, 3).map((b) => {
                          const time = formatVenueTime(b.startAt);

                          const bgPill =
                            b.bookingStatus === 'confirmed'
                              ? 'bg-success text-white'
                              : b.bookingStatus === 'cancelled'
                              ? 'bg-danger text-white'
                              : 'bg-primary-burgundy text-white';

                          return (
                            <button
                              key={b._id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectBooking(b);
                              }}
                              className={`text-left text-xs px-1.5 py-0.5 rounded truncate font-medium flex items-center gap-1 cursor-pointer ${bgPill}`}
                              style={{ border: 'none' }}
                              title={`${time} - ${b.customerName} (${b.resourceId?.resourceCode || 'Table'})`}
                            >
                              <span className="font-mono text-xs">{time}</span>
                              <span className="truncate">{b.customerName}</span>
                            </button>
                          );
                        })}
                        {cell.bookings.length > 3 && (
                          <span className="text-xxs text-burgundy font-bold px-1">
                            +{cell.bookings.length - 3} more — click date
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md-grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const isToday = day.dateStr === todayStr;
            return (
              <div
                key={day.dateStr}
                onClick={() => openDayWindow(day.dateStr)}
                className={`card p-3 cursor-pointer hover:border-gold transition-all ${
                  isToday ? 'border-gold bg-secondary/70' : ''
                }`}
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-color">
                  <span className="font-bold text-xs text-main">{day.label}</span>
                  <span className="badge badge-gold text-xxs">{day.bookings.length}</span>
                </div>
                {day.bookings.length === 0 ? (
                  <p className="text-xs text-muted py-4 text-center">No bookings</p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {day.bookings.map((b) => (
                      <button
                        key={b._id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectBooking(b);
                        }}
                        className="text-left p-1.5 rounded bg-secondary border border-color text-xs hover:border-gold"
                      >
                        <span className="font-mono font-bold text-gold block">
                          {formatVenueTime(b.startAt)}
                        </span>
                        <span className="font-semibold text-main block truncate">{b.customerName}</span>
                        <span className="text-xxs text-secondary block truncate">{b.resourceId?.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* DAY VIEW */}
      {viewMode === 'day' && (
        <div className="card p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-color">
            <div>
              <h2 className="font-serif font-bold text-xl text-main">{formatDisplayDate(currentDayStr)}</h2>
              <p className="text-xs text-secondary">{currentDayBookings.length} booking(s) scheduled</p>
            </div>
          </div>

          {currentDayBookings.length === 0 ? (
            <div className="text-center py-12 text-muted text-sm">
              No bookings found for {formatDisplayDate(currentDayStr)}.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {currentDayBookings.map((b) => (
                <div
                  key={b._id}
                  className="p-3.5 rounded-lg bg-secondary border border-color flex items-center justify-between flex-wrap gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono font-bold text-sm text-gold">
                        {formatVenueTime(b.startAt)} –{' '}
                        {formatVenueTime(b.endAt)}
                      </span>
                      <span className={`badge ${renderStatusBadge(b.bookingStatus)} text-xxs uppercase`}>
                        {b.bookingStatus}
                      </span>
                    </div>
                    <p className="font-bold text-main text-sm">
                      {b.customerName} <span className="text-xs text-secondary font-normal">({b.customerPhone})</span>
                    </p>
                    <p className="text-xs text-secondary">
                      {b.gameId?.name} • <strong className="text-gold">{b.resourceId?.name}</strong> • {b.bookingReference}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {isAdmin && (
                      <span className="font-serif font-bold text-gold text-base">
                        {currencySymbol}{b.totalAmount}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setInspectBooking(b)}
                      className="btn btn-outline btn-xs flex items-center gap-1"
                    >
                      <Eye size={13} />
                      <span>Details</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FULL DAY BOOKINGS WINDOW MODAL (Portaled above sidebar & navbar) */}
      {selectedDayStr &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setSelectedDayStr(null)}>
            <div
              className="modal-content"
              style={{ maxWidth: 'min(760px, calc(100vw - 1.5rem))' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="badge badge-gold text-xxs mb-1">Selected Date Schedule</span>
                  <h3 className="font-serif font-bold text-lg md-text-xl text-main flex items-center gap-2">
                    <CalendarIcon size={18} className="text-gold flex-shrink-0" />
                    <span className="truncate">{formatDisplayDate(selectedDayStr)}</span>
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDayStr(null)}
                  className="btn btn-outline btn-sm flex-shrink-0"
                  aria-label="Close day bookings window"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="modal-body">
                {/* Day Filter Pills */}
                <div className="flex items-center justify-between flex-wrap gap-2 mb-4 pb-3 border-b border-color">
                  <span className="text-xs text-secondary font-semibold">
                    Showing {selectedDayBookings.length} booking(s) for this date only (chronological order)
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {['all', 'confirmed', 'completed', 'cancelled'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setDayStatusFilter(st)}
                        className={`btn btn-xs capitalize ${
                          dayStatusFilter === st ? 'btn-gold' : 'btn-outline'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scrollable Full Booking List for Clicked Day */}
                <div className="flex flex-col gap-3 max-h-96 overflow-y-auto pr-1">
                  {selectedDayBookings.length === 0 ? (
                    <div className="text-center py-12 text-secondary text-sm">
                      No {dayStatusFilter !== 'all' ? dayStatusFilter : ''} bookings scheduled on {formatDisplayDate(selectedDayStr)}.
                    </div>
                  ) : (
                    selectedDayBookings.map((b, index) => {
                      const startLabel = formatVenueTime(b.startAt);
                      const endLabel = formatVenueTime(b.endAt);

                      return (
                        <div
                          key={b._id}
                          className="p-3.5 rounded-lg bg-secondary border border-color flex items-center justify-between flex-wrap gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className="badge badge-gold text-xxs font-mono">#{index + 1}</span>
                              <span className="font-mono font-bold text-sm text-main flex items-center gap-1">
                                <Clock size={13} className="text-gold" />
                                {startLabel} – {endLabel} ({b.durationMinutes}m{b.extraMinutes > 0 ? ` +${b.extraMinutes}m` : ''})
                              </span>
                              <span className={`badge ${renderStatusBadge(b.bookingStatus)} text-xxs uppercase`}>
                                {b.bookingStatus}
                              </span>
                            </div>

                            <div className="flex items-center gap-4 flex-wrap text-xs text-secondary mt-1">
                              <span className="font-bold text-main flex items-center gap-1">
                                <User size={12} className="text-gold" /> {b.customerName}
                              </span>
                              <span className="flex items-center gap-1">
                                <Phone size={12} /> {b.customerPhone}
                              </span>
                              <span className="flex items-center gap-1">
                                <Layers size={12} className="text-gold" />
                                {b.gameId?.name || 'Game'} • <strong className="text-gold">{b.resourceId?.name || 'Table'}</strong>
                              </span>
                            </div>

                            <p className="text-xxs text-muted font-mono mt-1">
                              {b.orderId || b.bookingReference}
                              {b.orderId && ` (${b.bookingReference})`}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {isAdmin && (
                              <div className="text-right mr-2">
                                <span className="font-serif font-bold text-gold block">
                                  {currencySymbol}{b.totalAmount}
                                </span>
                                <span className="text-xxs uppercase text-muted">{b.paymentStatus}</span>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => setInspectBooking(b)}
                              className="btn btn-outline btn-xs flex items-center gap-1"
                            >
                              <Eye size={13} />
                              <span>Inspect</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => setSelectedDayStr(null)}
                  className="btn btn-outline btn-sm"
                >
                  Close Window
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Inspect Booking Modal (Portaled above sidebar & navbar) */}
      {inspectBooking &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setInspectBooking(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold truncate">
                  Reservation: {inspectBooking.orderId || inspectBooking.bookingReference}
                </h3>
                <button type="button" onClick={() => setInspectBooking(null)} className="btn btn-outline btn-sm">
                  ✕
                </button>
              </div>

              <div className="modal-body text-sm flex flex-col gap-3">
                <div className="p-3 bg-secondary rounded border border-color">
                  <p className="font-bold text-main">{inspectBooking.customerName}</p>
                  <p className="text-xs text-secondary">{inspectBooking.customerPhone} • {inspectBooking.customerEmail}</p>
                </div>

                <div className="flex justify-between py-1 border-b border-color gap-2">
                  <span className="text-secondary">Game &amp; Table:</span>
                  <span className="font-bold text-gold text-right">
                    {inspectBooking.gameId?.name} ({inspectBooking.resourceId?.name})
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-color gap-2">
                  <span className="text-secondary">Start Time:</span>
                  <span className="font-bold text-right">
                    {formatVenueDateTime(inspectBooking.startAt)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-color gap-2">
                  <span className="text-secondary">Duration:</span>
                  <span className="font-bold">{inspectBooking.durationMinutes} Minutes</span>
                </div>
                <div className="flex justify-between py-1 border-b border-color gap-2">
                  <span className="text-secondary">Status:</span>
                  <span className={`badge ${renderStatusBadge(inspectBooking.bookingStatus)} uppercase`}>
                    {inspectBooking.bookingStatus}
                  </span>
                </div>
                {isAdmin && (
                  <div className="flex justify-between py-1 border-b border-color gap-2">
                    <span className="text-secondary">Total Amount:</span>
                    <span className="font-serif font-bold text-gold text-lg">
                      {currencySymbol}{inspectBooking.totalAmount}
                    </span>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => setInspectBooking(null)}
                  className="btn btn-outline btn-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default AdminCalendar;

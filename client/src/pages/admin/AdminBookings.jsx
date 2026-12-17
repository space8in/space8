import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  getAdminBookings,
  createAdminBooking,
  updateAdminBookingStatus,
  getAdminGames,
  getAdminResources
} from '../../services/adminService';
import { calculatePrice } from '../../services/bookingService';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import { useSessionTimer } from '../../context/SessionTimerContext';
import LatestBookingCard from '../../components/booking/LatestBookingCard';
import ActiveTableTimersDesk from '../../components/admin/ActiveTableTimersDesk';
import {
  toVenueYMD,
  toVenueTime24,
  formatVenueDate,
  formatVenueTime,
  formatVenueDateTime,
  buildTelUrl
} from '../../utils/venueDate';
import { downloadBookingBill, openWhatsAppTicket } from '../../utils/bookingBill';
import {
  CalendarCheck,
  Search,
  PlusCircle,
  Download,
  Filter,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  Play,
  User,
  Phone,
  PhoneCall,
  MessageCircle,
  Mail,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Banknote,
  Smartphone,
  ArrowLeft,
  RotateCcw,
  AlertTriangle,
  Hourglass
} from 'lucide-react';
import toast from 'react-hot-toast';

const AdminBookings = () => {
  const { currencySymbol, settings } = useSettings();
  const { isAdmin } = useAuth();
  const {
    latestBooking,
    handleStartSession,
    handleExtendSession,
    handleCompleteSession,
    dismissAlert,
    refreshSessions
  } = useSessionTimer();
  const [bookings, setBookings] = useState([]);
  const [games, setGames] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [gameFilter, setGameFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Manual Booking Modal (2-step if paymentStatus === 'paid')
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualStep, setManualStep] = useState('details'); // 'details' | 'payment'
  const [manualForm, setManualForm] = useState({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    gameId: '',
    resourceId: 'auto',
    date: toVenueYMD(new Date()),
    time: toVenueTime24(new Date()),
    durationMinutes: 60,
    totalAmount: '',
    bookingStatus: 'confirmed',
    paymentStatus: 'unpaid',
    paymentMode: 'upi',
    amountReceived: '',
    paymentReference: '',
    notes: 'Direct walk-in manual reservation'
  });
  const [calculatedAmount, setCalculatedAmount] = useState(0);
  const [calculatingManualPrice, setCalculatingManualPrice] = useState(false);
  const [creatingBooking, setCreatingBooking] = useState(false);

  // Collect Payment Modal State (for unpaid existing bookings)
  const [collectPaymentBooking, setCollectPaymentBooking] = useState(null);
  const [collectMode, setCollectMode] = useState('upi');
  const [collectAmountReceived, setCollectAmountReceived] = useState('');
  const [collectReference, setCollectReference] = useState('');
  const [collectingPayment, setCollectingPayment] = useState(false);

  // Admin Cancel & Refund Modal State
  const [cancelRefundBooking, setCancelRefundBooking] = useState(null);
  const [cancelRefundAction, setCancelRefundAction] = useState('cancel'); // 'cancel' | 'refund'
  const [cancelReasonInput, setCancelReasonInput] = useState('Shop / Table Maintenance Issue');
  const [issueRefundToggle, setIssueRefundToggle] = useState(true);
  const [refundAmountInput, setRefundAmountInput] = useState('');
  const [refundModeInput, setRefundModeInput] = useState('upi');
  const [refundRefInput, setRefundRefInput] = useState('');
  const [submittingCancelRefund, setSubmittingCancelRefund] = useState(false);

  // Details Modal
  const [inspectBooking, setInspectBooking] = useState(null);

  const fetchBookingsList = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = {
        page: currentPage,
        limit: 15
      };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (statusFilter !== 'all') params.status = statusFilter;
      if (isAdmin && paymentFilter !== 'all') params.paymentStatus = paymentFilter;
      if (gameFilter !== 'all') params.gameId = gameFilter;
      if (dateFilter) params.date = dateFilter;

      const res = await getAdminBookings(params);
      if (res.success) {
        setBookings(res.data);
        setTotalPages(res.totalPages || 1);
        setTotalCount(res.totalCount || 0);
      }
    } catch (err) {
      if (!silent) toast.error('Failed to load reservations.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookingsList(false);
  }, [currentPage, statusFilter, paymentFilter, gameFilter, dateFilter]);

  // Silent 3-second auto-refresh so every new booking appears automatically without reloading the page
  useEffect(() => {
    const interval = setInterval(() => {
      fetchBookingsList(true);
    }, 3000);
    return () => clearInterval(interval);
  }, [currentPage, statusFilter, paymentFilter, gameFilter, dateFilter, searchTerm]);

  // Load games and resources on mount
  useEffect(() => {
    const loadPrereqs = async () => {
      try {
        const [gRes, rRes] = await Promise.all([getAdminGames(), getAdminResources()]);
        if (gRes.success) {
          // Exclude deactivated games so inactive / removed games never appear in booking selectors
          const activeOnly = (gRes.data || []).filter((g) => g.isActive !== false);
          setGames(activeOnly);
        }
        if (rRes.success) setResources(rRes.data);
      } catch { }
    };
    loadPrereqs();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchBookingsList();
  };

  const openCancelRefundModal = (booking, action = 'cancel') => {
    const paidAmt = Number(booking.amountReceived) > 0
      ? Number(booking.amountReceived)
      : Number(booking.totalAmount || 0);
    const hasPaid =
      booking.paymentStatus === 'paid' ||
      booking.paymentStatus === 'partially_paid' ||
      Number(booking.amountReceived) > 0;

    setCancelRefundBooking(booking);
    setCancelRefundAction(action);
    setCancelReasonInput(
      booking.cancellationReason ||
      (action === 'refund' ? 'Refund issued for cancelled booking' : 'Shop / Table Maintenance Issue')
    );
    setIssueRefundToggle(action === 'refund' ? true : hasPaid);
    setRefundAmountInput(String(paidAmt));
    setRefundModeInput(booking.paymentMode || 'upi');
    setRefundRefInput('');
  };

  const handleConfirmCancelRefund = async (e) => {
    e.preventDefault();
    if (!cancelRefundBooking) return;

    const hasPaid =
      cancelRefundBooking.paymentStatus === 'paid' ||
      cancelRefundBooking.paymentStatus === 'partially_paid' ||
      Number(cancelRefundBooking.amountReceived) > 0;

    const payload = {};
    if (cancelRefundAction === 'cancel') {
      payload.bookingStatus = 'cancelled';
      payload.cancellationReason =
        cancelReasonInput.trim() || 'Cancelled due to shop/operational issue';
    }

    if (isAdmin && ((hasPaid && issueRefundToggle) || cancelRefundAction === 'refund')) {
      const numericRefund = Number(refundAmountInput);
      if (!Number.isFinite(numericRefund) || numericRefund < 0) {
        toast.error('Please enter a valid refund amount.');
        return;
      }
      payload.paymentStatus = 'refunded';
      payload.refundAmount = numericRefund;
      payload.refundMode = refundModeInput;
      payload.refundReference = refundRefInput.trim() || undefined;
      payload.refundReason = cancelReasonInput.trim() || 'Refunded due to shop issue / cancellation';
    }

    setSubmittingCancelRefund(true);
    try {
      const res = await updateAdminBookingStatus(cancelRefundBooking._id, payload);
      if (res.success) {
        toast.success(
          payload.paymentStatus === 'refunded'
            ? `Booking ${cancelRefundAction === 'cancel' ? 'cancelled & ' : ''}refunded (${currencySymbol}${payload.refundAmount} via ${payload.refundMode.toUpperCase()}).`
            : 'Booking cancelled and slot released.'
        );
        setCancelRefundBooking(null);
        fetchBookingsList();
        refreshSessions();
        if (inspectBooking && inspectBooking._id === cancelRefundBooking._id) {
          setInspectBooking(res.data);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to process cancellation / refund.');
    } finally {
      setSubmittingCancelRefund(false);
    }
  };

  const handleStatusUpdate = async (bookingId, newStatus) => {
    if (newStatus === 'cancelled') {
      const target = bookings.find((item) => item._id === bookingId) || inspectBooking;
      if (target) {
        openCancelRefundModal(target, 'cancel');
        return;
      }
    }
    try {
      const res = await updateAdminBookingStatus(bookingId, { bookingStatus: newStatus });
      if (res.success) {
        toast.success(`Booking status changed to ${newStatus}.`);
        fetchBookingsList();
        if (inspectBooking && inspectBooking._id === bookingId) {
          setInspectBooking(res.data);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status.');
    }
  };

  const handlePaymentUpdate = async (bookingId, newPaymentStatus) => {
    if (newPaymentStatus === 'paid') {
      const target = bookings.find((item) => item._id === bookingId) || inspectBooking;
      if (target) {
        openCollectPaymentModal(target);
        return;
      }
    }
    if (newPaymentStatus === 'refunded') {
      const target = bookings.find((item) => item._id === bookingId) || inspectBooking;
      if (target) {
        openCancelRefundModal(target, 'refund');
        return;
      }
    }
    try {
      const res = await updateAdminBookingStatus(bookingId, { paymentStatus: newPaymentStatus });
      if (res.success) {
        toast.success(`Payment status updated to ${newPaymentStatus}.`);
        fetchBookingsList();
        refreshSessions();
        if (inspectBooking && inspectBooking._id === bookingId) {
          setInspectBooking(res.data);
        }
      }
    } catch (err) {
      toast.error('Failed to update payment status.');
    }
  };

  const openCollectPaymentModal = (booking) => {
    const due = Math.max(
      0,
      Number(booking.totalAmount || 0) -
      (booking.paymentStatus === 'partially_paid' ? Number(booking.depositAmount || 0) : 0)
    );
    setCollectPaymentBooking(booking);
    setCollectMode(booking.paymentMode === 'cash' ? 'cash' : 'upi');
    setCollectAmountReceived(String(due));
    setCollectReference('');
  };

  const handleConfirmCollectPayment = async (e) => {
    e.preventDefault();
    if (!collectPaymentBooking) return;
    setCollectingPayment(true);
    try {
      const res = await updateAdminBookingStatus(collectPaymentBooking._id, {
        paymentStatus: 'paid',
        paymentMode: collectMode,
        amountReceived: Number(collectAmountReceived) || Number(collectPaymentBooking.totalAmount || 0),
        paymentReference: collectReference.trim() || undefined
      });
      if (res.success) {
        toast.success(
          `Payment of ${currencySymbol}${collectAmountReceived} collected via ${collectMode.toUpperCase()}!`
        );
        dismissAlert(res.data._id);
        setCollectPaymentBooking(null);
        fetchBookingsList();
        refreshSessions();
        if (inspectBooking && inspectBooking._id === res.data._id) {
          setInspectBooking(res.data);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setCollectingPayment(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();

    // If Admin chose 'Paid' and is still on details step, calculate price and open Payment Collection section
    if (isAdmin && manualForm.paymentStatus === 'paid' && manualStep === 'details') {
      setCalculatingManualPrice(true);
      try {
        let payable = 0;
        if (
          manualForm.totalAmount !== '' &&
          !isNaN(Number(manualForm.totalAmount))
        ) {
          payable = Math.max(0, Number(manualForm.totalAmount));
        } else {
          const priceRes = await calculatePrice({
            gameId: manualForm.gameId,
            resourceId: manualForm.resourceId === 'auto' ? null : manualForm.resourceId,
            date: manualForm.date,
            time: manualForm.time,
            durationMinutes: manualForm.durationMinutes
          });
          if (priceRes.success) {
            payable = Number(priceRes.data?.totalAmount || 0);
          } else {
            const gameObj = games.find((g) => g._id === manualForm.gameId);
            const base = gameObj?.pricingConfiguration?.basePrice || 0;
            const unit = gameObj?.pricingConfiguration?.priceUnit === 'per_30_min' ? 30 : 60;
            payable = Math.round((base / unit) * Number(manualForm.durationMinutes || 60));
          }
        }
        setCalculatedAmount(payable);
        setManualForm((prev) => ({
          ...prev,
          amountReceived: String(payable),
          paymentMode: prev.paymentMode || 'upi'
        }));
        setManualStep('payment');
      } catch (err) {
        toast.error('Failed to calculate booking amount.');
      } finally {
        setCalculatingManualPrice(false);
      }
      return;
    }

    setCreatingBooking(true);
    try {
      const isPaid = isAdmin && manualForm.paymentStatus === 'paid';
      const payload = {
        ...manualForm,
        customerName: manualForm.customerName.trim(),
        customerPhone: manualForm.customerPhone.trim(),
        customerEmail: manualForm.customerEmail.trim(),
        totalAmount: manualForm.totalAmount !== '' ? Number(manualForm.totalAmount) : undefined,
        ...(isPaid
          ? {
            paymentMode: manualForm.paymentMode,
            amountReceived:
              manualForm.amountReceived !== ''
                ? Number(manualForm.amountReceived)
                : calculatedAmount,
            paymentReference: manualForm.paymentReference.trim() || undefined
          }
          : {})
      };
      const res = await createAdminBooking(payload);
      if (res.success) {
        toast.success(
          isPaid
            ? `Walk-in booking created & paid via ${manualForm.paymentMode.toUpperCase()}!`
            : 'Walk-in reservation confirmed (Unpaid)!'
        );
        setShowManualModal(false);
        setManualStep('details');
        fetchBookingsList();
        refreshSessions();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create manual reservation.');
    } finally {
      setCreatingBooking(false);
    }
  };

  const handleExportCSV = () => {
    window.open('/api/bookings/admin/export/csv', '_blank');
  };

  const filteredResourcesForManual = resources.filter(r => {
    if (!manualForm.gameId) return false;
    const rGameId = r.gameId?._id?.toString() || r.gameId?.toString();
    return rGameId === manualForm.gameId.toString();
  });

  const handleOpenManualModal = () => {
    const firstGameId = games[0]?._id || '';
    setManualStep('details');
    setCalculatedAmount(0);
    setManualForm({
      customerName: '',
      customerEmail: '',
      customerPhone: '',
      gameId: firstGameId,
      resourceId: 'auto',
      date: toVenueYMD(new Date()),
      time: toVenueTime24(new Date()),
      durationMinutes: 60,
      totalAmount: '',
      bookingStatus: 'confirmed',
      paymentStatus: 'unpaid',
      paymentMode: 'upi',
      amountReceived: '',
      paymentReference: '',
      notes: 'Direct walk-in manual reservation'
    });
    setShowManualModal(true);
  };

  return (
    <div className="admin-bookings-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Operations Desk</span>
          <h1 className="text-3xl font-serif">Customer Reservations ({totalCount})</h1>
          <p className="text-secondary text-sm mt-0.5">
            {isAdmin
              ? 'Search, filter, update statuses, verify payments, or record walk-in desk bookings.'
              : 'Search, filter, manage session timers, or record walk-in desk bookings.'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={handleExportCSV} className="btn btn-outline btn-sm flex items-center gap-1.5">
            <Download size={16} />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleOpenManualModal}
            className="btn btn-gold btn-sm flex items-center gap-1.5"
          >
            <PlusCircle size={16} />
            <span>Create Manual Booking</span>
          </button>
        </div>
      </div>

      {/* Latest Booking Details at the top of the Booking Section */}
      {(latestBooking || bookings[0]) && (
        <LatestBookingCard
          booking={latestBooking || bookings[0]}
          isAdminView={true}
          onSessionUpdated={fetchBookingsList}
        />
      )}

      {/* Active Table Timers & Live Session Tracking Desk */}
      <ActiveTableTimersDesk
        onOpenManualBooking={handleOpenManualModal}
        onSessionUpdated={fetchBookingsList}
        onCollectPayment={openCollectPaymentModal}
      />

      {/* Filter Bar */}
      <div className="card mb-6 p-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 min-w-0" style={{ minWidth: 'min(100%, 260px)' }}>
            <div className="relative flex-1 min-w-0">
              <input
                type="text"
                placeholder="Search phone, ref, Order ID, name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="form-control text-sm w-full"
                style={{ paddingLeft: '2.4rem', height: '38px' }}
              />
              <Search size={16} className="text-muted absolute left-3 top-2.5" />
            </div>
            <button type="submit" className="btn btn-primary btn-sm flex-shrink-0">Search</button>
          </form>

          <div className="flex items-center gap-2 flex-wrap w-full lg-w-auto">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPaymentFilter((prev) => (prev === 'pending_payment' ? 'all' : 'pending_payment'));
                    setCurrentPage(1);
                  }}
                  className={`btn btn-sm flex items-center gap-1.5 ${
                    paymentFilter === 'pending_payment' ? 'btn-gold font-bold' : 'btn-outline text-warning border-gold/40'
                  }`}
                  title="Show only bookings with pending/unpaid/partial payment"
                >
                  <Hourglass size={14} />
                  <span>Pending Payment</span>
                </button>

                <select
                  value={paymentFilter}
                  onChange={(e) => { setPaymentFilter(e.target.value); setCurrentPage(1); }}
                  className="form-select text-sm flex-1"
                  style={{ minWidth: '145px', width: 'auto', height: '38px' }}
                  aria-label="Filter by payment status"
                >
                  <option value="all">All Payments</option>
                  <option value="pending_payment">Pending Payment</option>
                  <option value="paid">Paid</option>
                  <option value="refunded">Refunded</option>
                </select>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setStatusFilter((prev) =>
                  prev === 'recently_completed' ? 'all' : 'recently_completed'
                );
                setCurrentPage(1);
              }}
              className={`btn btn-sm flex items-center gap-1.5 ${
                statusFilter === 'recently_completed'
                  ? 'btn-gold font-bold'
                  : 'btn-outline text-main border-gold/40'
              }`}
              title="Show recently closed / completed sessions first"
            >
              <CheckCircle2 size={14} />
              <span>Recently Completed</span>
            </button>

            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
              className="form-select text-sm flex-1"
              style={{ minWidth: '145px', width: 'auto', height: '38px' }}
            >
              <option value="all">All Statuses</option>
              <option value="recently_completed">Recently Completed</option>
              <option value="confirmed">Confirmed</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="no_show">No Show</option>
            </select>

            <select
              value={gameFilter}
              onChange={(e) => { setGameFilter(e.target.value); setCurrentPage(1); }}
              className="form-select text-sm flex-1"
              style={{ minWidth: '130px', width: 'auto', height: '38px' }}
            >
              <option value="all">All Games</option>
              {games.map(g => (
                <option key={g._id} value={g._id}>{g.name}</option>
              ))}
            </select>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => { setDateFilter(e.target.value); setCurrentPage(1); }}
              className="form-control text-sm flex-1"
              style={{ minWidth: '140px', width: 'auto', height: '38px' }}
            />
            {dateFilter && (
              <button
                onClick={() => setDateFilter('')}
                className="btn btn-outline btn-sm"
                title="Clear date"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bookings Table */}
      <div className="card p-0 overflow-hidden mb-6">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Game & Table</th>
                <th>Slot Time</th>
                {isAdmin && <th>Total</th>}
                {isAdmin && <th>Payment</th>}
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 6} className="text-center py-16 text-muted">Loading reservations...</td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 6} className="text-center py-16 text-secondary">No reservations found matching the filters.</td>
                </tr>
              ) : (
                bookings.map((b) => {
                  const start = new Date(b.startAt);
                  const end = new Date(b.endAt);

                  const statusClass =
                    b.bookingStatus === 'confirmed'
                      ? 'badge-success'
                      : b.bookingStatus === 'cancelled'
                        ? 'badge-danger'
                        : b.bookingStatus === 'completed'
                          ? 'badge-gold'
                          : 'badge-warning';

                  return (
                    <tr key={b._id}>
                      <td>
                        <span className="font-mono text-xs font-bold text-burgundy block">
                          {b.orderId || b.bookingReference}
                        </span>
                        {b.orderId && (
                          <span className="font-mono text-xxs text-muted block">
                            Ref: {b.bookingReference}
                          </span>
                        )}
                        <span className="text-xs text-muted block">
                          {formatVenueDate(b.createdAt, { day: 'numeric', month: 'short' })}
                        </span>
                      </td>
                      <td>
                        <p className="font-bold text-sm text-main">{b.customerName}</p>
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          <span className="text-xs text-secondary">{b.customerPhone}</span>
                          {buildTelUrl(b.customerPhone) && (
                            <a
                              href={buildTelUrl(b.customerPhone)}
                              className="badge badge-success inline-flex items-center gap-1"
                              style={{ fontSize: '0.65rem', padding: '0.12rem 0.45rem', textDecoration: 'none' }}
                              title={`Call ${b.customerName} (${b.customerPhone}) to confirm order`}
                            >
                              <PhoneCall size={10} />
                              <span>Call</span>
                            </a>
                          )}
                        </div>
                      </td>
                      <td>
                        <p className="font-bold text-sm text-main">{b.gameId?.name || 'Unassigned'}</p>
                        <p className="text-xs text-gold">{b.resourceId?.name || 'Table'}</p>
                      </td>
                      <td>
                        <span className="text-xs text-main font-bold block">
                          {formatVenueDate(start, { month: 'short', day: 'numeric' })}
                        </span>
                        <span className="text-xs text-muted">
                          {formatVenueTime(start)} – {formatVenueTime(end)} ({b.durationMinutes}m
                          {b.extraMinutes > 0 ? ` + ${b.extraMinutes}m extra` : ''})
                        </span>
                        {b.sessionStatus === 'in_progress' && (
                          <span className="badge badge-success text-xxs block mt-1">🟢 Timer Active</span>
                        )}
                        {b.sessionStatus === 'completed' && (
                          <span className="badge badge-gold text-xxs block mt-1">✅ Time Closed</span>
                        )}
                      </td>
                      {isAdmin && (
                        <td>
                          <span className="font-serif font-bold text-gold block">
                            {currencySymbol}{b.totalAmount}
                          </span>
                          {b.extraAmount > 0 && (
                            <span className="text-xxs text-secondary block">
                              Incl. +{currencySymbol}{b.extraAmount} extra
                            </span>
                          )}
                        </td>
                      )}
                      {isAdmin && (
                        <td>
                          <div className="flex flex-col gap-1 items-start">
                            <select
                              value={b.paymentStatus}
                              onChange={(e) => handlePaymentUpdate(b._id, e.target.value)}
                              className="form-select text-xs p-1"
                              style={{ height: '30px', width: 'auto' }}
                            >
                              <option value="unpaid">Unpaid</option>
                              <option value="pending">Pending</option>
                              <option value="partially_paid" disabled>Partially Paid</option>
                              <option value="paid">Paid</option>
                              <option value="refunded">Refunded</option>
                            </select>
                            {b.paymentStatus === 'paid' && b.paymentMode && (
                              <span className="badge badge-success" style={{ fontSize: '0.65rem', padding: '0.1rem 0.45rem' }}>
                                {b.paymentMode.toUpperCase()} • {currencySymbol}{b.amountReceived || b.totalAmount}
                              </span>
                            )}
                            {b.paymentStatus === 'refunded' && (
                              <span className="badge badge-warning" style={{ fontSize: '0.65rem', padding: '0.1rem 0.45rem' }}>
                                REFUNDED • {currencySymbol}{b.refundAmount || b.amountReceived || b.totalAmount}
                                {b.refundMode ? ` (${b.refundMode.toUpperCase()})` : ''}
                              </span>
                            )}
                            {b.paymentStatus !== 'paid' && b.paymentStatus !== 'refunded' && b.bookingStatus !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => openCollectPaymentModal(b)}
                                className="btn btn-gold btn-xs text-xs flex items-center gap-1"
                                style={{ fontSize: '0.68rem', padding: '0.15rem 0.5rem' }}
                              >
                                <CreditCard size={11} />
                                <span>Collect Payment</span>
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                      <td>
                        <select
                          value={b.bookingStatus}
                          onChange={(e) => handleStatusUpdate(b._id, e.target.value)}
                          className={`form-select text-xs p-1 font-bold ${statusClass}`}
                          style={{ height: '30px', width: 'auto' }}
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                          <option value="no_show">No Show</option>
                          <option value="pending">Pending</option>
                        </select>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          {buildTelUrl(b.customerPhone) && (
                            <a
                              href={buildTelUrl(b.customerPhone)}
                              className="btn btn-outline btn-xs p-1 text-success"
                              title={`Call ${b.customerName} to confirm order`}
                            >
                              <PhoneCall size={13} />
                            </a>
                          )}
                          {b.bookingStatus === 'confirmed' && b.sessionStatus !== 'in_progress' && b.sessionStatus !== 'completed' && (
                            <button
                              onClick={async () => {
                                await handleStartSession(b._id);
                                fetchBookingsList();
                              }}
                              className="btn btn-outline btn-xs p-1 text-gold"
                              title="Start Session Timer"
                            >
                              <Play size={13} />
                            </button>
                          )}
                          {b.bookingStatus === 'completed' && (
                            <>
                              <button
                                type="button"
                                onClick={() => downloadBookingBill(b, settings)}
                                className="btn btn-outline btn-xs px-2 py-1 text-gold flex items-center gap-1"
                                title="Download Official Bill / Ticket"
                              >
                                <Download size={13} />
                                <span>Bill</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const res = openWhatsAppTicket(b, settings);
                                  if (!res.ok) toast.error(res.reason);
                                }}
                                className="btn btn-whatsapp-icon btn-xs p-1"
                                style={{ width: '28px', height: '28px' }}
                                title="Manually send ticket to user's WhatsApp"
                              >
                                <MessageCircle size={13} />
                              </button>
                            </>
                          )}
                          {b.bookingStatus !== 'cancelled' && b.bookingStatus !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => openCancelRefundModal(b, 'cancel')}
                              className="btn btn-outline btn-xs p-1 text-danger"
                              title="Cancel Booking (Shop Issue / Refund)"
                            >
                              <XCircle size={13} />
                            </button>
                          )}
                          {isAdmin && b.bookingStatus === 'cancelled' && b.paymentStatus === 'paid' && (
                            <button
                              type="button"
                              onClick={() => openCancelRefundModal(b, 'refund')}
                              className="btn btn-outline btn-xs p-1 text-gold"
                              title="Issue Refund to Customer"
                            >
                              <RotateCcw size={13} />
                            </button>
                          )}
                          <button
                            onClick={() => setInspectBooking(b)}
                            className="btn btn-outline btn-sm p-1.5"
                            title="View booking details"
                          >
                            <Eye size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted">
            Page {currentPage} of {totalPages} ({totalCount} items)
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => p - 1)}
              className="btn btn-outline btn-sm"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => p + 1)}
              className="btn btn-outline btn-sm"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Inspect Booking Modal (Portaled above sidebar & navbar) */}
      {inspectBooking &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setInspectBooking(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold truncate">
                  Order: {inspectBooking.orderId || inspectBooking.bookingReference}
                  {inspectBooking.orderId && (
                    <span className="text-xs font-mono text-muted ml-2">({inspectBooking.bookingReference})</span>
                  )}
                </h3>
                <button onClick={() => setInspectBooking(null)} className="btn btn-outline btn-sm flex-shrink-0">
                  ✕
                </button>
              </div>

              <div className="modal-body text-sm flex flex-col gap-3">
                <div className="grid grid-cols-1 sm-grid-cols-2 gap-2 p-3 bg-secondary rounded border border-color">
                  <div>
                    <p className="text-xs text-muted">Customer Name:</p>
                    <p className="font-bold text-main">{inspectBooking.customerName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Phone Number:</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-main">{inspectBooking.customerPhone}</p>
                      {buildTelUrl(inspectBooking.customerPhone) && (
                        <a
                          href={buildTelUrl(inspectBooking.customerPhone)}
                          className="badge badge-success inline-flex items-center gap-1"
                          style={{ fontSize: '0.68rem', textDecoration: 'none' }}
                          title="Call customer to confirm order"
                        >
                          <PhoneCall size={11} />
                          <span>Call</span>
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="sm-col-span-2">
                    <p className="text-xs text-muted">Email:</p>
                    <p className="font-bold text-main break-all">{inspectBooking.customerEmail}</p>
                  </div>
                </div>

                <div className="flex justify-between py-1 border-b border-color gap-2">
                  <span className="text-secondary">Game:</span>
                  <span className="font-bold text-right">{inspectBooking.gameId?.name}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-color gap-2">
                  <span className="text-secondary">Assigned Resource:</span>
                  <span className="font-bold text-gold text-right">
                    {inspectBooking.resourceId?.name} ({inspectBooking.resourceId?.resourceCode})
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-color gap-2">
                  <span className="text-secondary">Schedule:</span>
                  <span className="font-bold text-right">
                    {formatVenueDateTime(inspectBooking.startAt)}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-color gap-2">
                  <span className="text-secondary">Duration:</span>
                  <span className="font-bold">
                    {inspectBooking.durationMinutes} Minutes
                    {inspectBooking.extraMinutes > 0 && ` (+${inspectBooking.extraMinutes}m extra)`}
                  </span>
                </div>
                {isAdmin && (
                  <div className="p-3 bg-secondary rounded border border-color flex flex-col gap-1.5">
                    {inspectBooking.extraAmount > 0 && (
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-secondary">Extra Time Charge (+{inspectBooking.extraMinutes || 0}m):</span>
                        <span className="font-bold text-main">
                          +{currencySymbol}{inspectBooking.extraAmount}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center">
                      <span className="text-secondary">Total Amount:</span>
                      <span className="font-serif font-bold text-gold text-lg">
                        {currencySymbol}{inspectBooking.totalAmount}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-secondary">Payment Status:</span>
                      <span className={`badge ${inspectBooking.paymentStatus === 'paid' ? 'badge-success' : 'badge-warning'} text-xs uppercase`}>
                        {inspectBooking.paymentStatus}
                      </span>
                    </div>
                    {inspectBooking.paymentStatus === 'paid' && (
                      <>
                        {inspectBooking.paymentMode && (
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-secondary">Payment Mode:</span>
                            <span className="font-bold text-main uppercase">{inspectBooking.paymentMode}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-secondary">Amount Received:</span>
                          <span className="font-bold text-success">
                            {currencySymbol}{inspectBooking.amountReceived || inspectBooking.totalAmount}
                          </span>
                        </div>
                        {inspectBooking.paymentReference && (
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-secondary">Reference:</span>
                            <span className="font-mono text-gold">{inspectBooking.paymentReference}</span>
                          </div>
                        )}
                      </>
                    )}
                    {inspectBooking.paymentStatus === 'refunded' && (
                      <>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-secondary">Refunded Amount:</span>
                          <span className="font-bold text-warning">
                            {currencySymbol}{inspectBooking.refundAmount || inspectBooking.amountReceived || inspectBooking.totalAmount}
                          </span>
                        </div>
                        {inspectBooking.refundMode && (
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-secondary">Refund Mode:</span>
                            <span className="badge badge-gold uppercase" style={{ fontSize: '0.65rem' }}>
                              {inspectBooking.refundMode}
                            </span>
                          </div>
                        )}
                        {inspectBooking.refundReference && (
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-secondary">Refund Ref:</span>
                            <span className="font-mono text-gold">{inspectBooking.refundReference}</span>
                          </div>
                        )}
                      </>
                    )}
                    {inspectBooking.paymentStatus !== 'paid' && inspectBooking.paymentStatus !== 'refunded' && inspectBooking.bookingStatus !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => openCollectPaymentModal(inspectBooking)}
                        className="btn btn-gold btn-sm w-full mt-2 flex items-center justify-center gap-1.5 font-bold"
                      >
                        <CreditCard size={14} />
                        <span>Collect Payment ({currencySymbol}{inspectBooking.totalAmount})</span>
                      </button>
                    )}
                  </div>
                )}

                {inspectBooking.notes && (
                  <div className="p-3 bg-secondary rounded border border-color text-xs">
                    <span className="text-muted font-bold block mb-1">Customer Notes:</span>
                    <p className="text-secondary italic">"{inspectBooking.notes}"</p>
                  </div>
                )}

                {inspectBooking.cancellationReason && (
                  <div className="p-3 bg-secondary rounded border border-danger text-xs">
                    <span className="text-danger font-bold block mb-1">Cancellation Reason:</span>
                    <p className="text-secondary">"{inspectBooking.cancellationReason}"</p>
                  </div>
                )}
              </div>

              <div className="modal-footer flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => downloadBookingBill(inspectBooking, settings)}
                    className="btn btn-outline btn-xs flex items-center gap-1 text-gold"
                  >
                    <Download size={13} />
                    <span>Download Bill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const r = openWhatsAppTicket(inspectBooking, settings);
                      if (!r.ok) toast.error(r.reason);
                    }}
                    className="btn btn-outline btn-xs flex items-center gap-1 text-success"
                  >
                    <MessageCircle size={13} />
                    <span>Send on WhatsApp</span>
                  </button>
                  {inspectBooking.bookingStatus === 'confirmed' && inspectBooking.sessionStatus !== 'in_progress' && (
                    <button
                      onClick={async () => {
                        const updated = await handleStartSession(inspectBooking._id);
                        if (updated) setInspectBooking(updated);
                        fetchBookingsList();
                      }}
                      className="btn btn-gold btn-xs flex items-center gap-1"
                    >
                      <Play size={13} />
                      <span>Start Timer</span>
                    </button>
                  )}
                  {inspectBooking.bookingStatus !== 'cancelled' && inspectBooking.bookingStatus !== 'no_show' && (
                    <>
                      <button
                        onClick={async () => {
                          const updated = await handleExtendSession(inspectBooking._id, 15);
                          if (updated) setInspectBooking(updated);
                          fetchBookingsList();
                        }}
                        className="btn btn-outline btn-xs"
                      >
                        +15m
                      </button>
                      <button
                        onClick={async () => {
                          const updated = await handleExtendSession(inspectBooking._id, 30);
                          if (updated) setInspectBooking(updated);
                          fetchBookingsList();
                        }}
                        className="btn btn-outline btn-xs"
                      >
                        +30m
                      </button>
                    </>
                  )}
                  {inspectBooking.bookingStatus !== 'completed' && inspectBooking.bookingStatus !== 'cancelled' && (
                    <button
                      onClick={async () => {
                        const updated = await handleCompleteSession(inspectBooking._id);
                        if (updated) setInspectBooking(updated);
                        fetchBookingsList();
                      }}
                      className="btn btn-outline btn-xs text-gold flex items-center gap-1"
                    >
                      <CheckCircle2 size={13} />
                      <span>Complete</span>
                    </button>
                  )}
                  {inspectBooking.bookingStatus !== 'cancelled' && inspectBooking.bookingStatus !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => openCancelRefundModal(inspectBooking, 'cancel')}
                      className="btn btn-danger btn-xs flex items-center gap-1"
                    >
                      <XCircle size={13} />
                      <span>Cancel{isAdmin && inspectBooking.paymentStatus === 'paid' ? ' & Refund' : ''}</span>
                    </button>
                  )}
                  {isAdmin && inspectBooking.bookingStatus === 'cancelled' && inspectBooking.paymentStatus === 'paid' && (
                    <button
                      type="button"
                      onClick={() => openCancelRefundModal(inspectBooking, 'refund')}
                      className="btn btn-gold btn-xs flex items-center gap-1"
                    >
                      <RotateCcw size={13} />
                      <span>Issue Refund</span>
                    </button>
                  )}
                </div>
                <button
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

      {/* Manual Booking Modal (2-step when Payment Status = Paid, Portaled) */}
      {showManualModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setShowManualModal(false)}>
            <div className="modal-content" style={{ maxWidth: 'min(650px, calc(100vw - 1.5rem))' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold flex items-center gap-2">
                  {manualStep === 'payment' ? <CreditCard size={20} /> : <PlusCircle size={20} />}
                  <span>
                    {manualStep === 'payment'
                      ? 'Collect Payment & Confirm Reservation'
                      : 'Create Walk-In Desk Booking'}
                  </span>
                </h3>
                <button onClick={() => setShowManualModal(false)} className="btn btn-outline btn-sm">
                  ✕
                </button>
              </div>

              <form onSubmit={handleManualSubmit} className="modal-booking-form">
                <div className="modal-body">
                  {manualStep === 'details' ? (
                    <>
                      <div className="grid grid-cols-1 md-grid-cols-3 gap-3 mb-3">
                        <div className="form-group mb-0">
                          <label className="form-label">Customer Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Sameer Jain"
                            value={manualForm.customerName}
                            onChange={(e) => setManualForm({ ...manualForm, customerName: e.target.value })}
                            className="form-control"
                          />
                        </div>
                        <div className="form-group mb-0">
                          <label className="form-label">Phone (Optional)</label>
                          <input
                            type="tel"
                            placeholder="+91 98765 43210"
                            value={manualForm.customerPhone}
                            onChange={(e) => setManualForm({ ...manualForm, customerPhone: e.target.value })}
                            className="form-control"
                          />
                        </div>
                        <div className="form-group mb-0">
                          <label className="form-label">Email (Optional)</label>
                          <input
                            type="email"
                            placeholder="sameer@example.com"
                            value={manualForm.customerEmail}
                            onChange={(e) => setManualForm({ ...manualForm, customerEmail: e.target.value })}
                            className="form-control"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md-grid-cols-2 gap-3 mb-3">
                        <div className="form-group mb-0">
                          <label className="form-label">Game *</label>
                          <select
                            required
                            value={manualForm.gameId}
                            onChange={(e) => setManualForm({ ...manualForm, gameId: e.target.value, resourceId: 'auto' })}
                            className="form-select"
                          >
                            <option value="">Select Game</option>
                            {games.map(g => (
                              <option key={g._id} value={g._id}>{g.name}</option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group mb-0">
                          <label className="form-label">Table / Resource *</label>
                          <select
                            value={manualForm.resourceId}
                            onChange={(e) => setManualForm({ ...manualForm, resourceId: e.target.value })}
                            className="form-select"
                          >
                            <option value="auto">⚡ Auto-Assign Best Available Table</option>
                            {filteredResourcesForManual.map(r => (
                              <option key={r._id} value={r._id}>{r.name} ({r.resourceCode})</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md-grid-cols-3 gap-3 mb-3">
                        <div className="form-group mb-0">
                          <label className="form-label">Date *</label>
                          <input
                            type="date"
                            required
                            value={manualForm.date}
                            onChange={(e) => setManualForm({ ...manualForm, date: e.target.value })}
                            className="form-control"
                          />
                        </div>

                        <div className="form-group mb-0">
                          <label className="form-label">Start Time *</label>
                          <input
                            type="time"
                            required
                            value={manualForm.time}
                            onChange={(e) => setManualForm({ ...manualForm, time: e.target.value })}
                            className="form-control"
                          />
                        </div>

                        <div className="form-group mb-0">
                          <label className="form-label">Duration (Mins) *</label>
                          <select
                            value={manualForm.durationMinutes}
                            onChange={(e) => setManualForm({ ...manualForm, durationMinutes: Number(e.target.value) })}
                            className="form-select"
                          >
                            <option value={30}>30 Minutes</option>
                            <option value={60}>60 Minutes</option>
                            <option value={90}>90 Minutes</option>
                            <option value={120}>120 Minutes</option>
                            <option value={180}>180 Minutes</option>
                          </select>
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="grid grid-cols-1 md-grid-cols-2 gap-3 mb-3">
                          <div className="form-group mb-0">
                            <label className="form-label">Payment Status</label>
                            <select
                              value={manualForm.paymentStatus}
                              onChange={(e) => setManualForm({ ...manualForm, paymentStatus: e.target.value })}
                              className="form-select"
                            >
                              <option value="unpaid">Unpaid</option>
                              <option value="paid">Paid</option>
                            </select>
                          </div>

                          <div className="form-group mb-0">
                            <label className="form-label">Custom Price Override (Optional)</label>
                            <input
                              type="number"
                              placeholder="Leave empty for calculated rate"
                              value={manualForm.totalAmount}
                              onChange={(e) => setManualForm({ ...manualForm, totalAmount: e.target.value })}
                              className="form-control"
                            />
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex flex-col gap-4">
                      {/* Booking & Calculated Payable Summary */}
                      <div className="p-4 bg-secondary rounded-lg border border-gold flex items-center justify-between flex-wrap gap-3">
                        <div>
                          <p className="text-xs text-muted uppercase font-bold">Reservation Summary</p>
                          <p className="font-bold text-main text-base">
                            {manualForm.customerName} ({manualForm.customerPhone})
                          </p>
                          <p className="text-xs text-secondary mt-0.5">
                            {games.find((g) => g._id === manualForm.gameId)?.name || 'Game'} • {manualForm.date} at {manualForm.time} ({manualForm.durationMinutes} mins)
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="text-xs text-muted block">Amount to Pay</span>
                          <span className="font-serif font-bold text-2xl text-gold">
                            {currencySymbol}{calculatedAmount}
                          </span>
                        </div>
                      </div>

                      {/* Payment Mode Selection (UPI or Cash) */}
                      <div>
                        <label className="form-label font-bold text-sm mb-2">Select Paid Mode *</label>
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setManualForm({ ...manualForm, paymentMode: 'upi' })}
                            className={`p-3.5 rounded-lg border flex items-center justify-center gap-2 font-bold transition-all ${manualForm.paymentMode === 'upi'
                              ? 'bg-primary-burgundy border-gold text-white shadow-md'
                              : 'bg-secondary border-color text-secondary hover:border-gold'
                              }`}
                          >
                            <Smartphone size={18} className="text-gold" />
                            <span>UPI Payment</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setManualForm({ ...manualForm, paymentMode: 'cash' })}
                            className={`p-3.5 rounded-lg border flex items-center justify-center gap-2 font-bold transition-all ${manualForm.paymentMode === 'cash'
                              ? 'bg-primary-burgundy border-gold text-white shadow-md'
                              : 'bg-secondary border-color text-secondary hover:border-gold'
                              }`}
                          >
                            <Banknote size={18} className="text-gold" />
                            <span>Cash Payment</span>
                          </button>
                        </div>
                      </div>

                      {/* Amount Received & Optional Reference */}
                      <div className="grid grid-cols-1 md-grid-cols-2 gap-3">
                        <div className="form-group mb-0">
                          <label className="form-label font-bold text-sm">
                            Amount Received ({currencySymbol}) *
                          </label>
                          <input
                            type="number"
                            required
                            min={0}
                            value={manualForm.amountReceived}
                            onChange={(e) => setManualForm({ ...manualForm, amountReceived: e.target.value })}
                            className="form-control font-bold text-gold"
                          />
                        </div>

                        {manualForm.paymentMode === 'upi' && (
                          <div className="form-group mb-0">
                            <label className="form-label text-sm">UPI / Transaction Ref (Optional)</label>
                            <input
                              type="text"
                              placeholder="e.g. UTR / GPay Ref"
                              value={manualForm.paymentReference}
                              onChange={(e) => setManualForm({ ...manualForm, paymentReference: e.target.value })}
                              className="form-control"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="modal-footer flex items-center justify-between gap-2">
                  {manualStep === 'payment' ? (
                    <button
                      type="button"
                      onClick={() => setManualStep('details')}
                      className="btn btn-outline btn-sm flex items-center gap-1"
                    >
                      <ArrowLeft size={14} />
                      <span>Back</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowManualModal(false)}
                      className="btn btn-outline btn-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingBooking || calculatingManualPrice}
                      className="btn btn-gold btn-sm font-bold"
                    >
                      {calculatingManualPrice
                        ? 'Calculating Amount...'
                        : creatingBooking
                          ? 'Saving Reservation...'
                          : manualStep === 'details' && isAdmin && manualForm.paymentStatus === 'paid'
                            ? 'Proceed to Payment →'
                            : manualStep === 'payment'
                              ? `Confirm ${manualForm.paymentMode.toUpperCase()} Paid & Reserve`
                              : 'Create Reservation'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div >,
          document.body
        )}

      {/* Collect Payment Modal (for Unpaid Existing Bookings, Portaled) */}
      {
        collectPaymentBooking &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setCollectPaymentBooking(null)}>
            <div className="modal-content" style={{ maxWidth: 'min(480px, calc(100vw - 1.5rem))' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold flex items-center gap-2">
                  <CreditCard size={20} />
                  <span>Collect Booking Payment</span>
                </h3>
                <button onClick={() => setCollectPaymentBooking(null)} className="btn btn-outline btn-sm">
                  ✕
                </button>
              </div>

              <form onSubmit={handleConfirmCollectPayment} className="modal-booking-form">
                <div className="modal-body flex flex-col gap-4">
                  <div className="p-4 bg-secondary rounded-lg border border-gold flex items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs text-gold font-bold">
                        {collectPaymentBooking.bookingReference}
                      </span>
                      <p className="font-bold text-main text-base">
                        {collectPaymentBooking.customerName}
                      </p>
                      <p className="text-xs text-secondary">
                        {collectPaymentBooking.gameId?.name} • {collectPaymentBooking.resourceId?.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-muted block">Amount to Be Paid</span>
                      <span className="font-serif font-bold text-2xl text-gold">
                        {currencySymbol}
                        {Math.max(
                          0,
                          Number(collectPaymentBooking.totalAmount || 0) -
                          (collectPaymentBooking.paymentStatus === 'partially_paid'
                            ? Number(collectPaymentBooking.depositAmount || 0)
                            : 0)
                        )}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="form-label font-bold text-sm mb-2">Payment Mode *</label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setCollectMode('upi')}
                        className={`p-3 rounded-lg border flex items-center justify-center gap-2 font-bold transition-all ${collectMode === 'upi'
                          ? 'bg-primary-burgundy border-gold text-white shadow-md'
                          : 'bg-secondary border-color text-secondary hover:border-gold'
                          }`}
                      >
                        <Smartphone size={18} className="text-gold" />
                        <span>UPI</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCollectMode('cash')}
                        className={`p-3 rounded-lg border flex items-center justify-center gap-2 font-bold transition-all ${collectMode === 'cash'
                          ? 'bg-primary-burgundy border-gold text-white shadow-md'
                          : 'bg-secondary border-color text-secondary hover:border-gold'
                          }`}
                      >
                        <Banknote size={18} className="text-gold" />
                        <span>Cash</span>
                      </button>
                    </div>
                  </div>

                  <div className="form-group mb-0">
                    <label className="form-label font-bold text-sm">
                      Amount Received ({currencySymbol}) *
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={collectAmountReceived}
                      onChange={(e) => setCollectAmountReceived(e.target.value)}
                      className="form-control font-bold text-gold"
                    />
                  </div>

                  {collectMode === 'upi' && (
                    <div className="form-group mb-0">
                      <label className="form-label text-sm">UPI / Transaction Ref (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. UTR / PhonePe Ref"
                        value={collectReference}
                        onChange={(e) => setCollectReference(e.target.value)}
                        className="form-control"
                      />
                    </div>
                  )}
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    onClick={() => setCollectPaymentBooking(null)}
                    className="btn btn-outline btn-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={collectingPayment}
                    className="btn btn-gold btn-sm font-bold"
                  >
                    {collectingPayment
                      ? 'Recording Payment...'
                      : `Confirm ${collectMode.toUpperCase()} Amount Received`}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )
      }

      {/* Admin Cancel & Refund Booking Modal (Portaled) */}
      {
        cancelRefundBooking &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setCancelRefundBooking(null)}>
            <div className="modal-content" style={{ maxWidth: 'min(500px, calc(100vw - 1.5rem))' }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-danger flex items-center gap-2">
                  {cancelRefundAction === 'refund' ? <RotateCcw size={18} className="text-gold" /> : <AlertTriangle size={18} />}
                  <span>
                    {cancelRefundAction === 'refund'
                      ? 'Issue Refund to Customer'
                      : 'Cancel Booking & Refund'}
                  </span>
                </h3>
                <button
                  type="button"
                  onClick={() => setCancelRefundBooking(null)}
                  className="btn btn-outline btn-sm"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleConfirmCancelRefund} className="modal-booking-form">
                <div className="modal-body flex flex-col gap-4">
                  <div className="p-3 bg-secondary rounded-lg border border-color text-xs flex justify-between items-center">
                    <div>
                      <span className="font-mono font-bold text-gold block">
                        {cancelRefundBooking.bookingReference}
                      </span>
                      <span className="text-main font-semibold">
                        {cancelRefundBooking.customerName}
                      </span>
                      <span className="text-muted block">
                        {cancelRefundBooking.gameId?.name} • {cancelRefundBooking.resourceId?.name}
                      </span>
                    </div>
                    {isAdmin && (
                      <div className="text-right">
                        <span className="text-muted block">Booking Total</span>
                        <span className="font-serif font-bold text-lg text-gold">
                          {currencySymbol}{cancelRefundBooking.totalAmount}
                        </span>
                      </div>
                    )}
                  </div>

                  {cancelRefundAction === 'cancel' && (
                    <div className="form-group mb-0">
                      <label className="form-label text-sm font-bold">
                        Cancellation / Shop Issue Reason *
                      </label>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {[
                          'Shop / Table Maintenance Issue',
                          'Power / Technical Outage',
                          'Table Unavailable',
                          'Customer Request'
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCancelReasonInput(preset)}
                            className={`btn btn-xs ${cancelReasonInput === preset ? 'btn-gold' : 'btn-outline'
                              }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        required
                        placeholder="Explain reason for cancellation..."
                        value={cancelReasonInput}
                        onChange={(e) => setCancelReasonInput(e.target.value)}
                        className="form-control"
                      />
                    </div>
                  )}

                  {isAdmin &&
                    (cancelRefundBooking.paymentStatus === 'paid' ||
                      cancelRefundBooking.paymentStatus === 'partially_paid' ||
                      Number(cancelRefundBooking.amountReceived) > 0 ||
                      cancelRefundAction === 'refund') && (
                      <div className="p-3 bg-secondary rounded-lg border border-gold flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-gold">
                            Customer Refund Details
                          </span>
                          {cancelRefundAction === 'cancel' && (
                            <label className="flex items-center gap-2 text-xs text-main cursor-pointer">
                              <input
                                type="checkbox"
                                checked={issueRefundToggle}
                                onChange={(e) => setIssueRefundToggle(e.target.checked)}
                              />
                              <span>Issue Refund</span>
                            </label>
                          )}
                        </div>

                        {(issueRefundToggle || cancelRefundAction === 'refund') && (
                          <>
                            <div className="form-group mb-0">
                              <label className="form-label text-xs font-bold">
                                Refund Amount ({currencySymbol}) *
                              </label>
                              <input
                                type="number"
                                required
                                min={0}
                                value={refundAmountInput}
                                onChange={(e) => setRefundAmountInput(e.target.value)}
                                className="form-control font-bold text-gold"
                              />
                            </div>

                            <div className="form-group mb-0">
                              <label className="form-label text-xs font-bold">Refund Mode *</label>
                              <div className="grid grid-cols-1 sm-grid-cols-3 gap-2">
                                {[
                                  { id: 'upi', label: 'UPI', icon: Smartphone },
                                  { id: 'cash', label: 'Cash', icon: Banknote },
                                  { id: 'original', label: 'Original', icon: RotateCcw }
                                ].map((m) => {
                                  const IconComp = m.icon;
                                  return (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={() => setRefundModeInput(m.id)}
                                      className={`p-2 rounded border flex items-center justify-center gap-1.5 text-xs font-bold ${refundModeInput === m.id
                                        ? 'bg-primary-burgundy border-gold text-white'
                                        : 'bg-tertiary border-color text-secondary hover:border-gold'
                                        }`}
                                    >
                                      <IconComp size={14} className="text-gold" />
                                      <span>{m.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="form-group mb-0">
                              <label className="form-label text-xs">
                                Refund Reference / Txn ID (Optional)
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. UPI Refund Ref / Cash Voucher"
                                value={refundRefInput}
                                onChange={(e) => setRefundRefInput(e.target.value)}
                                className="form-control"
                              />
                            </div>
                          </>
                        )}
                      </div>
                    )}
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    onClick={() => setCancelRefundBooking(null)}
                    className="btn btn-outline btn-sm"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={submittingCancelRefund}
                    className={`btn btn-sm font-bold ${cancelRefundAction === 'refund' ? 'btn-gold' : 'btn-danger'
                      }`}
                  >
                    {submittingCancelRefund
                      ? 'Processing...'
                      : cancelRefundAction === 'refund'
                        ? `Confirm Refund (${currencySymbol}${refundAmountInput || 0})`
                        : isAdmin && issueRefundToggle &&
                          (cancelRefundBooking.paymentStatus === 'paid' ||
                            Number(cancelRefundBooking.amountReceived) > 0)
                          ? `Cancel & Refund ${currencySymbol}${refundAmountInput || 0}`
                          : 'Confirm Cancellation'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )
      }
    </div >
  );
};

export default AdminBookings;


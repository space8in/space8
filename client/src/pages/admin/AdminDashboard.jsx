import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  getDashboardStats,
  getDashboardBookings,
  getRevenueChart,
  getPopularGames
} from '../../services/adminService';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import { formatVenueDate, formatVenueTime } from '../../utils/venueDate';
import {
  CalendarCheck,
  DollarSign,
  Gamepad2,
  Layers,
  Clock,
  CheckCircle2,
  PlusCircle,
  Wallet,
  Hourglass,
  Smartphone,
  Banknote,
  Globe,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Calendar,
  X
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';

const AdminDashboard = () => {
  const { currencySymbol } = useSettings();
  const { isAdmin, hasPermission } = useAuth();
  const [stats, setStats] = useState(null);
  const [revenueTrend, setRevenueTrend] = useState([]);
  const [popularGames, setPopularGames] = useState([]);
  const [statusBreakdown, setStatusBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);

  // Dashboard Counter Filters & Pagination
  const [dateRange, setDateRange] = useState('all'); // 'all' | 'today' | '7d' | '1m' | '3m' | 'custom'
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all'); // 'all' | 'website' | 'manual'
  const [paymentModeFilter, setPaymentModeFilter] = useState('all'); // 'all' | 'upi' | 'cash'
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all'); // 'all' | 'paid' | 'unpaid'
  const [counterPage, setCounterPage] = useState(1);
  const [counterBookings, setCounterBookings] = useState([]);
  const [counterTotalCount, setCounterTotalCount] = useState(0);
  const [counterTotalPages, setCounterTotalPages] = useState(1);
  const [loadingCounters, setLoadingCounters] = useState(false);

  const buildDashboardQuery = (extra = {}) => {
    const query = {
      source: sourceFilter,
      paymentMode: paymentModeFilter,
      paymentStatus: paymentStatusFilter,
      range: dateRange,
      ...extra
    };
    if (dateRange === 'custom') {
      if (fromDate) query.fromDate = fromDate;
      if (toDate) query.toDate = toDate;
    }
    return query;
  };

  // Initial load for charts + KPIs
  useEffect(() => {
    const fetchInitial = async () => {
      setLoading(true);
      try {
        const requests = [
          getDashboardStats(buildDashboardQuery()),
          getDashboardBookings(buildDashboardQuery({ page: counterPage, limit: 6 })),
          isAdmin ? getRevenueChart() : Promise.resolve({ success: false, data: [] }),
          getPopularGames()
        ];
        const [statsRes, listRes, revRes, popRes] = await Promise.all(requests);

        if (statsRes.success) setStats(statsRes.stats);
        if (listRes.success) {
          setCounterBookings(listRes.data || []);
          setCounterTotalCount(listRes.totalCount || 0);
          setCounterTotalPages(listRes.totalPages || 1);
        }
        if (revRes.success) setRevenueTrend(revRes.data);
        if (popRes.success) {
          setPopularGames(popRes.popularGames || []);
          setStatusBreakdown(popRes.statusBreakdown || []);
        }
      } catch (err) {
        console.error('Failed to load dashboard statistics:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchInitial();
  }, [isAdmin]);

  // Refetch filtered KPI stats & paginated counter ledger when filters or page change
  useEffect(() => {
    if (loading) return;
    const refreshFiltered = async () => {
      setLoadingCounters(true);
      try {
        const [statsRes, listRes] = await Promise.all([
          getDashboardStats(buildDashboardQuery()),
          getDashboardBookings(buildDashboardQuery({ page: counterPage, limit: 6 }))
        ]);
        if (statsRes.success) setStats(statsRes.stats);
        if (listRes.success) {
          setCounterBookings(listRes.data || []);
          setCounterTotalCount(listRes.totalCount || 0);
          setCounterTotalPages(listRes.totalPages || 1);
        }
      } catch (err) {
        console.error('Failed to update filtered dashboard counters:', err);
      } finally {
        setLoadingCounters(false);
      }
    };

    refreshFiltered();
  }, [sourceFilter, paymentModeFilter, paymentStatusFilter, dateRange, fromDate, toDate, counterPage]);

  const handleDateRangeChange = (val) => {
    setDateRange(val);
    if (val !== 'custom') {
      setFromDate('');
      setToDate('');
    }
    setCounterPage(1);
  };

  const handleCustomDateInput = (which, val) => {
    const nextFrom = which === 'from' ? val : fromDate;
    const nextTo = which === 'to' ? val : toDate;
    setFromDate(nextFrom);
    setToDate(nextTo);
    setDateRange(nextFrom || nextTo ? 'custom' : 'all');
    setCounterPage(1);
  };

  const activeRangeLabel =
    dateRange === 'today'
      ? 'Today'
      : dateRange === '7d'
        ? 'Last 7 Days'
        : dateRange === '1m'
          ? 'Last 1 Month'
          : dateRange === '3m'
            ? 'Last 3 Months'
            : dateRange === 'custom' && (fromDate || toDate)
              ? `${fromDate || '...'} to ${toDate || '...'}`
              : 'All Time';

  const handleSourceChange = (val) => {
    setSourceFilter(val);
    setCounterPage(1);
  };

  const handlePaymentModeChange = (val) => {
    setPaymentModeFilter(val);
    setCounterPage(1);
  };

  const handlePaymentStatusChange = (val) => {
    setPaymentStatusFilter(val);
    setCounterPage(1);
  };

  const STATUS_COLORS = {
    Confirmed: '#25855A',
    Completed: '#3A86FF',
    Cancelled: '#D64545',
    Pending: '#E09F3E',
    'No Show': '#8C7B83'
  };

  return (
    <div className="admin-dashboard-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">
            {isAdmin ? 'Live Intelligence' : 'Operations Overview'}
          </span>
          <h1 className="text-3xl font-serif">
            {isAdmin ? 'Executive Lounge Dashboard' : 'Staff Operations Dashboard'}
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {hasPermission('bookings') && (
            <Link to="/admin/bookings" className="btn btn-outline btn-sm">
              <CalendarCheck size={16} />
              <span>Manage Bookings</span>
            </Link>
          )}
          {hasPermission('games') && (
            <Link to="/admin/games" className="btn btn-primary btn-sm">
              <PlusCircle size={16} />
              <span>Manage Games</span>
            </Link>
          )}
        </div>
      </div>

      {/* Dashboard Filters Bar (Period / Date Range, Booking Source, Payment) */}
      <div className="card p-4 mb-6">
        {/* Date Period & Custom Date Range Row */}
        <div className="flex items-center justify-between flex-wrap gap-3 pb-3 mb-3 border-b border-color">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-muted mr-1 flex items-center gap-1">
              <Calendar size={13} />
              <span>Period:</span>
            </span>
            {[
              { id: 'all', label: 'All Time' },
              { id: 'today', label: 'Today' },
              { id: '7d', label: '7 Days' },
              { id: '1m', label: '1 Month' },
              { id: '3m', label: '3 Months' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleDateRangeChange(p.id)}
                className={`btn btn-xs ${
                  dateRange === p.id ? 'btn-gold font-bold' : 'btn-outline'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">From:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => handleCustomDateInput('from', e.target.value)}
              className="form-control text-xs"
              style={{ width: 'auto', height: '30px', padding: '0 0.55rem' }}
              aria-label="Filter from date"
            />
            <span className="text-xs font-bold uppercase tracking-wider text-muted">To:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => handleCustomDateInput('to', e.target.value)}
              className="form-control text-xs"
              style={{ width: 'auto', height: '30px', padding: '0 0.55rem' }}
              aria-label="Filter to date"
            />
            {dateRange !== 'all' && (
              <button
                type="button"
                onClick={() => handleDateRangeChange('all')}
                className="btn btn-outline btn-xs flex items-center gap-1"
                title="Reset date filter to All Time"
              >
                <X size={12} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-muted mr-1">
              Booking Source:
            </span>
            {[
              { id: 'all', label: 'All Bookings', icon: CalendarCheck },
              {
                id: 'website',
                label: `Site (${stats?.websiteBookingsCount ?? 0})`,
                icon: Globe
              },
              {
                id: 'manual',
                label: `Manual (${stats?.manualBookingsCount ?? 0})`,
                icon: UserCheck
              }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSourceChange(item.id)}
                  className={`btn btn-xs flex items-center gap-1 ${
                    sourceFilter === item.id ? 'btn-gold font-bold' : 'btn-outline'
                  }`}
                >
                  <Icon size={13} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-muted mr-1">
                Payment:
              </span>
              {[
                { id: 'all', label: 'All Modes', icon: DollarSign },
                {
                  id: 'upi',
                  label: `UPI (${stats?.upiCount ?? 0})`,
                  icon: Smartphone
                },
                {
                  id: 'cash',
                  label: `Cash (${stats?.cashCount ?? 0})`,
                  icon: Banknote
                }
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handlePaymentModeChange(m.id)}
                    className={`btn btn-xs flex items-center gap-1 ${
                      paymentModeFilter === m.id ? 'btn-primary font-bold' : 'btn-outline'
                    }`}
                  >
                    <Icon size={13} />
                    <span>{m.label}</span>
                  </button>
                );
              })}

              <select
                value={paymentStatusFilter}
                onChange={(e) => handlePaymentStatusChange(e.target.value)}
                className="form-select text-xs"
                style={{ width: 'auto', height: '30px', padding: '0 0.65rem' }}
              >
                <option value="all">All Payment Status</option>
                <option value="paid">Collected (Paid)</option>
                <option value="unpaid">Pending Payment</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-muted">Calculating real-time database analytics...</div>
      ) : (
        <>
          {/* Key KPI Cards Grid */}
          <div className={`grid grid-cols-1 sm-grid-cols-2 ${isAdmin ? 'lg-grid-cols-3' : 'lg-grid-cols-3'} gap-5 mb-8`}>
            {/* Collected Amount - STRICTLY ADMIN ONLY */}
            {isAdmin && (
              <div className="kpi-card">
                <div>
                  <p className="text-xs text-muted uppercase font-bold tracking-wider">Collected Amount</p>
                  <h3 className="text-3xl font-serif font-bold text-success mt-1">
                    {currencySymbol}{stats?.collectedAmount || 0}
                  </h3>
                  <span className="text-xs text-secondary mt-1 block">
                    UPI: <strong className="text-main">{currencySymbol}{stats?.upiCollectedAmount || 0}</strong>
                    {' • '}
                    Cash: <strong className="text-main">{currencySymbol}{stats?.cashCollectedAmount || 0}</strong>
                  </span>
                </div>
                <div className="kpi-icon-box text-success">
                  <Wallet size={24} />
                </div>
              </div>
            )}

            {/* Pending Amount - STRICTLY ADMIN ONLY */}
            {isAdmin && (
              <div className="kpi-card">
                <div>
                  <p className="text-xs text-muted uppercase font-bold tracking-wider">Pending Amount</p>
                  <h3 className="text-3xl font-serif font-bold text-warning mt-1">
                    {currencySymbol}{stats?.pendingAmount || 0}
                  </h3>
                  <span className="text-xs text-secondary mt-1 block">
                    {stats?.unpaidBookingsCount || 0} Unpaid / Pay-After-Play Bookings
                  </span>
                </div>
                <div className="kpi-icon-box text-warning">
                  <Hourglass size={24} />
                </div>
              </div>
            )}

            {/* Period / Today's Revenue - STRICTLY ADMIN ONLY */}
            {isAdmin && (
              <div className="kpi-card">
                <div>
                  <p className="text-xs text-muted uppercase font-bold tracking-wider">
                    {dateRange === 'all' ? "Today's Revenue" : `${activeRangeLabel} Revenue`}
                  </p>
                  <h3 className="text-3xl font-serif font-bold text-gold mt-1">
                    {currencySymbol}
                    {dateRange === 'all' ? stats?.todayRevenue || 0 : stats?.periodRevenue || 0}
                  </h3>
                  <span className="text-xs text-secondary mt-1 block">
                    {dateRange === 'all'
                      ? `Month: ${currencySymbol}${stats?.monthRevenue || 0} • All: ${currencySymbol}${stats?.periodRevenue || 0}`
                      : `Month: ${currencySymbol}${stats?.monthRevenue || 0} • Today: ${currencySymbol}${stats?.todayRevenue || 0}`}
                  </span>
                </div>
                <div className="kpi-icon-box">
                  <DollarSign size={24} />
                </div>
              </div>
            )}

            {/* Period / Today's Bookings */}
            <div className="kpi-card">
              <div>
                <p className="text-xs text-muted uppercase font-bold tracking-wider">
                  {dateRange === 'all' ? "Today's Bookings" : `${activeRangeLabel} Bookings`}
                </p>
                <h3 className="text-3xl font-serif font-bold text-main mt-1">
                  {dateRange === 'all' ? stats?.totalBookingsToday || 0 : stats?.periodBookingsCount || 0}
                </h3>
                <span className="text-xs text-gold flex items-center gap-1 mt-1">
                  <Clock size={12} /> {stats?.upcomingBookings || 0} Upcoming • Site: {stats?.websiteBookingsCount || 0} / Manual: {stats?.manualBookingsCount || 0}
                </span>
              </div>
              <div className="kpi-icon-box">
                <CalendarCheck size={24} />
              </div>
            </div>

            {/* Table / Station Availability Right Now */}
            <div className="kpi-card">
              <div>
                <p className="text-xs text-muted uppercase font-bold tracking-wider">Live Table Availability</p>
                <h3 className="text-3xl font-serif font-bold text-main mt-1">
                  {stats?.currentlyAvailableResources || 0} / {stats?.activeResources || 0}
                </h3>
                <span className="text-xs text-success flex items-center gap-1 mt-1">
                  <CheckCircle2 size={12} /> {stats?.currentlyOccupiedResources || 0} Currently In Play
                </span>
              </div>
              <div className="kpi-icon-box">
                <Layers size={24} />
              </div>
            </div>

            {/* Active Games & Members */}
            <div className="kpi-card">
              <div>
                <p className="text-xs text-muted uppercase font-bold tracking-wider">Active Games &amp; Members</p>
                <h3 className="text-3xl font-serif font-bold text-main mt-1">
                  {stats?.activeGames || 0} Games
                </h3>
                <span className="text-xs text-secondary mt-1 block">
                  {stats?.totalCustomers || 0} Registered Players
                </span>
              </div>
              <div className="kpi-icon-box">
                <Gamepad2 size={24} />
              </div>
            </div>
          </div>

          {/* Paginated Booking & Collection Counters Ledger */}
          <div className="card p-5 mb-8">
            <div className="flex items-center justify-between flex-wrap gap-3 mb-4 pb-3 border-b border-color">
              <div>
                <h3 className="font-serif font-bold text-lg text-gold">
                  Booking &amp; Collection Counters ({counterTotalCount})
                </h3>
                <p className="text-xs text-muted">
                  Period: {activeRangeLabel}
                  {' • '}
                  {sourceFilter === 'all' ? 'All Sources' : sourceFilter === 'manual' ? 'Manual Bookings' : 'Site Bookings'}
                  {isAdmin && paymentModeFilter !== 'all' ? ` • ${paymentModeFilter.toUpperCase()}` : ''}
                  {isAdmin && paymentStatusFilter !== 'all' ? ` • ${paymentStatusFilter === 'paid' ? 'Collected' : 'Pending'}` : ''}
                </p>
              </div>
              <Link to="/admin/bookings" className="btn btn-outline btn-xs">
                Open Full Bookings List
              </Link>
            </div>

            {loadingCounters ? (
              <div className="text-center py-10 text-xs text-muted">Loading counters...</div>
            ) : counterBookings.length === 0 ? (
              <div className="text-center py-10 text-xs text-secondary">
                No reservations match the selected dashboard filters.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Order / Ref</th>
                      <th>Customer</th>
                      <th>Game &amp; Table</th>
                      <th>Schedule</th>
                      <th>Source</th>
                      {isAdmin && <th>Payment</th>}
                      {isAdmin && <th className="text-right">Amount</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {counterBookings.map((b) => {
                      const isManual = b.resolvedSource === 'manual';
                      const isPaid = b.paymentStatus === 'paid';
                      return (
                        <tr key={b._id}>
                          <td>
                            <span className="font-mono text-xs font-bold text-burgundy block">
                              {b.orderId || b.bookingReference}
                            </span>
                            <span className="text-xxs uppercase text-muted">{b.bookingStatus}</span>
                          </td>
                          <td>
                            <span className="font-bold text-sm text-main block">{b.customerName}</span>
                            {b.customerPhone && (
                              <span className="text-xs text-secondary">{b.customerPhone}</span>
                            )}
                          </td>
                          <td>
                            <span className="font-semibold text-sm text-main block">
                              {b.gameId?.name || 'Game'}
                            </span>
                            <span className="text-xs text-gold">{b.resourceId?.name || 'Table'}</span>
                          </td>
                          <td>
                            <span className="text-xs font-bold text-main block">
                              {formatVenueDate(b.startAt, { day: 'numeric', month: 'short' })}
                            </span>
                            <span className="text-xs text-muted">
                              {formatVenueTime(b.startAt)} ({b.durationMinutes}m)
                            </span>
                          </td>
                          <td>
                            <span
                              className={`badge text-xxs uppercase ${
                                isManual ? 'badge-gold' : 'badge-burgundy'
                              }`}
                            >
                              {isManual ? 'Manual' : 'Site'}
                            </span>
                          </td>
                          {isAdmin && (
                            <td>
                              {isPaid ? (
                                <span className="badge badge-success text-xxs uppercase">
                                  {(b.paymentMode || 'PAID').toUpperCase()} • Paid
                                </span>
                              ) : (
                                <span className="badge badge-warning text-xxs uppercase">
                                  Pending ({b.paymentStatus})
                                </span>
                              )}
                            </td>
                          )}
                          {isAdmin && (
                            <td className="text-right">
                              <span className="font-serif font-bold text-gold">
                                {currencySymbol}{isPaid ? b.amountReceived || b.totalAmount : b.totalAmount}
                              </span>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Bar for Counters */}
            {counterTotalPages > 1 && (
              <div className="flex items-center justify-between flex-wrap gap-2 mt-4 pt-3 border-t border-color">
                <span className="text-xs text-muted">
                  Page {counterPage} of {counterTotalPages} ({counterTotalCount} total bookings)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={counterPage <= 1 || loadingCounters}
                    onClick={() => setCounterPage((p) => Math.max(1, p - 1))}
                    className="btn btn-outline btn-xs flex items-center gap-1"
                  >
                    <ChevronLeft size={14} />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={counterPage >= counterTotalPages || loadingCounters}
                    onClick={() => setCounterPage((p) => Math.min(counterTotalPages, p + 1))}
                    className="btn btn-outline btn-xs flex items-center gap-1"
                  >
                    <span>Next</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Charts Row */}
          <div className={`grid grid-cols-1 ${isAdmin ? 'lg-grid-cols-3' : ''} gap-8 mb-8`}>
            {/* Revenue Trend Chart (2 cols) - STRICTLY ADMIN ONLY */}
            {isAdmin && (
              <div className="card p-6 col-span-2">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-serif font-bold text-lg text-gold">Daily Revenue Trend</h3>
                    <p className="text-xs text-muted">Aggregated lounge revenue over the past 14 days</p>
                  </div>
                  <span className="badge badge-gold">Last 14 Days</span>
                </div>

                <div style={{ width: '100%', height: 280 }}>
                  <ResponsiveContainer>
                    <AreaChart data={revenueTrend}>
                      <defs>
                        <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#7D0A28" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#D4AF70" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="label" stroke="#856370" fontSize={11} />
                      <YAxis stroke="#856370" fontSize={11} tickFormatter={(val) => `₹${val}`} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--card-hover-bg)',
                          borderColor: 'var(--border-color)',
                          borderRadius: '10px',
                          color: 'var(--main-text)',
                          boxShadow: 'var(--shadow-md)'
                        }}
                        formatter={(val) => [`${currencySymbol}${val}`, 'Revenue']}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#7D0A28"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#revenueGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Booking Status Distribution (1 col) */}
            <div className="card p-6">
              <h3 className="font-serif font-bold text-lg text-gold mb-1">Status Breakdown</h3>
              <p className="text-xs text-muted mb-4">Distribution across all reservations</p>

              <div style={{ width: '100%', height: 260 }}>
                {statusBreakdown.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-muted">
                    No bookings data yet
                  </div>
                ) : (
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={statusBreakdown}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={5}
                      >
                        {statusBreakdown.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={STATUS_COLORS[entry.name] || '#800020'}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--card-hover-bg)',
                          borderColor: 'var(--border-color)',
                          borderRadius: '10px',
                          color: 'var(--main-text)',
                          boxShadow: 'var(--shadow-md)'
                        }}
                      />
                      <Legend verticalAlign="bottom" height={36} iconSize={10} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Popular Games Bar Chart */}
          <div className="card p-6 mb-8">
            <h3 className="font-serif font-bold text-lg text-gold mb-1">Most Popular Games by Bookings</h3>
            <p className="text-xs text-muted mb-6">Reservation volume per activity</p>

            <div style={{ width: '100%', height: 260 }}>
              {popularGames.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-muted">
                  No games booked yet
                </div>
              ) : (
                <ResponsiveContainer>
                  <BarChart data={popularGames}>
                    <XAxis dataKey="name" stroke="#856370" fontSize={11} />
                    <YAxis stroke="#856370" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--card-hover-bg)',
                        borderColor: 'var(--border-color)',
                        borderRadius: '10px',
                        color: 'var(--main-text)',
                        boxShadow: 'var(--shadow-md)'
                      }}
                      formatter={(val, name) => [val, 'Total Bookings']}
                    />
                    <Bar dataKey="bookingCount" fill="#7D0A28" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminDashboard;


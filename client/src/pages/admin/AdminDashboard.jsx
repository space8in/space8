import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  getDashboardStats,
  getRevenueChart,
  getPopularGames
} from '../../services/adminService';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import {
  CalendarCheck,
  DollarSign,
  Gamepad2,
  Layers,
  Users,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  PlusCircle,
  Calendar,
  ExternalLink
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

  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      try {
        const requests = [
          getDashboardStats(),
          isAdmin ? getRevenueChart() : Promise.resolve({ success: false, data: [] }),
          getPopularGames()
        ];
        const [statsRes, revRes, popRes] = await Promise.all(requests);

        if (statsRes.success) setStats(statsRes.stats);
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

    fetchDashboard();
  }, [isAdmin]);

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
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">
            {isAdmin ? 'Live Intelligence' : 'Operations Overview'}
          </span>
          <h1 className="text-3xl font-serif">
            {isAdmin ? 'Executive Lounge Dashboard' : 'Staff Operations Dashboard'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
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

      {loading ? (
        <div className="text-center py-20 text-muted">Calculating real-time database analytics...</div>
      ) : (
        <>
          {/* Key KPI Cards Grid */}
          <div className={`grid grid-cols-1 sm-grid-cols-2 ${isAdmin ? 'lg-grid-cols-4' : 'lg-grid-cols-3'} gap-6 mb-8`}>
            {/* Total Today Bookings */}
            <div className="kpi-card">
              <div>
                <p className="text-xs text-muted uppercase font-bold tracking-wider">Today's Bookings</p>
                <h3 className="text-3xl font-serif font-bold text-main mt-1">
                  {stats?.totalBookingsToday || 0}
                </h3>
                <span className="text-xs text-gold flex items-center gap-1 mt-1">
                  <Clock size={12} /> {stats?.upcomingBookings || 0} Upcoming
                </span>
              </div>
              <div className="kpi-icon-box">
                <CalendarCheck size={24} />
              </div>
            </div>

            {/* Today's Revenue - STRICTLY ADMIN ONLY */}
            {isAdmin && (
              <div className="kpi-card">
                <div>
                  <p className="text-xs text-muted uppercase font-bold tracking-wider">Today's Revenue</p>
                  <h3 className="text-3xl font-serif font-bold text-gold mt-1">
                    {currencySymbol}{stats?.todayRevenue || 0}
                  </h3>
                  <span className="text-xs text-secondary mt-1 block">
                    Month: {currencySymbol}{stats?.monthRevenue || 0}
                  </span>
                </div>
                <div className="kpi-icon-box">
                  <DollarSign size={24} />
                </div>
              </div>
            )}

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
                <p className="text-xs text-muted uppercase font-bold tracking-wider">Active Games & Members</p>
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


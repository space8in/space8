import React, { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useTheme } from '../../context/ThemeContext';
import BrandLogoIcon from '../common/BrandLogoIcon';
import {
  LayoutDashboard,
  Gamepad2,
  Layers,
  CalendarCheck,
  Calendar as CalendarIcon,
  DollarSign,
  Clock,
  Users,
  UserCog,
  Tag,
  FileText,
  Image,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  User,
  Moon,
  Sun
} from 'lucide-react';

const AdminLayout = () => {
  const { user, isAdmin, isStaff, hasPermission, logout } = useAuth();
  const { loungeName } = useSettings();
  const { isDark, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const allNavLinks = [
    { to: '/admin', label: 'Dashboard Overview', icon: LayoutDashboard, end: true, permission: 'dashboard' },
    { to: '/admin/games', label: 'Games Management', icon: Gamepad2, permission: 'games' },
    { to: '/admin/resources', label: 'Tables & Stations', icon: Layers, permission: 'resources' },
    { to: '/admin/bookings', label: 'Bookings List', icon: CalendarCheck, permission: 'bookings' },
    { to: '/admin/calendar', label: 'Booking Calendar', icon: CalendarIcon, permission: 'calendar' },
    { to: '/admin/rates', label: 'Rates & Pricing', icon: DollarSign, adminOnly: true },
    { to: '/admin/hours', label: 'Hours & Availability', icon: Clock, permission: 'hours' },
    { to: '/admin/customers', label: 'Customer Directory', icon: Users, permission: 'customers' },
    { to: '/admin/staff', label: 'Staff & Permissions', icon: UserCog, adminOnly: true },
    { to: '/admin/offers', label: 'Offers & Promos', icon: Tag, permission: 'offers' },
    { to: '/admin/content', label: 'Website Content', icon: FileText, permission: 'content' },
    { to: '/admin/gallery', label: 'Photo Gallery', icon: Image, permission: 'gallery' },
    { to: '/admin/notifications', label: 'Notifications', icon: Bell, permission: 'notifications' },
    { to: '/admin/settings', label: 'Lounge Settings', icon: Settings, adminOnly: true }
  ];

  const navLinks = allNavLinks.filter((item) => {
    if (isAdmin) return true;
    if (item.adminOnly) return false;
    return hasPermission(item.permission);
  });

  return (
    <div className="admin-container">
      {/* Mobile Header Bar */}
      <div className="admin-mobile-header">
        <div className="flex items-center gap-3">
          <button
            className="btn btn-outline btn-sm"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle Sidebar"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="flex items-center gap-2">
            <BrandLogoIcon size="sm" />
            <span className="font-serif font-bold text-sm">
              {isAdmin ? `${loungeName} Operations` : `${loungeName} Staff Portal`}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="btn btn-outline btn-sm flex items-center gap-1"
            aria-label={isDark ? 'Switch to Light mode' : 'Switch to Burgundy Dark mode'}
            title={isDark ? 'Switch to Light mode' : 'Switch to Burgundy Dark mode'}
          >
            {isDark ? <Sun size={15} className="text-gold" /> : <Moon size={15} />}
          </button>
          <Link
            to="/admin/profile"
            className="btn btn-outline btn-sm flex items-center gap-1"
            title="Profile"
          >
            <User size={15} />
            <span>Profile</span>
          </Link>
        </div>
      </div>

      <div className="admin-body">
        {/* Sidebar */}
        <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="sidebar-brand">
            <Link to="/admin" className="flex items-center gap-3" onClick={() => setSidebarOpen(false)}>
              <BrandLogoIcon size="md" />
              <div>
                <h2 className="brand-title space8-brand-title" style={{ fontSize: '1.2rem' }}>
                  {loungeName.toUpperCase()}
                </h2>
                <span className="brand-sub">
                  {isAdmin ? 'OPERATIONS DESK' : 'STAFF PORTAL'}
                </span>
              </div>
            </Link>
          </div>

          <Link
            to="/admin/profile"
            onClick={() => setSidebarOpen(false)}
            className="sidebar-user-card hover:border-gold transition-colors"
            title="Manage Profile & Password"
          >
            <div className="user-avatar">{user?.name?.charAt(0) || 'S'}</div>
            <div className="overflow-hidden">
              <p className="font-bold text-sm truncate text-main">{user?.name}</p>
              <span
                className={`badge ${isAdmin ? 'badge-gold' : 'badge-burgundy'}`}
                style={{ fontSize: '0.65rem', padding: '0.15rem 0.5rem' }}
              >
                {isAdmin ? 'SUPER ADMIN' : (user?.staffPosition || 'STAFF MEMBER').toUpperCase()}
              </span>
            </div>
          </Link>

          <nav className="sidebar-nav">
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `sidebar-link ${isActive ? 'active' : ''}`
                  }
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            {isStaff && navLinks.length === 0 && (
              <div className="p-4 text-xs text-muted">
                No operational modules assigned yet. Contact your Administrator.
              </div>
            )}
          </nav>

          <div className="sidebar-footer">
            <NavLink
              to="/admin/profile"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <User size={18} />
              <span>Admin Profile</span>
            </NavLink>
            <button
              type="button"
              onClick={toggleTheme}
              className="sidebar-link w-full text-left"
              title={isDark ? 'Switch to Light White Theme' : 'Switch to Dark Burgundy Theme'}
            >
              {isDark ? <Sun size={18} className="text-gold" /> : <Moon size={18} />}
              <span>{isDark ? 'Light Theme' : 'Dark Theme'}</span>
            </button>
            <button onClick={handleLogout} className="sidebar-link text-danger w-full text-left">
              <LogOut size={18} />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Backdrop for mobile */}
        {sidebarOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content Area */}
        <main className="admin-main">
          <div key={location.pathname} className="route-stage-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;

import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { useTheme } from '../../context/ThemeContext';
import { buildWhatsAppUrl } from '../../utils/whatsappHelper';
import BrandLogoIcon from '../common/BrandLogoIcon';
import {
  CalendarCheck,
  User,
  LogOut,
  ShieldCheck,
  MessageCircle,
  MapPin,
  Info,
  DollarSign,
  Gamepad2,
  Moon,
  Sun
} from 'lucide-react';

const Navbar = () => {
  const { user, isAuthenticated, isAdmin, isOperationsUser, logout } = useAuth();
  const { settings } = useSettings();
  const { isDark, toggleTheme } = useTheme();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef(null);
  const navigate = useNavigate();

  const whatsappUrl = buildWhatsAppUrl(
    settings?.contactPhone,
    `Hello ${settings?.loungeName || 'Space8'}! I would like to inquire about booking a table.`
  );

  useEffect(() => {
    const handleOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLogout = () => {
    logout();
    setPopoverOpen(false);
    navigate('/');
  };

  const navItemClass = ({ isActive }) =>
    `nav-link ${isActive ? 'nav-link-active' : ''}`;

  return (
    <header className="pill-header-wrap no-print">
      <div className="container flex items-center justify-between gap-3">
        {/* Left Pill Logo */}
        <Link to="/" className="brand-pill-chip" onClick={() => setPopoverOpen(false)}>
          <BrandLogoIcon size="sm" />
          <span className="font-serif font-extrabold text-base text-main" style={{ letterSpacing: '0.02em' }}>
            {settings?.loungeName || 'Space8'}
          </span>
        </Link>

        {/* Desktop Minimal Quick Links */}
        <nav className="desktop-nav flex items-center gap-6">
          <NavLink to="/games" className={navItemClass}>Games</NavLink>
          <NavLink to="/rates" className={navItemClass}>Rates</NavLink>
          <NavLink to="/about" className={navItemClass}>About Us</NavLink>
          <NavLink to="/location" className={navItemClass}>Location</NavLink>
          <NavLink to="/my-bookings" className={navItemClass}>My Bookings</NavLink>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-whatsapp-icon"
            aria-label="WhatsApp"
            title="Chat on WhatsApp"
          >
            <MessageCircle size={16} />
          </a>
          <Link to="/book" className="btn btn-primary btn-sm rounded-full px-6">
            <CalendarCheck size={15} />
            <span>Book Now</span>
          </Link>
        </nav>

        {/* Right Controls: Theme Toggle + User Chip + Floating Popover Menu Button */}
        <div className="flex items-center gap-2 relative" ref={popoverRef}>
          <button
            type="button"
            onClick={toggleTheme}
            className="menu-circle-btn"
            style={{ width: '36px', height: '36px' }}
            aria-label={isDark ? 'Switch to Light mode' : 'Switch to Dark burgundy mode'}
            title={isDark ? 'Switch to Light mode' : 'Switch to Dark burgundy mode'}
          >
            <span className={`theme-toggle-icon ${isDark ? 'is-dark' : ''}`}>
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </span>
          </button>

          {isAuthenticated ? (
            <Link
              to="/my-bookings"
              className="user-profile-btn desktop-auth flex items-center gap-2"
              title="View My Bookings"
            >
              <div className="user-avatar">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <span className="user-name">{user?.name?.split(' ')[0]}</span>
            </Link>
          ) : (
            <Link to="/login" className="btn btn-outline btn-sm desktop-auth rounded-full">
              Login
            </Link>
          )}

          <button
            type="button"
            className={`menu-circle-btn ${popoverOpen ? 'is-open' : ''}`}
            onClick={() => setPopoverOpen(!popoverOpen)}
            aria-label={popoverOpen ? 'Close Navigation Menu' : 'Open Navigation Menu'}
            aria-expanded={popoverOpen}
          >
            <span className="hamburger-morph" aria-hidden="true">
              <span className="hamburger-line hamburger-line--top" />
              <span className="hamburger-line hamburger-line--mid" />
              <span className="hamburger-line hamburger-line--bot" />
            </span>
          </button>

          {/* Compact Frosted Glass Floating Popover Menu (Matches Video 0:13) */}
          {popoverOpen && (
            <div className="floating-popover-menu">
              <NavLink
                to="/games"
                className={({ isActive }) => `popover-menu-link ${isActive ? 'active' : ''}`}
                onClick={() => setPopoverOpen(false)}
              >
                <Gamepad2 size={16} className="text-burgundy" />
                <span>Play &amp; Games</span>
              </NavLink>

              <NavLink
                to="/rates"
                className={({ isActive }) => `popover-menu-link ${isActive ? 'active' : ''}`}
                onClick={() => setPopoverOpen(false)}
              >
                <DollarSign size={16} className="text-burgundy" />
                <span>Rates &amp; Pricing</span>
              </NavLink>

              <NavLink
                to="/about"
                className={({ isActive }) => `popover-menu-link ${isActive ? 'active' : ''}`}
                onClick={() => setPopoverOpen(false)}
              >
                <Info size={16} className="text-burgundy" />
                <span>About Us</span>
              </NavLink>

              <NavLink
                to="/location"
                className={({ isActive }) => `popover-menu-link ${isActive ? 'active' : ''}`}
                onClick={() => setPopoverOpen(false)}
              >
                <MapPin size={16} className="text-burgundy" />
                <span>Location &amp; Hours</span>
              </NavLink>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="popover-menu-link"
                onClick={() => setPopoverOpen(false)}
              >
                <MessageCircle size={16} className="text-success" />
                <span className="text-success font-bold">Chat on WhatsApp</span>
              </a>

              <div className="dropdown-divider" />

              <button
                type="button"
                onClick={toggleTheme}
                className="popover-menu-link justify-between"
              >
                <span className="flex items-center gap-2">
                  {isDark ? <Sun size={16} className="text-gold" /> : <Moon size={16} className="text-burgundy" />}
                  <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
                </span>
                <span className="text-xxs text-muted uppercase font-bold">
                  {isDark ? 'White' : 'Burgundy'}
                </span>
              </button>

              <NavLink
                to="/my-bookings"
                className={({ isActive }) => `popover-menu-link ${isActive ? 'active' : ''}`}
                onClick={() => setPopoverOpen(false)}
              >
                <CalendarCheck size={16} className="text-burgundy" />
                <span>My Bookings</span>
              </NavLink>

              {isAuthenticated ? (
                <>
                  <NavLink
                    to="/profile"
                    className={({ isActive }) => `popover-menu-link ${isActive ? 'active' : ''}`}
                    onClick={() => setPopoverOpen(false)}
                  >
                    <User size={16} className="text-burgundy" />
                    <span>Profile</span>
                  </NavLink>

                  {isOperationsUser && (
                    <NavLink
                      to="/admin"
                      className="popover-menu-link text-burgundy font-bold"
                      onClick={() => setPopoverOpen(false)}
                    >
                      <ShieldCheck size={16} />
                      <span>{isAdmin ? 'Admin Dashboard' : 'Staff Portal'}</span>
                    </NavLink>
                  )}

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="popover-menu-link text-danger"
                  >
                    <LogOut size={16} />
                    <span>Logout ({user?.name?.split(' ')[0]})</span>
                  </button>
                </>
              ) : (
                <>
                  <NavLink
                    to="/login"
                    className="popover-menu-link"
                    onClick={() => setPopoverOpen(false)}
                  >
                    <User size={16} className="text-burgundy" />
                    <span>Sign In</span>
                  </NavLink>
                  <NavLink
                    to="/register"
                    className="popover-menu-link"
                    onClick={() => setPopoverOpen(false)}
                  >
                    <ShieldCheck size={16} className="text-burgundy" />
                    <span>Create Account</span>
                  </NavLink>
                </>
              )}

              <Link
                to="/book"
                className="popover-book-pill"
                onClick={() => setPopoverOpen(false)}
              >
                <CalendarCheck size={16} />
                <span>Book Now</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;

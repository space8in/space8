import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import AdminLayout from './components/layout/AdminLayout';
import ScrollToTop from './components/common/ScrollToTop';

// Public Pages
import Home from './pages/Home';
import Games from './pages/Games';
import GameDetails from './pages/GameDetails';
import Booking from './pages/Booking';
import BookingConfirmation from './pages/BookingConfirmation';
import Rates from './pages/Rates';
import About from './pages/About';
import Location from './pages/Location';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

// Customer Protected Pages
import MyBookings from './pages/MyBookings';
import Profile from './pages/Profile';

// Admin & Staff Protected Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminGames from './pages/admin/AdminGames';
import AdminResources from './pages/admin/AdminResources';
import AdminBookings from './pages/admin/AdminBookings';
import AdminCalendar from './pages/admin/AdminCalendar';
import AdminRates from './pages/admin/AdminRates';
import AdminHours from './pages/admin/AdminHours';
import AdminCustomers from './pages/admin/AdminCustomers';
import AdminStaff from './pages/admin/AdminStaff';
import AdminOffers from './pages/admin/AdminOffers';
import AdminContent from './pages/admin/AdminContent';
import AdminGallery from './pages/admin/AdminGallery';
import AdminNotifications from './pages/admin/AdminNotifications';
import AdminSettings from './pages/admin/AdminSettings';

// Protected Route Component for Customer
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="text-center py-24 text-muted">Checking authentication...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

// Map permission keys to staff default landing routes
const PERMISSION_ROUTE_MAP = {
  dashboard: '/admin',
  bookings: '/admin/bookings',
  calendar: '/admin/calendar',
  games: '/admin/games',
  resources: '/admin/resources',
  hours: '/admin/hours',
  customers: '/admin/customers',
  offers: '/admin/offers',
  content: '/admin/content',
  gallery: '/admin/gallery',
  notifications: '/admin/notifications'
};

// Protected Route Component for Admin & Authorized Staff
const OperationsRoute = ({ children, requiredPermission = null, adminOnly = false }) => {
  const { isAuthenticated, isAdmin, isStaff, hasPermission, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="text-center py-24 text-muted">Verifying administrative access...</div>;
  }

  if (!isAuthenticated || !user) {
    // Redirect quietly to home so admin paths are never advertised to unauthorized callers
    return <Navigate to="/" replace />;
  }

  if (!isAdmin && !isStaff) {
    return <Navigate to="/" replace />;
  }

  if (adminOnly && !isAdmin) {
    // Redirect staff away from admin-only payment/settings/staff routes
    const firstAllowed = (user.permissions || []).find((p) => PERMISSION_ROUTE_MAP[p]);
    return <Navigate to={firstAllowed ? PERMISSION_ROUTE_MAP[firstAllowed] : '/'} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    const firstAllowed = (user.permissions || []).find((p) => PERMISSION_ROUTE_MAP[p]);
    if (firstAllowed && PERMISSION_ROUTE_MAP[firstAllowed] !== location.pathname) {
      return <Navigate to={PERMISSION_ROUTE_MAP[firstAllowed]} replace />;
    }
    return (
      <div className="card p-12 text-center">
        <h2 className="text-2xl font-serif text-danger mb-2">Access Restricted</h2>
        <p className="text-secondary text-sm">
          Your staff account does not have permission to view this section. Please contact your Lounge Administrator.
        </p>
      </div>
    );
  }

  return children;
};

const PublicLayout = ({ children }) => {
  const { isAdmin, loading } = useAuth();
  const location = useLocation();

  if (!loading && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar />
      <div className="flex-1 public-main-shell">
        <div key={location.pathname} className="route-stage-enter">
          {children}
        </div>
      </div>
      <Footer />
    </div>
  );
};

function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* Public Pages with Standard Lounge Navbar & Footer */}
        <Route path="/" element={<PublicLayout><Home /></PublicLayout>} />
        <Route path="/games" element={<PublicLayout><Games /></PublicLayout>} />
        <Route path="/games/:slug" element={<PublicLayout><GameDetails /></PublicLayout>} />
        <Route path="/book" element={<PublicLayout><Booking /></PublicLayout>} />
        <Route path="/booking-confirmation/:bookingId" element={<PublicLayout><BookingConfirmation /></PublicLayout>} />
        <Route path="/rates" element={<PublicLayout><Rates /></PublicLayout>} />
        <Route path="/about" element={<PublicLayout><About /></PublicLayout>} />
        <Route path="/contact" element={<Navigate to="/location" replace />} />
        <Route path="/location" element={<PublicLayout><Location /></PublicLayout>} />
        <Route path="/login" element={<PublicLayout><Login /></PublicLayout>} />
        <Route path="/register" element={<PublicLayout><Register /></PublicLayout>} />
        <Route path="/forgot-password" element={<PublicLayout><ForgotPassword /></PublicLayout>} />
        <Route path="/reset-password" element={<PublicLayout><ResetPassword /></PublicLayout>} />

        {/* Customer & Guest Bookings Page */}
        <Route
          path="/my-bookings"
          element={
            <PublicLayout>
              <MyBookings />
            </PublicLayout>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <PublicLayout>
                <Profile />
              </PublicLayout>
            </ProtectedRoute>
          }
        />

        {/* Admin & Staff Operations Portal Routes */}
        <Route
          path="/admin"
          element={
            <OperationsRoute>
              <AdminLayout />
            </OperationsRoute>
          }
        >
          <Route
            index
            element={
              <OperationsRoute requiredPermission="dashboard">
                <AdminDashboard />
              </OperationsRoute>
            }
          />
          <Route
            path="games"
            element={
              <OperationsRoute requiredPermission="games">
                <AdminGames />
              </OperationsRoute>
            }
          />
          <Route
            path="resources"
            element={
              <OperationsRoute requiredPermission="resources">
                <AdminResources />
              </OperationsRoute>
            }
          />
          <Route
            path="bookings"
            element={
              <OperationsRoute requiredPermission="bookings">
                <AdminBookings />
              </OperationsRoute>
            }
          />
          <Route
            path="calendar"
            element={
              <OperationsRoute requiredPermission="calendar">
                <AdminCalendar />
              </OperationsRoute>
            }
          />
          <Route
            path="rates"
            element={
              <OperationsRoute adminOnly={true}>
                <AdminRates />
              </OperationsRoute>
            }
          />
          <Route
            path="hours"
            element={
              <OperationsRoute requiredPermission="hours">
                <AdminHours />
              </OperationsRoute>
            }
          />
          <Route
            path="customers"
            element={
              <OperationsRoute requiredPermission="customers">
                <AdminCustomers />
              </OperationsRoute>
            }
          />
          <Route
            path="staff"
            element={
              <OperationsRoute adminOnly={true}>
                <AdminStaff />
              </OperationsRoute>
            }
          />
          <Route
            path="offers"
            element={
              <OperationsRoute requiredPermission="offers">
                <AdminOffers />
              </OperationsRoute>
            }
          />
          <Route
            path="content"
            element={
              <OperationsRoute requiredPermission="content">
                <AdminContent />
              </OperationsRoute>
            }
          />
          <Route
            path="gallery"
            element={
              <OperationsRoute requiredPermission="gallery">
                <AdminGallery />
              </OperationsRoute>
            }
          />
          <Route
            path="notifications"
            element={
              <OperationsRoute requiredPermission="notifications">
                <AdminNotifications />
              </OperationsRoute>
            }
          />
          <Route
            path="profile"
            element={<Profile />}
          />
          <Route
            path="settings"
            element={
              <OperationsRoute adminOnly={true}>
                <AdminSettings />
              </OperationsRoute>
            }
          />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;

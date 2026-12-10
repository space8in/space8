import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { Mail, Lock, ArrowRight } from 'lucide-react';
import BrandLogoIcon from '../components/common/BrandLogoIcon';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const { loungeName } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();

  const getDestination = () => {
    const fromState = location.state?.from;
    if (!fromState) return '/my-bookings';
    if (typeof fromState === 'string') return fromState;
    if (fromState.pathname) {
      return fromState.pathname + (fromState.search || '');
    }
    return '/my-bookings';
  };

  const routeByUserRole = (loggedInUser) => {
    if (loggedInUser.role === 'admin' || loggedInUser.role === 'staff') {
      navigate('/admin');
    } else {
      navigate(getDestination(), { replace: true });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await login(email, password);
    setSubmitting(false);

    if (res?.success) {
      routeByUserRole(res.user);
    }
  };

  return (
    <div className="login-page py-16">
      <div className="container max-w-md mx-auto">
        <div className="card p-8 border-gold">
          <div className="text-center mb-6">
            <BrandLogoIcon size="lg" className="mx-auto mb-3" />

            <h1 className="text-2xl font-serif font-bold text-main">{loungeName} Sign In</h1>
            <p className="text-secondary text-xs mt-1">
              Sign in with your account credentials to manage reservations or access your workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.5rem' }}
                />
                <Mail size={16} className="text-muted absolute left-3 top-3.5" />
              </div>
            </div>

            <div className="form-group">
              <div className="flex justify-between items-center mb-1">
                <label className="form-label mb-0">Password</label>
                <Link to="/forgot-password" className="text-xs text-gold hover:underline">
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.5rem' }}
                />
                <Lock size={16} className="text-muted absolute left-3 top-3.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary w-full py-3 mt-4"
            >
              <span>{submitting ? 'Authenticating...' : 'Sign In'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-color text-center text-xs text-secondary">
            Don't have an account yet?{' '}
            <Link to="/register" state={location.state} className="text-gold font-bold hover:underline">
              Register here
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;

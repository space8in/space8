import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { Mail, Lock, ArrowRight, ShieldCheck, ArrowLeft, RefreshCw } from 'lucide-react';
import BrandLogoIcon from '../components/common/BrandLogoIcon';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Admin-only Email OTP Verification Window State
  const [otpWindow, setOtpWindow] = useState(false);
  const [pendingAdminEmail, setPendingAdminEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const { login, verifyEmailOtp, resendOtp } = useAuth();
  const { loungeName } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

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

    if (res?.requiresOtp) {
      setPendingAdminEmail(res.email || email.trim().toLowerCase());
      setOtpCode('');
      setResendCooldown(60);
      setOtpWindow(true);
      return;
    }

    if (res?.success && res.user) {
      routeByUserRole(res.user);
    }
  };

  const handleVerifyAdminOtp = async (e) => {
    e.preventDefault();
    if (!otpCode.trim()) return;
    setVerifyingOtp(true);
    const res = await verifyEmailOtp(pendingAdminEmail, otpCode);
    setVerifyingOtp(false);

    if (res?.success && res.user) {
      routeByUserRole(res.user);
    }
  };

  const handleResendAdminOtp = async () => {
    if (resendCooldown > 0 || resendingOtp) return;
    setResendingOtp(true);
    const res = await resendOtp(pendingAdminEmail);
    setResendingOtp(false);
    setResendCooldown(res?.retryAfter || 60);
  };

  if (otpWindow) {
    return (
      <div className="login-page py-16">
        <div className="container max-w-md mx-auto">
          <div className="card p-8 border-gold">
            <div className="text-center mb-6">
              <div className="w-14 h-14 rounded-full bg-gold/15 text-gold border border-gold flex items-center justify-center mx-auto mb-3">
                <ShieldCheck size={28} />
              </div>
              <span className="badge badge-gold text-xxs mb-2">Admin Security Verification</span>
              <h1 className="text-2xl font-serif font-bold text-main">Enter Email OTP</h1>
              <p className="text-secondary text-xs mt-1 leading-relaxed">
                We sent a 6-digit verification code to{' '}
                <strong className="text-burgundy">{pendingAdminEmail}</strong>. Enter it below to unlock the {loungeName} Admin Desk.
              </p>
            </div>

            <form onSubmit={handleVerifyAdminOtp}>
              <div className="form-group">
                <label className="form-label">6-Digit Verification Code *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  placeholder="• • • • • •"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="form-control text-center font-mono text-2xl font-bold tracking-widest"
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={verifyingOtp || otpCode.length !== 6}
                className="btn btn-primary w-full py-3 mt-2 font-bold"
              >
                <span>{verifyingOtp ? 'Verifying Admin OTP...' : 'Verify & Open Admin Desk'}</span>
                <ArrowRight size={16} />
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-color flex items-center justify-between gap-2 flex-wrap text-xs">
              <button
                type="button"
                onClick={() => {
                  setOtpWindow(false);
                  setOtpCode('');
                }}
                className="btn btn-outline btn-xs flex items-center gap-1"
              >
                <ArrowLeft size={13} />
                <span>Back to Sign In</span>
              </button>

              <button
                type="button"
                onClick={handleResendAdminOtp}
                disabled={resendCooldown > 0 || resendingOtp}
                className="btn btn-outline btn-xs text-gold flex items-center gap-1"
              >
                <RefreshCw size={12} />
                <span>
                  {resendingOtp
                    ? 'Sending...'
                    : resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : 'Resend OTP'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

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

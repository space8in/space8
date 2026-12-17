import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { User, Mail, Phone, Lock, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import BrandLogoIcon from '../components/common/BrandLogoIcon';
import { validatePersonName, validateMobilePhone } from '../utils/venueDate';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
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

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validatePersonName(name)) {
      toast.error('Please enter a valid full name (at least 2 letters, no numbers).');
      return;
    }

    if (!validateMobilePhone(phone)) {
      toast.error('Please enter a valid 10-digit mobile number (e.g. +91 98765 43210).');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      toast.error('Password must be at least 6 characters long.');
      return;
    }

    setSubmitting(true);
    const res = await register({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password
    });
    setSubmitting(false);

    if (res?.success) {
      navigate(getDestination(), { replace: true });
    }
  };

  return (
    <div className="register-page py-16">
      <div className="container max-w-md mx-auto">
        <div className="card p-8 border-gold">
          <div className="text-center mb-6">
            <BrandLogoIcon size="lg" className="mx-auto mb-3" />
            <h1 className="text-2xl font-serif font-bold text-main">Join {loungeName}</h1>
            <p className="text-secondary text-xs mt-1">
              Create an account for instant table reservations and pay-after-play Order ID tracking.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.5rem' }}
                />
                <User size={16} className="text-muted absolute left-3 top-3.5" />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Email Address *</label>
              <div className="relative">
                <input
                  type="email"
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
              <label className="form-label">Mobile Number *</label>
              <div className="relative">
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.5rem' }}
                />
                <Phone size={16} className="text-muted absolute left-3 top-3.5" />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Password *</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="Min. 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.5rem' }}
                />
                <Lock size={16} className="text-muted absolute left-3 top-3.5" />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Confirm Password *</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="Re-type password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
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
              <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-color text-center text-xs text-secondary">
            Already have an account?{' '}
            <Link to="/login" state={location.state} className="text-gold font-bold hover:underline">
              Log in here
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;

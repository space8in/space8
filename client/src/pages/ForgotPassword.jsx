import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { Mail, ArrowLeft, Send } from 'lucide-react';
import toast from 'react-hot-toast';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data.success) {
        toast.success(res.data.message);
        setSent(true);
        if (res.data.devResetUrl) {
          setDevResetUrl(res.data.devResetUrl);
        }
      }
    } catch (err) {
      toast.error('An error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="forgot-password-page py-16">
      <div className="container max-w-md mx-auto">
        <div className="card p-8 border-gold">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-serif font-bold text-main">Reset Password</h1>
            <p className="text-secondary text-xs mt-1">
              Enter your registered email address to receive password reset instructions.
            </p>
          </div>

          {!sent ? (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Email Address</label>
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

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary w-full py-3 mt-4"
              >
                <span>{submitting ? 'Sending Request...' : 'Send Reset Link'}</span>
                <Send size={16} />
              </button>
            </form>
          ) : (
            <div className="text-center py-4">
              <p className="text-sm text-secondary mb-4 leading-relaxed">
                If that email matches an active account, password reset instructions have been dispatched.
              </p>
              {devResetUrl && (
                <div className="p-3 bg-secondary rounded border border-gold text-xs text-left mb-4 break-all">
                  <span className="font-bold text-gold block mb-1">Development Testing Link:</span>
                  <a href={devResetUrl} className="text-gold underline">{devResetUrl}</a>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 pt-4 border-t border-color text-center">
            <Link to="/login" className="text-xs text-secondary hover:text-gold flex items-center justify-center gap-1">
              <ArrowLeft size={14} /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;


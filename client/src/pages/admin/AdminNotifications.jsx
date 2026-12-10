import React, { useState } from 'react';
import { Bell, Mail, ShieldAlert, CheckCircle2, Send, Info } from 'lucide-react';
import toast from 'react-hot-toast';

const AdminNotifications = () => {
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);

  const handleTestDispatch = (e) => {
    e.preventDefault();
    setTesting(true);
    setTimeout(() => {
      toast.success(`Test notification simulated for ${testEmail}`);
      setTesting(false);
    }, 800);
  };

  return (
    <div className="admin-notifications-page">
      {/* Header */}
      <div className="mb-8">
        <span className="badge badge-gold mb-1">Email System</span>
        <h1 className="text-3xl font-serif">Notification Settings & Dispatch</h1>
        <p className="text-secondary text-sm mt-0.5">
          Automated customer booking confirmations, cancellations, and reception notifications.
        </p>
      </div>

      <div className="grid grid-cols-1 lg-grid-cols-3 gap-8">
        {/* Templates List (2 cols) */}
        <div className="card p-6" style={{ gridColumn: 'span 2' }}>
          <h3 className="font-serif font-bold text-lg mb-4 text-gold flex items-center gap-2">
            <Mail size={18} />
            <span>Automated Customer Email Triggers</span>
          </h3>

          <div className="flex flex-col gap-4">
            <div className="p-4 bg-secondary rounded-lg border border-color flex items-start justify-between gap-4">
              <div>
                <span className="badge badge-success mb-1">Active Trigger</span>
                <h4 className="font-bold text-main text-base">Booking Confirmation Dispatch</h4>
                <p className="text-xs text-secondary mt-1">
                  Dispatches immediately upon customer reservation confirmation. Includes unique booking reference, table number, start/end timestamps, and arrival instructions.
                </p>
              </div>
              <span className="badge badge-gold text-xs">HTML & Plain Text</span>
            </div>

            <div className="p-4 bg-secondary rounded-lg border border-color flex items-start justify-between gap-4">
              <div>
                <span className="badge badge-success mb-1">Active Trigger</span>
                <h4 className="font-bold text-main text-base">Cancellation & Refund Notice</h4>
                <p className="text-xs text-secondary mt-1">
                  Fires when a reservation is cancelled by either the customer or reception desk. Confirms table release and refund eligibility.
                </p>
              </div>
              <span className="badge badge-gold text-xs">HTML & Plain Text</span>
            </div>

            <div className="p-4 bg-secondary rounded-lg border border-color flex items-start justify-between gap-4">
              <div>
                <span className="badge badge-warning mb-1">Optional Trigger</span>
                <h4 className="font-bold text-main text-base">Pre-Session Slot Reminder</h4>
                <p className="text-xs text-secondary mt-1">
                  Sent 2 hours before the scheduled play time to remind customers of their upcoming session.
                </p>
              </div>
              <span className="badge badge-gold text-xs">Configurable</span>
            </div>
          </div>
        </div>

        {/* Server SMTP Status & Test Card (1 col) */}
        <div>
          <div className="card p-6 mb-6">
            <h4 className="font-serif font-bold text-base mb-3 text-gold flex items-center gap-2">
              <ShieldAlert size={16} />
              <span>Provider Status</span>
            </h4>

            <div className="p-3 bg-secondary rounded border border-color text-xs text-secondary mb-4 leading-relaxed">
              <p className="mb-2">
                Email OTP &amp; booking notifications use <strong className="text-gold">Resend</strong> configured via <code className="text-gold">RESEND_API_KEY</code> in <code className="text-gold">server/.env</code>.
              </p>
              <p className="text-muted">
                Registration verification OTP emails require a valid <code className="text-main">RESEND_API_KEY</code> to dispatch verification codes to new customers.
              </p>
            </div>

            <form onSubmit={handleTestDispatch}>
              <div className="form-group mb-3">
                <label className="form-label text-xs">Simulate Notification To Email</label>
                <input
                  type="email"
                  required
                  placeholder="recipient@example.com"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  className="form-control text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={testing}
                className="btn btn-outline btn-sm w-full"
              >
                <Send size={14} />
                <span>{testing ? 'Testing...' : 'Test Send'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminNotifications;


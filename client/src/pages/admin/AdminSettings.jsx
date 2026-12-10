import React, { useState, useEffect } from 'react';
import { getSiteSettings, updateSiteSettings } from '../../services/adminService';
import { useSettings } from '../../context/SettingsContext';
import { Settings, Save, ShieldCheck, DollarSign, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

const AdminSettings = () => {
  const { refreshSettings } = useSettings();
  const [settingsData, setSettingsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchSettingsData = async () => {
      try {
        const res = await getSiteSettings();
        if (res.success) {
          setSettingsData(res.data);
        }
      } catch (err) {
        toast.error('Failed to load settings.');
      } finally {
        setLoading(false);
      }
    };
    fetchSettingsData();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateSiteSettings(settingsData);
      if (res.success) {
        toast.success('Lounge rules & operational settings updated!');
        refreshSettings();
      }
    } catch (err) {
      toast.error('Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-muted">Loading settings...</div>;
  }

  const bSettings = settingsData.bookingSettings || {};
  const cPolicy = settingsData.cancellationPolicy || {};

  return (
    <div className="admin-settings-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Configuration Engine</span>
          <h1 className="text-3xl font-serif">Global Lounge Settings</h1>
          <p className="text-secondary text-sm mt-0.5">
            Configure currency standards, timezones, reservation policies, and deposit requirements.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave}>
        {/* Currency & Localization */}
        <div className="card p-6 mb-6">
          <h3 className="font-serif font-bold text-lg mb-4 text-gold flex items-center gap-2">
            <DollarSign size={18} />
            <span>Currency & Regional Localization</span>
          </h3>

          <div className="grid grid-cols-1 md-grid-cols-3 gap-4">
            <div className="form-group mb-0">
              <label className="form-label">Currency Code</label>
              <input
                type="text"
                value={settingsData.currency || 'INR'}
                onChange={(e) => setSettingsData({ ...settingsData, currency: e.target.value })}
                className="form-control"
              />
            </div>
            <div className="form-group mb-0">
              <label className="form-label">Currency Symbol</label>
              <input
                type="text"
                value={settingsData.currencySymbol || '₹'}
                onChange={(e) => setSettingsData({ ...settingsData, currencySymbol: e.target.value })}
                className="form-control"
              />
            </div>
            <div className="form-group mb-0">
              <label className="form-label">Official Timezone</label>
              <input
                type="text"
                value={settingsData.timeZone || 'Asia/Kolkata'}
                onChange={(e) => setSettingsData({ ...settingsData, timeZone: e.target.value })}
                className="form-control"
              />
            </div>
          </div>
        </div>

        {/* Online Reservation Rules */}
        <div className="card p-6 mb-6">
          <h3 className="font-serif font-bold text-lg mb-4 text-gold flex items-center gap-2">
            <Clock size={18} />
            <span>Online Booking Engine Rules</span>
          </h3>

          <div className="grid grid-cols-1 md-grid-cols-2 gap-4 mb-4">
            <div className="form-group">
              <label className="form-label">Maximum Advance Booking Window (Days)</label>
              <input
                type="number"
                min={1}
                max={90}
                value={bSettings.maxAdvanceDays || 14}
                onChange={(e) => setSettingsData({
                  ...settingsData,
                  bookingSettings: { ...bSettings, maxAdvanceDays: Number(e.target.value) }
                })}
                className="form-control"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Table Cleaning / Buffer Time (Minutes between slots)</label>
              <select
                value={bSettings.bufferTimeMinutes || 0}
                onChange={(e) => setSettingsData({
                  ...settingsData,
                  bookingSettings: { ...bSettings, bufferTimeMinutes: Number(e.target.value) }
                })}
                className="form-select"
              >
                <option value={0}>0 Minutes (Immediate back-to-back)</option>
                <option value={15}>15 Minutes buffer</option>
                <option value={30}>30 Minutes buffer</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-2 border-t border-color">
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={bSettings.requireLogin || false}
                onChange={(e) => setSettingsData({
                  ...settingsData,
                  bookingSettings: { ...bSettings, requireLogin: e.target.checked }
                })}
              />
              <span>Require Customer Registration / Login before Booking (Disable for Guest Bookings)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={bSettings.requireDeposit || false}
                onChange={(e) => setSettingsData({
                  ...settingsData,
                  bookingSettings: { ...bSettings, requireDeposit: e.target.checked }
                })}
              />
              <span>Require Advance Deposit for Reservations</span>
            </label>
          </div>
        </div>

        {/* Cancellation Policy */}
        <div className="card p-6 mb-6">
          <h3 className="font-serif font-bold text-lg mb-4 text-gold flex items-center gap-2">
            <ShieldCheck size={18} />
            <span>Cancellation & Refund Policy</span>
          </h3>

          <div className="grid grid-cols-1 md-grid-cols-2 gap-4 mb-4">
            <div className="form-group">
              <label className="form-label">Free Cancellation Cut-off (Hours prior to start)</label>
              <input
                type="number"
                min={0}
                max={48}
                value={cPolicy.allowedHoursBefore || 2}
                onChange={(e) => setSettingsData({
                  ...settingsData,
                  cancellationPolicy: { ...cPolicy, allowedHoursBefore: Number(e.target.value) }
                })}
                className="form-control"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Refund Percentage (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={cPolicy.refundPercentage || 100}
                onChange={(e) => setSettingsData({
                  ...settingsData,
                  cancellationPolicy: { ...cPolicy, refundPercentage: Number(e.target.value) }
                })}
                className="form-control"
              />
            </div>
          </div>

          <div className="form-group mb-0">
            <label className="form-label">Customer-Facing Policy Statement</label>
            <textarea
              rows={2}
              value={cPolicy.terms || ''}
              onChange={(e) => setSettingsData({
                ...settingsData,
                cancellationPolicy: { ...cPolicy, terms: e.target.value }
              })}
              className="form-control"
            />
          </div>
        </div>

        <div className="flex justify-end mb-8">
          <button
            type="submit"
            disabled={saving}
            className="btn btn-gold btn-lg flex items-center gap-2"
          >
            <Save size={18} />
            <span>{saving ? 'Saving...' : 'Save All Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminSettings;


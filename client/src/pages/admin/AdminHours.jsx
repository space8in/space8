import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  getBusinessHours,
  updateBusinessHours,
  addException,
  deleteException
} from '../../services/adminService';
import { Clock, Save, PlusCircle, Trash2, Calendar, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

const AdminHours = () => {
  const [hoursList, setHoursList] = useState([]);
  const [exceptions, setExceptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // New Exception Modal
  const [showExceptionModal, setShowExceptionModal] = useState(false);
  const [exceptionDate, setExceptionDate] = useState('');
  const [exceptionReason, setExceptionReason] = useState('Public Holiday');
  const [isFullClosure, setIsFullClosure] = useState(true);
  const [specialOpen, setSpecialOpen] = useState('12:00');
  const [specialClose, setSpecialClose] = useState('18:00');

  const fetchHours = async () => {
    setLoading(true);
    try {
      const res = await getBusinessHours();
      if (res.success) {
        setHoursList(res.hours || []);
        setExceptions(res.exceptions || []);
      }
    } catch (err) {
      toast.error('Failed to load business hours.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHours();
  }, []);

  const handleHourChange = (index, field, value) => {
    const updated = [...hoursList];
    updated[index][field] = value;
    setHoursList(updated);
  };

  const handleSaveHours = async () => {
    setSaving(true);
    try {
      const res = await updateBusinessHours(hoursList);
      if (res.success) {
        toast.success('Weekly business hours saved.');
        fetchHours();
      }
    } catch (err) {
      toast.error('Failed to update business hours.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddException = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        date: exceptionDate,
        isClosed: isFullClosure,
        specialOpenTime: isFullClosure ? null : specialOpen,
        specialCloseTime: isFullClosure ? null : specialClose,
        reason: exceptionReason.trim()
      };

      const res = await addException(payload);
      if (res.success) {
        toast.success('Holiday exception created.');
        setShowExceptionModal(false);
        setExceptionDate('');
        fetchHours();
      }
    } catch (err) {
      toast.error('Failed to create exception.');
    }
  };

  const handleDeleteException = async (id) => {
    try {
      await deleteException(id);
      toast.success('Exception removed.');
      fetchHours();
    } catch (err) {
      toast.error('Failed to remove exception.');
    }
  };

  return (
    <div className="admin-hours-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Operating Schedule</span>
          <h1 className="text-3xl font-serif">Opening Hours & Exceptions</h1>
          <p className="text-secondary text-sm mt-0.5">
            Set daily operating times, extended weekend hours, and special closure holidays.
          </p>
        </div>
        <button
          onClick={handleSaveHours}
          disabled={saving}
          className="btn btn-gold btn-sm flex items-center gap-2"
        >
          <Save size={16} />
          <span>{saving ? 'Saving...' : 'Save Weekly Schedule'}</span>
        </button>
      </div>

      {/* 7-Day Weekly Hours Table */}
      <div className="card p-0 overflow-hidden mb-8">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Day of Week</th>
                <th>Status</th>
                <th>Opening Time (24h)</th>
                <th>Closing Time (24h)</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-muted">Loading schedule...</td>
                </tr>
              ) : (
                hoursList.map((day, idx) => (
                  <tr key={day.dayOfWeek}>
                    <td>
                      <span className="font-bold text-main">{day.dayName}</span>
                    </td>
                    <td>
                      <label className="flex items-center gap-2 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={!day.isClosed}
                          onChange={(e) => handleHourChange(idx, 'isClosed', !e.target.checked)}
                        />
                        <span className={`badge ${!day.isClosed ? 'badge-success' : 'badge-danger'}`}>
                          {!day.isClosed ? 'Open' : 'Closed'}
                        </span>
                      </label>
                    </td>
                    <td>
                      <input
                        type="time"
                        disabled={day.isClosed}
                        value={day.openingTime}
                        onChange={(e) => handleHourChange(idx, 'openingTime', e.target.value)}
                        className="form-control text-sm"
                        style={{ width: '130px', height: '34px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="time"
                        disabled={day.isClosed}
                        value={day.closingTime}
                        onChange={(e) => handleHourChange(idx, 'closingTime', e.target.value)}
                        className="form-control text-sm"
                        style={{ width: '130px', height: '34px' }}
                      />
                    </td>
                    <td>
                      <span className="text-xs text-muted">
                        {day.dayOfWeek === 5 || day.dayOfWeek === 6 ? 'Extended weekend play' : 'Standard session'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Exceptions & Holidays */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-4">
          <div>
            <h3 className="font-serif font-bold text-lg text-gold flex items-center gap-2">
              <Calendar size={18} />
              <span>Holiday & Special Exceptions</span>
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Specific dates where the lounge is fully closed or operates on modified hours.
            </p>
          </div>
          <button
            onClick={() => setShowExceptionModal(true)}
            className="btn btn-outline btn-sm flex items-center gap-1.5"
          >
            <PlusCircle size={16} />
            <span>Add Date Exception</span>
          </button>
        </div>

        {exceptions.length === 0 ? (
          <div className="p-6 text-center bg-secondary rounded border border-color text-xs text-secondary">
            No upcoming holiday exceptions registered. All standard weekly hours apply.
          </div>
        ) : (
          <div className="grid grid-cols-1 md-grid-cols-2 lg-grid-cols-3 gap-4">
            {exceptions.map((ex) => (
              <div key={ex._id} className="p-4 bg-secondary rounded-lg border border-color flex items-center justify-between">
                <div>
                  <span className={`badge ${ex.isClosed ? 'badge-danger' : 'badge-warning'} mb-1.5`}>
                    {ex.isClosed ? 'Closed All Day' : `Hours: ${ex.specialOpenTime} – ${ex.specialCloseTime}`}
                  </span>
                  <p className="font-bold text-sm text-main">{ex.date}</p>
                  <p className="text-xs text-secondary">{ex.reason}</p>
                </div>
                <button
                  onClick={() => handleDeleteException(ex._id)}
                  className="btn btn-danger btn-sm p-1.5"
                  title="Remove exception"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Exception Modal (Portaled) */}
      {showExceptionModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setShowExceptionModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold truncate">Add Special Date Exception</h3>
                <button onClick={() => setShowExceptionModal(false)} className="btn btn-outline btn-sm flex-shrink-0">✕</button>
              </div>
              <form onSubmit={handleAddException} className="modal-booking-form">
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Exception Date *</label>
                  <input
                    type="date"
                    required
                    value={exceptionDate}
                    onChange={(e) => setExceptionDate(e.target.value)}
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Occasion / Reason *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Annual Club Deep Clean & Re-felting"
                    value={exceptionReason}
                    onChange={(e) => setExceptionReason(e.target.value)}
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={isFullClosure}
                      onChange={(e) => setIsFullClosure(e.target.checked)}
                    />
                    <span>Full Day Closure</span>
                  </label>
                </div>

                {!isFullClosure && (
                  <div className="grid grid-cols-1 sm-grid-cols-2 gap-3 p-3 bg-secondary rounded border border-color">
                    <div className="form-group mb-0">
                      <label className="form-label">Open Time</label>
                      <input
                        type="time"
                        value={specialOpen}
                        onChange={(e) => setSpecialOpen(e.target.value)}
                        className="form-control text-sm"
                      />
                    </div>
                    <div className="form-group mb-0">
                      <label className="form-label">Close Time</label>
                      <input
                        type="time"
                        value={specialClose}
                        onChange={(e) => setSpecialClose(e.target.value)}
                        className="form-control text-sm"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setShowExceptionModal(false)} className="btn btn-outline btn-sm">
                  Cancel
                </button>
                <button type="submit" className="btn btn-gold btn-sm">
                  Save Exception
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
};

export default AdminHours;


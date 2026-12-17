import React, { useState, useEffect } from 'react';
import { getRates, updateGameRate } from '../../services/adminService';
import { useSettings } from '../../context/SettingsContext';
import { DollarSign, Save, Edit2, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import { invalidateGamesCache } from '../../services/gameService';

const AdminRates = () => {
  const { currencySymbol } = useSettings();
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [saving, setSaving] = useState(false);

  const fetchRatesList = async () => {
    setLoading(true);
    try {
      const res = await getRates();
      if (res.success) {
        setRates(res.rates || []);
      }
    } catch (err) {
      toast.error('Failed to load rates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRatesList();
  }, []);

  const startEdit = (game) => {
    setEditingId(game._id);
    setEditForm({
      basePrice: game.pricingConfiguration?.basePrice || 100,
      priceUnit: game.pricingConfiguration?.priceUnit || 'per_hour',
      peakPrice: game.pricingConfiguration?.peakPrice || '',
      peakHoursStart: game.pricingConfiguration?.peakHoursStart || '18:00',
      peakHoursEnd: game.pricingConfiguration?.peakHoursEnd || '23:30',
      weekendMultiplier: game.pricingConfiguration?.weekendMultiplier || 1.0,
      extra15MinPrice:
        game.pricingConfiguration?.extra15MinPrice ?? '',
      extra30MinPrice:
        game.pricingConfiguration?.extra30MinPrice ?? ''
    });
  };

  const handleSave = async (gameId) => {
    setSaving(true);
    try {
      const payload = {
        basePrice: Number(editForm.basePrice),
        priceUnit: editForm.priceUnit,
        peakPrice: editForm.peakPrice ? Number(editForm.peakPrice) : null,
        peakHoursStart: editForm.peakHoursStart,
        peakHoursEnd: editForm.peakHoursEnd,
        weekendMultiplier: Number(editForm.weekendMultiplier),
        extra15MinPrice:
          editForm.extra15MinPrice !== '' && editForm.extra15MinPrice !== null
            ? Number(editForm.extra15MinPrice)
            : null,
        extra30MinPrice:
          editForm.extra30MinPrice !== '' && editForm.extra30MinPrice !== null
            ? Number(editForm.extra30MinPrice)
            : null
      };

      const res = await updateGameRate(gameId, payload);
      if (res.success) {
        toast.success(res.message);
        invalidateGamesCache();
        setEditingId(null);
        fetchRatesList();
      }
    } catch (err) {
      toast.error('Failed to update game rate.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-rates-page">
      {/* Header */}
      <div className="mb-8">
        <span className="badge badge-gold mb-1">Dynamic Tariff</span>
        <h1 className="text-3xl font-serif">Rates & Pricing Management</h1>
        <p className="text-secondary text-sm mt-0.5">
          Configure game base tariffs, duration increments, peak-hours surcharges, and weekend multipliers.
        </p>
      </div>

      <div className="card p-0 overflow-hidden mb-8">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Game / Category</th>
                <th>Standard Rate</th>
                <th>Pricing Unit</th>
                <th>Peak Hours Rate</th>
                <th>Peak Window</th>
                <th>Weekend Factor</th>
                <th>Extra +15m Rate</th>
                <th>Extra +30m Rate</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-muted">Loading pricing structures...</td>
                </tr>
              ) : (
                rates.map((game) => {
                  const isEditing = editingId === game._id;
                  return (
                    <tr key={game._id}>
                      <td>
                        <p className="font-bold text-main">{game.name}</p>
                        <span className="badge badge-gold" style={{ fontSize: '0.65rem' }}>{game.category}</span>
                      </td>

                      {/* Standard Rate */}
                      <td>
                        {isEditing ? (
                          <input
                            type="number"
                            min={0}
                            value={editForm.basePrice}
                            onChange={(e) => setEditForm({ ...editForm, basePrice: e.target.value })}
                            className="form-control text-sm"
                            style={{ width: '100px', height: '34px' }}
                          />
                        ) : (
                          <span className="font-serif font-bold text-gold text-lg">
                            {currencySymbol}{game.pricingConfiguration?.basePrice}
                          </span>
                        )}
                      </td>

                      {/* Unit */}
                      <td>
                        {isEditing ? (
                          <select
                            value={editForm.priceUnit}
                            onChange={(e) => setEditForm({ ...editForm, priceUnit: e.target.value })}
                            className="form-select text-xs"
                            style={{ height: '34px' }}
                          >
                            <option value="per_hour">Per Hour</option>
                            <option value="per_30_min">Per 30 Mins</option>
                          </select>
                        ) : (
                          <span className="text-xs text-secondary">
                            {game.pricingConfiguration?.priceUnit === 'per_30_min' ? 'Per 30 Minutes' : 'Per Hour'}
                          </span>
                        )}
                      </td>

                      {/* Peak Rate */}
                      <td>
                        {isEditing ? (
                          <input
                            type="number"
                            placeholder="Optional"
                            value={editForm.peakPrice}
                            onChange={(e) => setEditForm({ ...editForm, peakPrice: e.target.value })}
                            className="form-control text-sm"
                            style={{ width: '100px', height: '34px' }}
                          />
                        ) : (
                          <span className="text-sm font-bold text-main">
                            {game.pricingConfiguration?.peakPrice ? `${currencySymbol}${game.pricingConfiguration.peakPrice}` : 'None'}
                          </span>
                        )}
                      </td>

                      {/* Peak Window */}
                      <td>
                        {isEditing ? (
                          <div className="flex items-center gap-1 text-xs">
                            <input
                              type="time"
                              value={editForm.peakHoursStart}
                              onChange={(e) => setEditForm({ ...editForm, peakHoursStart: e.target.value })}
                              className="form-control p-1 text-xs"
                              style={{ width: '80px', height: '34px' }}
                            />
                            <span>to</span>
                            <input
                              type="time"
                              value={editForm.peakHoursEnd}
                              onChange={(e) => setEditForm({ ...editForm, peakHoursEnd: e.target.value })}
                              className="form-control p-1 text-xs"
                              style={{ width: '80px', height: '34px' }}
                            />
                          </div>
                        ) : (
                          <span className="text-xs text-muted">
                            {game.pricingConfiguration?.peakHoursStart || '18:00'} – {game.pricingConfiguration?.peakHoursEnd || '23:30'}
                          </span>
                        )}
                      </td>

                      {/* Weekend Multiplier */}
                      <td>
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.05"
                            min="0.5"
                            max="3.0"
                            value={editForm.weekendMultiplier}
                            onChange={(e) => setEditForm({ ...editForm, weekendMultiplier: e.target.value })}
                            className="form-control text-sm"
                            style={{ width: '80px', height: '34px' }}
                          />
                        ) : (
                          <span className="text-xs font-bold text-gold">
                            {game.pricingConfiguration?.weekendMultiplier}x
                          </span>
                        )}
                      </td>

                      {/* Extra +15m Rate */}
                      <td>
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            placeholder="Auto"
                            value={editForm.extra15MinPrice}
                            onChange={(e) => setEditForm({ ...editForm, extra15MinPrice: e.target.value })}
                            className="form-control text-sm"
                            style={{ width: '88px', height: '34px' }}
                            title="Leave blank to calculate proportionally from hourly rate"
                          />
                        ) : (
                          <span className="text-sm font-bold text-main">
                            {game.pricingConfiguration?.extra15MinPrice !== null &&
                            game.pricingConfiguration?.extra15MinPrice !== undefined
                              ? `${currencySymbol}${game.pricingConfiguration.extra15MinPrice}`
                              : `Auto (${currencySymbol}${Math.round(
                                  ((game.pricingConfiguration?.basePrice || 0) *
                                    (game.pricingConfiguration?.priceUnit === 'per_30_min' ? 2 : 1)) /
                                    4
                                )})`}
                          </span>
                        )}
                      </td>

                      {/* Extra +30m Rate */}
                      <td>
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            placeholder="Auto"
                            value={editForm.extra30MinPrice}
                            onChange={(e) => setEditForm({ ...editForm, extra30MinPrice: e.target.value })}
                            className="form-control text-sm"
                            style={{ width: '88px', height: '34px' }}
                            title="Leave blank to calculate proportionally from hourly rate"
                          />
                        ) : (
                          <span className="text-sm font-bold text-main">
                            {game.pricingConfiguration?.extra30MinPrice !== null &&
                            game.pricingConfiguration?.extra30MinPrice !== undefined
                              ? `${currencySymbol}${game.pricingConfiguration.extra30MinPrice}`
                              : `Auto (${currencySymbol}${Math.round(
                                  ((game.pricingConfiguration?.basePrice || 0) *
                                    (game.pricingConfiguration?.priceUnit === 'per_30_min' ? 2 : 1)) /
                                    2
                                )})`}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="text-right">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleSave(game._id)}
                              disabled={saving}
                              className="btn btn-gold btn-sm p-1.5"
                            >
                              <Save size={14} />
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="btn btn-outline btn-sm p-1.5"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => startEdit(game)}
                            className="btn btn-outline btn-sm p-1.5"
                            title="Edit rates"
                          >
                            <Edit2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card p-5 bg-secondary border-color flex items-start gap-3">
        <ShieldAlert size={22} className="text-gold flex-shrink-0 mt-0.5" />
        <div className="text-xs text-secondary leading-relaxed">
          <p className="font-bold text-main mb-0.5">Pricing Snapshot Guarantee:</p>
          Updating rates alters only new future reservations. Historical bookings preserve their original confirmed pricing snapshot intact in accordance with system design requirements.
        </div>
      </div>
    </div>
  );
};

export default AdminRates;


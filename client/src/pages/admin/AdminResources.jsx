import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useConfirm } from '../../context/ConfirmContext';
import {
  getAdminResources,
  createAdminResource,
  updateAdminResource,
  deleteAdminResource,
  addMaintenanceBlock,
  removeMaintenanceBlock,
  getAdminGames
} from '../../services/adminService';
import { useSettings } from '../../context/SettingsContext';
import {
  Layers,
  PlusCircle,
  Edit2,
  Trash2,
  Wrench,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Calendar,
  Clock
} from 'lucide-react';
import toast from 'react-hot-toast';

const AdminResources = () => {
  const { currencySymbol } = useSettings();
  const { confirm } = useConfirm();
  const [resources, setResources] = useState([]);
  const [games, setGames] = useState([]);
  const [selectedGameFilter, setSelectedGameFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Add / Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingResource, setEditingResource] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    gameId: '',
    resourceCode: '',
    description: '',
    capacity: 4,
    overridePrice: '',
    isActive: true
  });
  const [saving, setSaving] = useState(false);

  // Maintenance Modal
  const [maintenanceResource, setMaintenanceResource] = useState(null);
  const [maintenanceStart, setMaintenanceStart] = useState('');
  const [maintenanceEnd, setMaintenanceEnd] = useState('');
  const [maintenanceReason, setMaintenanceReason] = useState('Cloth re-felting & cushion leveling');
  const [savingMaintenance, setSavingMaintenance] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [resData, gamesData] = await Promise.all([
        getAdminResources(selectedGameFilter || undefined),
        getAdminGames()
      ]);

      if (resData.success) setResources(resData.data);
      if (gamesData.success) setGames(gamesData.data);
    } catch (err) {
      toast.error('Failed to load resources');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedGameFilter]);

  const openAddModal = () => {
    setEditingResource(null);
    setFormData({
      name: '',
      gameId: games[0]?._id || '',
      resourceCode: '',
      description: '',
      capacity: 4,
      overridePrice: '',
      isActive: true
    });
    setShowModal(true);
  };

  const openEditModal = (r) => {
    setEditingResource(r);
    setFormData({
      name: r.name,
      gameId: r.gameId?._id || r.gameId,
      resourceCode: r.resourceCode,
      description: r.description || '',
      capacity: r.capacity || 2,
      overridePrice: r.pricingOverride?.basePrice || '',
      isActive: r.isActive
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: formData.name.trim(),
        gameId: formData.gameId,
        resourceCode: formData.resourceCode.trim().toUpperCase(),
        description: formData.description.trim(),
        capacity: Number(formData.capacity),
        pricingOverride: {
          basePrice: formData.overridePrice ? Number(formData.overridePrice) : null,
          priceUnit: 'per_hour'
        },
        isActive: formData.isActive
      };

      if (editingResource) {
        await updateAdminResource(editingResource._id, payload);
        toast.success('Resource updated.');
      } else {
        await createAdminResource(payload);
        toast.success('New table or station added.');
      }

      setShowModal(false);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving resource.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r) => {
    const ok = await confirm({
      title: `Remove "${r.name}"?`,
      message: 'This table or station will be deleted or deactivated if historical bookings exist.',
      confirmLabel: 'Yes, Remove',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      const res = await deleteAdminResource(r._id);
      toast.success(res.message);
      fetchData();
    } catch (err) {
      toast.error('Failed to delete resource.');
    }
  };

  const handleAddMaintenance = async (e) => {
    e.preventDefault();
    setSavingMaintenance(true);
    try {
      await addMaintenanceBlock(maintenanceResource._id, {
        startAt: new Date(maintenanceStart).toISOString(),
        endAt: new Date(maintenanceEnd).toISOString(),
        reason: maintenanceReason.trim()
      });
      toast.success('Maintenance schedule added. Slot blocked.');
      setMaintenanceResource(null);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add maintenance schedule.');
    } finally {
      setSavingMaintenance(false);
    }
  };

  const handleRemoveMaintenance = async (resourceId, maintenanceId) => {
    try {
      await removeMaintenanceBlock(resourceId, maintenanceId);
      toast.success('Maintenance schedule removed.');
      fetchData();
    } catch (err) {
      toast.error('Failed to remove maintenance.');
    }
  };

  return (
    <div className="admin-resources-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Physical Assets</span>
          <h1 className="text-3xl font-serif">Tables & Stations Management</h1>
          <p className="text-secondary text-sm mt-0.5">
            Manage individual tables, slate conditions, active status, and scheduled maintenance blocks.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedGameFilter}
            onChange={(e) => setSelectedGameFilter(e.target.value)}
            className="form-select text-sm"
            style={{ width: 'auto' }}
          >
            <option value="">All Games</option>
            {games.map(g => (
              <option key={g._id} value={g._id}>{g.name}</option>
            ))}
          </select>
          <button onClick={openAddModal} className="btn btn-gold btn-sm flex items-center gap-2">
            <PlusCircle size={16} />
            <span>Add Table / Unit</span>
          </button>
        </div>
      </div>

      {/* Resources Table */}
      <div className="card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Resource Name</th>
                <th>Code</th>
                <th>Assigned Game</th>
                <th>Capacity</th>
                <th>Maintenance Blocks</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-muted">Loading tables...</td>
                </tr>
              ) : resources.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-secondary">No tables found.</td>
                </tr>
              ) : (
                resources.map((r) => {
                  const hasActiveMaintenance = (r.maintenancePeriods || []).length > 0;
                  return (
                    <tr key={r._id}>
                      <td>
                        <p className="font-bold text-main">{r.name}</p>
                        <p className="text-xs text-muted">{r.description || 'Standard Unit'}</p>
                      </td>
                      <td>
                        <span className="font-mono text-xs font-bold text-gold px-2 py-0.5 bg-secondary rounded border border-color">
                          {r.resourceCode}
                        </span>
                      </td>
                      <td>
                        <span className="text-sm font-bold text-main">
                          {r.gameId?.name || 'Unassigned'}
                        </span>
                      </td>
                      <td>
                        <span className="text-xs text-secondary">{r.capacity} Players</span>
                      </td>
                      <td>
                        {hasActiveMaintenance ? (
                          <div className="flex flex-col gap-1">
                            {r.maintenancePeriods.map((m) => (
                              <div key={m._id} className="text-xs bg-secondary p-1.5 rounded border border-warning flex items-center justify-between gap-2">
                                <span className="text-warning">
                                  {new Date(m.startAt).toLocaleDateString()} {new Date(m.startAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <button
                                  onClick={() => handleRemoveMaintenance(r._id, m._id)}
                                  className="text-danger hover:underline text-xs"
                                  title="Remove block"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-muted">None Scheduled</span>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${r.isActive ? 'badge-success' : 'badge-danger'}`}>
                          {r.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              setMaintenanceResource(r);
                              const now = new Date();
                              const later = new Date(now.getTime() + 4 * 60 * 60 * 1000);
                              setMaintenanceStart(now.toISOString().slice(0, 16));
                              setMaintenanceEnd(later.toISOString().slice(0, 16));
                            }}
                            className="btn btn-outline btn-sm p-1.5 text-warning"
                            title="Schedule maintenance block"
                          >
                            <Wrench size={14} />
                          </button>
                          <button
                            onClick={() => openEditModal(r)}
                            className="btn btn-outline btn-sm p-1.5"
                            title="Edit resource"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(r)}
                            className="btn btn-danger btn-sm p-1.5"
                            title="Delete or deactivate"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Resource Modal (Portaled) */}
      {showModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold truncate">
                  {editingResource ? `Edit Table: ${editingResource.name}` : 'Add Table / Station'}
                </h3>
                <button onClick={() => setShowModal(false)} className="btn btn-outline btn-sm flex-shrink-0">
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="modal-booking-form">
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Table or Station Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Snooker Table 4 (Silver Cup Pro)"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="form-control"
                  />
                </div>

                <div className="grid grid-cols-1 md-grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Assigned Game *</label>
                    <select
                      required
                      value={formData.gameId}
                      onChange={(e) => setFormData({ ...formData, gameId: e.target.value })}
                      className="form-select"
                    >
                      <option value="">Select Game</option>
                      {games.map(g => (
                        <option key={g._id} value={g._id}>{g.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Resource Code *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. SNK-04"
                      value={formData.resourceCode}
                      onChange={(e) => setFormData({ ...formData, resourceCode: e.target.value })}
                      className="form-control font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md-grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Player Capacity</label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={formData.capacity}
                      onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                      className="form-control"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Override Hourly Price (Optional)</label>
                    <input
                      type="number"
                      placeholder="Leave empty to use game base rate"
                      value={formData.overridePrice}
                      onChange={(e) => setFormData({ ...formData, overridePrice: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Description / Equipment Details</label>
                  <input
                    type="text"
                    placeholder="e.g. Strachan 6811 cloth, overhead tournament LEDs"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="form-control"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-sm mt-3">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  />
                  <span>Active & Ready for Reservations</span>
                </label>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn btn-outline btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-gold btn-sm"
                >
                  {saving ? 'Saving...' : editingResource ? 'Update Table' : 'Add Table'}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}

      {/* Maintenance Scheduler Modal (Portaled) */}
      {maintenanceResource &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setMaintenanceResource(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-warning flex items-center gap-2 truncate">
                  <Wrench size={20} className="flex-shrink-0" />
                  <span className="truncate">Schedule Table Maintenance: {maintenanceResource.name}</span>
                </h3>
                <button onClick={() => setMaintenanceResource(null)} className="btn btn-outline btn-sm flex-shrink-0">
                  ✕
                </button>
              </div>

              <form onSubmit={handleAddMaintenance} className="modal-booking-form">
              <div className="modal-body">
                <p className="text-xs text-secondary mb-4">
                  During this maintenance window, our availability engine will automatically block this table from online customer reservations.
                </p>

                <div className="grid grid-cols-1 md-grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Start Date & Time</label>
                    <input
                      type="datetime-local"
                      required
                      value={maintenanceStart}
                      onChange={(e) => setMaintenanceStart(e.target.value)}
                      className="form-control text-sm"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">End Date & Time</label>
                    <input
                      type="datetime-local"
                      required
                      value={maintenanceEnd}
                      onChange={(e) => setMaintenanceEnd(e.target.value)}
                      className="form-control text-sm"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Maintenance Purpose / Reason</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Strachan 6811 cloth replacement & iron"
                    value={maintenanceReason}
                    onChange={(e) => setMaintenanceReason(e.target.value)}
                    className="form-control"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => setMaintenanceResource(null)}
                  className="btn btn-outline btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMaintenance}
                  className="btn btn-gold btn-sm"
                >
                  {savingMaintenance ? 'Scheduling...' : 'Lock Slot for Maintenance'}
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

export default AdminResources;


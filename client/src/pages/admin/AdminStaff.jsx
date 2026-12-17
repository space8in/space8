import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useConfirm } from '../../context/ConfirmContext';
import {
  getStaffPermissionsCatalog,
  getStaffAccounts,
  createStaffAccount,
  updateStaffAccount,
  deleteStaffAccount
} from '../../services/adminService';
import {
  Users,
  PlusCircle,
  ShieldCheck,
  ShieldAlert,
  Edit2,
  Trash2,
  Power,
  CheckSquare,
  Square,
  Mail,
  Phone,
  Lock
} from 'lucide-react';
import toast from 'react-hot-toast';

const AdminStaff = () => {
  const [staffList, setStaffList] = useState([]);
  const [permissionsCatalog, setPermissionsCatalog] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [saving, setSaving] = useState(false);
  const { confirm } = useConfirm();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    staffPosition: 'Desk Staff',
    password: '',
    permissions: ['bookings', 'calendar']
  });

  const loadStaffData = async () => {
    setLoading(true);
    try {
      const [staffRes, permRes] = await Promise.all([
        getStaffAccounts(),
        getStaffPermissionsCatalog()
      ]);
      if (staffRes.success) setStaffList(staffRes.data || []);
      if (permRes.success) setPermissionsCatalog(permRes.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load staff management data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaffData();
  }, []);

  const openCreateModal = () => {
    setEditingStaff(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      staffPosition: 'Lounge Staff',
      password: '',
      permissions: ['dashboard', 'bookings', 'calendar']
    });
    setShowModal(true);
  };

  const openEditModal = (staff) => {
    setEditingStaff(staff);
    setFormData({
      name: staff.name || '',
      email: staff.email || '',
      phone: staff.phone || '',
      staffPosition: staff.staffPosition || 'Lounge Staff',
      password: '',
      permissions: Array.isArray(staff.permissions) ? [...staff.permissions] : []
    });
    setShowModal(true);
  };

  const togglePermission = (key) => {
    setFormData((prev) => {
      const exists = prev.permissions.includes(key);
      return {
        ...prev,
        permissions: exists
          ? prev.permissions.filter((p) => p !== key)
          : [...prev.permissions, key]
      };
    });
  };

  const handleSelectAll = () => {
    setFormData((prev) => ({
      ...prev,
      permissions: permissionsCatalog.map((p) => p.key)
    }));
  };

  const handleClearAll = () => {
    setFormData((prev) => ({
      ...prev,
      permissions: []
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.permissions.length === 0) {
      toast.error('Please select at least one permission module for this staff member.');
      return;
    }

    setSaving(true);
    try {
      if (editingStaff) {
        const payload = {
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          staffPosition: formData.staffPosition.trim(),
          permissions: formData.permissions
        };
        if (formData.password.trim()) {
          if (formData.password.length < 6) {
            toast.error('New password must be at least 6 characters.');
            setSaving(false);
            return;
          }
          payload.password = formData.password;
        }
        const res = await updateStaffAccount(editingStaff._id, payload);
        if (res.success) {
          toast.success('Staff permissions and details updated!');
          setShowModal(false);
          loadStaffData();
        }
      } else {
        if (!formData.password || formData.password.length < 6) {
          toast.error('Password must be at least 6 characters long.');
          setSaving(false);
          return;
        }
        const res = await createStaffAccount({
          name: formData.name.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          staffPosition: formData.staffPosition.trim(),
          password: formData.password,
          permissions: formData.permissions
        });
        if (res.success) {
          toast.success('Staff account created! They can now sign in via Staff Login.');
          setShowModal(false);
          loadStaffData();
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save staff account.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (staff) => {
    try {
      const res = await updateStaffAccount(staff._id, { isActive: !staff.isActive });
      if (res.success) {
        toast.success(`Staff account ${res.data.isActive ? 'activated' : 'deactivated'}.`);
        loadStaffData();
      }
    } catch (err) {
      toast.error('Failed to update staff status.');
    }
  };

  const handleDelete = async (staff) => {
    const ok = await confirm({
      title: 'Remove Staff Account?',
      message: `Permanently remove staff account for ${staff.name} (${staff.email})? They will lose access immediately.`,
      confirmLabel: 'Remove Staff',
      variant: 'danger'
    });
    if (!ok) {
      return;
    }
    try {
      const res = await deleteStaffAccount(staff._id);
      if (res.success) {
        toast.success('Staff account removed.');
        loadStaffData();
      }
    } catch (err) {
      toast.error('Failed to delete staff account.');
    }
  };

  const getPermLabel = (key) => {
    const found = permissionsCatalog.find((p) => p.key === key);
    return found ? found.label : key;
  };

  return (
    <div className="admin-staff-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Access Control & Team</span>
          <h1 className="text-3xl font-serif">Staff Accounts & Permissions</h1>
          <p className="text-secondary text-sm mt-0.5">
            Create staff accounts, assign specific operational modules, and manage staff login access.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="btn btn-gold btn-sm flex items-center gap-1.5 font-bold"
        >
          <PlusCircle size={16} />
          <span>Create Staff Account</span>
        </button>
      </div>

      {/* Security Policy Notice */}
      <div
        className="card p-4 mb-6 border-gold bg-secondary flex items-start gap-3"
      >
        <ShieldAlert size={20} className="text-gold flex-shrink-0 mt-0.5" />
        <div className="text-xs text-secondary leading-relaxed">
          <strong className="text-gold block mb-0.5">Financial & Payment Isolation Enforced</strong>
          Staff accounts log in through the unified <strong className="text-main">Sign In</strong> window and can only view the operational sections you explicitly check.
          Dashboard payment totals, revenue charts, Rates &amp; Pricing, Lounge Payment Settings, and Staff Management are permanently hidden from all staff members.
        </div>
      </div>

      {/* Staff Directory */}
      {loading ? (
        <div className="text-center py-20 text-muted">Loading staff directory...</div>
      ) : staffList.length === 0 ? (
        <div className="card p-12 text-center">
          <Users size={42} className="text-gold mx-auto mb-3 opacity-60" />
          <h3 className="font-serif text-xl mb-2">No Staff Accounts Created Yet</h3>
          <p className="text-secondary text-sm max-w-md mx-auto mb-6">
            Add front-desk receptionists, floor managers, or game supervisors and choose the exact pages they are permitted to manage.
          </p>
          <button onClick={openCreateModal} className="btn btn-gold btn-sm">
            Create First Staff Account
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md-grid-cols-2 gap-6">
          {staffList.map((staff) => (
            <div key={staff._id} className="card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3 mb-3 pb-3 border-b border-color">
                  <div className="flex items-center gap-3">
                    <div className="user-avatar" style={{ width: '42px', height: '42px', fontSize: '1.1rem' }}>
                      {staff.name?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-serif font-bold text-lg text-main">{staff.name}</h3>
                        <span className={`badge ${staff.isActive ? 'badge-success' : 'badge-danger'} text-xs`}>
                          {staff.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <p className="text-xs text-gold font-semibold">
                        {staff.staffPosition || 'Lounge Staff'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 text-xs text-secondary mb-4">
                  <div className="flex items-center gap-2">
                    <Mail size={13} className="text-gold" />
                    <span>{staff.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone size={13} className="text-gold" />
                    <span>{staff.phone}</span>
                  </div>
                </div>

                <div className="mb-4">
                  <p className="text-xs text-muted uppercase font-bold tracking-wider mb-2">
                    Granted Access Modules ({staff.permissions?.length || 0})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {staff.permissions && staff.permissions.length > 0 ? (
                      staff.permissions.map((perm) => (
                        <span key={perm} className="badge badge-burgundy" style={{ fontSize: '0.7rem' }}>
                          {getPermLabel(perm)}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-danger">No permissions assigned</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-color gap-2 flex-wrap">
                <button
                  onClick={() => openEditModal(staff)}
                  className="btn btn-outline btn-sm flex items-center gap-1.5"
                >
                  <Edit2 size={14} />
                  <span>Edit Access</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleActive(staff)}
                    className={`btn btn-outline btn-sm flex items-center gap-1 ${
                      staff.isActive ? 'text-warning' : 'text-success'
                    }`}
                    title={staff.isActive ? 'Deactivate Staff' : 'Activate Staff'}
                  >
                    <Power size={14} />
                    <span>{staff.isActive ? 'Disable' : 'Enable'}</span>
                  </button>
                  <button
                    onClick={() => handleDelete(staff)}
                    className="btn btn-outline btn-sm text-danger"
                    title="Delete Staff Account"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Staff Modal (Portaled) */}
      {showModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div
              className="modal-content"
              style={{ maxWidth: 'min(680px, calc(100vw - 1.5rem))' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold flex items-center gap-2 truncate">
                  <ShieldCheck size={20} className="flex-shrink-0" />
                  <span className="truncate">{editingStaff ? `Edit Staff: ${editingStaff.name}` : 'Create New Staff Account'}</span>
                </h3>
                <button onClick={() => setShowModal(false)} className="btn btn-outline btn-sm flex-shrink-0">
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="modal-booking-form">
                <div className="modal-body">
                <div className="grid grid-cols-1 md-grid-cols-2 gap-3 mb-3">
                  <div className="form-group mb-0">
                    <label className="form-label">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Roshan Ali"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="form-control"
                    />
                  </div>
                  <div className="form-group mb-0">
                    <label className="form-label">Position / Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Desk Manager, Floor Host"
                      value={formData.staffPosition}
                      onChange={(e) => setFormData({ ...formData, staffPosition: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md-grid-cols-2 gap-3 mb-3">
                  <div className="form-group mb-0">
                    <label className="form-label">Staff Email *</label>
                    <input
                      type="email"
                      required
                      disabled={Boolean(editingStaff)}
                      placeholder="staff@space8.in"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="form-control"
                    />
                  </div>
                  <div className="form-group mb-0">
                    <label className="form-label">Phone Number *</label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98765 43210"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="form-group mb-4">
                  <label className="form-label flex items-center gap-1.5">
                    <Lock size={14} className="text-gold" />
                    <span>
                      {editingStaff
                        ? 'Reset Password (leave blank to keep existing)'
                        : 'Staff Login Password * (min 6 chars)'}
                    </span>
                  </label>
                  <input
                    type="password"
                    required={!editingStaff}
                    placeholder={editingStaff ? 'Leave blank to keep current password' : 'Set login password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="form-control"
                  />
                </div>

                {/* Permission Selector */}
                <div className="pt-3 border-t border-color">
                  <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                    <div>
                      <h4 className="font-bold text-sm text-gold">Choose What This Staff Can Access</h4>
                      <p className="text-xs text-muted">
                        Payment analytics, revenue, and pricing rates remain blocked automatically.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSelectAll}
                        className="btn btn-outline btn-xs text-xs"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAll}
                        className="btn btn-outline btn-xs text-xs"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md-grid-cols-2 gap-2.5">
                    {permissionsCatalog.map((perm) => {
                      const checked = formData.permissions.includes(perm.key);
                      return (
                        <button
                          key={perm.key}
                          type="button"
                          onClick={() => togglePermission(perm.key)}
                          className={`p-3 rounded-lg border text-left transition-all flex items-start gap-2.5 ${
                            checked
                              ? 'bg-primary-burgundy/40 border-gold'
                              : 'bg-secondary border-color hover:border-gold/50'
                          }`}
                        >
                          {checked ? (
                            <CheckSquare size={18} className="text-gold flex-shrink-0 mt-0.5" />
                          ) : (
                            <Square size={18} className="text-muted flex-shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-bold text-xs text-main">{perm.label}</div>
                            <div className="text-xs text-muted mt-0.5 leading-snug">
                              {perm.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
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
                  className="btn btn-gold btn-sm font-bold"
                >
                  {saving
                    ? 'Saving...'
                    : editingStaff
                    ? 'Save Staff Permissions'
                    : 'Create Staff Account'}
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

export default AdminStaff;

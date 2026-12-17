import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useConfirm } from '../../context/ConfirmContext';
import {
  getAdminOffers,
  createAdminOffer,
  updateAdminOffer,
  deleteAdminOffer,
  getAdminGames
} from '../../services/adminService';
import { Tag, PlusCircle, Trash2, Edit2, CheckCircle2, XCircle, Copy } from 'lucide-react';
import toast from 'react-hot-toast';

const AdminOffers = () => {
  const [offers, setOffers] = useState([]);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);
  const [formData, setFormData] = useState({
    code: '',
    title: '',
    description: '',
    discountType: 'percentage',
    discountValue: 20,
    maxDiscount: 100,
    minimumBookingAmount: 150,
    startAt: new Date().toISOString().split('T')[0],
    endAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    usageLimit: 500,
    isActive: true
  });
  const [saving, setSaving] = useState(false);
  const { confirm } = useConfirm();

  const fetchOffers = async () => {
    setLoading(true);
    try {
      const [offersRes, gamesRes] = await Promise.all([getAdminOffers(), getAdminGames()]);
      if (offersRes.success) setOffers(offersRes.data || []);
      if (gamesRes.success) setGames(gamesRes.data || []);
    } catch (err) {
      toast.error('Failed to load offers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOffers();
  }, []);

  const openAddModal = () => {
    setEditingOffer(null);
    setFormData({
      code: '',
      title: '',
      description: '',
      discountType: 'percentage',
      discountValue: 20,
      maxDiscount: 100,
      minimumBookingAmount: 150,
      startAt: new Date().toISOString().split('T')[0],
      endAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      usageLimit: 500,
      isActive: true
    });
    setShowModal(true);
  };

  const openEditModal = (offer) => {
    setEditingOffer(offer);
    setFormData({
      code: offer.code,
      title: offer.title,
      description: offer.description || '',
      discountType: offer.discountType,
      discountValue: offer.discountValue,
      maxDiscount: offer.maxDiscount || '',
      minimumBookingAmount: offer.minimumBookingAmount || 0,
      startAt: new Date(offer.startAt).toISOString().split('T')[0],
      endAt: new Date(offer.endAt).toISOString().split('T')[0],
      usageLimit: offer.usageLimit || 500,
      isActive: offer.isActive
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        code: formData.code.trim().toUpperCase(),
        title: formData.title.trim(),
        description: formData.description.trim(),
        discountType: formData.discountType,
        discountValue: Number(formData.discountValue),
        maxDiscount: formData.maxDiscount ? Number(formData.maxDiscount) : null,
        minimumBookingAmount: Number(formData.minimumBookingAmount),
        startAt: new Date(`${formData.startAt}T00:00:00`).toISOString(),
        endAt: new Date(`${formData.endAt}T23:59:59.999`).toISOString(),
        usageLimit: Number(formData.usageLimit),
        isActive: formData.isActive
      };

      if (editingOffer) {
        await updateAdminOffer(editingOffer._id, payload);
        toast.success('Offer updated.');
      } else {
        await createAdminOffer(payload);
        toast.success('Coupon code generated.');
      }

      setShowModal(false);
      fetchOffers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving offer.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (offer) => {
    try {
      await updateAdminOffer(offer._id, { isActive: !offer.isActive });
      toast.success(`Coupon ${offer.code} ${!offer.isActive ? 'activated' : 'paused'}.`);
      fetchOffers();
    } catch {
      toast.error('Failed to toggle coupon status.');
    }
  };

  const handleCopyCode = (code) => {
    navigator.clipboard?.writeText(code);
    toast.success(`Copied ${code}`);
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Delete Promo Code?',
      message: 'Customers will no longer be able to redeem this coupon once deleted.',
      confirmLabel: 'Delete Coupon',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await deleteAdminOffer(id);
      toast.success('Offer deleted.');
      fetchOffers();
    } catch (err) {
      toast.error('Failed to delete offer.');
    }
  };

  return (
    <div className="admin-offers-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Marketing & Privileges</span>
          <h1 className="text-3xl font-serif">Offers & Promo Codes</h1>
          <p className="text-secondary text-sm mt-0.5">
            Create coupon codes, set discount caps, track redemptions, and schedule validity.
          </p>
        </div>
        <button onClick={openAddModal} className="btn btn-gold btn-sm flex items-center gap-2">
          <PlusCircle size={16} />
          <span>Create Promo Code</span>
        </button>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden mb-6">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Code & Title</th>
                <th>Discount</th>
                <th>Min Spend</th>
                <th>Redemptions</th>
                <th>Validity</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-muted">Loading coupon codes...</td>
                </tr>
              ) : offers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-secondary">No offers created yet.</td>
                </tr>
              ) : (
                offers.map((offer) => (
                  <tr key={offer._id}>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-sm font-bold text-gold px-2 py-0.5 bg-secondary rounded border border-color">
                          {offer.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(offer.code)}
                          className="btn btn-outline btn-xs p-1"
                          title="Copy coupon code"
                        >
                          <Copy size={12} />
                        </button>
                      </div>
                      <p className="font-bold text-main mt-1 text-sm">{offer.title}</p>
                    </td>
                    <td>
                      <span className="font-bold text-main">
                        {offer.discountType === 'percentage' ? `${offer.discountValue}%` : `₹${offer.discountValue}`}
                      </span>
                      {offer.maxDiscount && (
                        <span className="text-xs text-muted block">Max: ₹{offer.maxDiscount}</span>
                      )}
                    </td>
                    <td>
                      <span className="text-xs text-secondary">
                        {offer.minimumBookingAmount ? `₹${offer.minimumBookingAmount}` : 'No Min'}
                      </span>
                    </td>
                    <td>
                      <span className="text-xs font-bold text-main">
                        {offer.usageCount || 0} / {offer.usageLimit || '∞'}
                      </span>
                    </td>
                    <td>
                      <span className="text-xs text-muted block">
                        Until {new Date(offer.endAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(offer)}
                        className={`badge cursor-pointer ${offer.isActive ? 'badge-success' : 'badge-danger'}`}
                        title="Click to toggle status"
                      >
                        {offer.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditModal(offer)}
                          className="btn btn-outline btn-sm p-1.5"
                          title="Edit offer"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(offer._id)}
                          className="btn btn-danger btn-sm p-1.5"
                          title="Delete offer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal (Portaled) */}
      {showModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold truncate">
                  {editingOffer ? `Edit Coupon: ${editingOffer.code}` : 'Create New Coupon'}
                </h3>
                <button onClick={() => setShowModal(false)} className="btn btn-outline btn-sm flex-shrink-0">✕</button>
              </div>

              <form onSubmit={handleSubmit} className="modal-booking-form">
                <div className="modal-body">
                  <div className="grid grid-cols-1 sm-grid-cols-2 gap-3 mb-3">
                  <div className="form-group mb-0">
                    <label className="form-label">Coupon Code *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. VIP25"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      className="form-control font-mono uppercase"
                    />
                  </div>
                  <div className="form-group mb-0">
                    <label className="form-label">Offer Title *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 25% VIP Lounge Credit"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm-grid-cols-3 gap-3 mb-3">
                  <div className="form-group mb-0">
                    <label className="form-label">Discount Type</label>
                    <select
                      value={formData.discountType}
                      onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                      className="form-select text-sm"
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (₹)</option>
                    </select>
                  </div>
                  <div className="form-group mb-0">
                    <label className="form-label">Value *</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={formData.discountValue}
                      onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                      className="form-control"
                    />
                  </div>
                  <div className="form-group mb-0">
                    <label className="form-label">Max Cap (₹)</label>
                    <input
                      type="number"
                      placeholder="Optional"
                      value={formData.maxDiscount}
                      onChange={(e) => setFormData({ ...formData, maxDiscount: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm-grid-cols-2 gap-3 mb-3">
                  <div className="form-group mb-0">
                    <label className="form-label">Min Spend (₹)</label>
                    <input
                      type="number"
                      value={formData.minimumBookingAmount}
                      onChange={(e) => setFormData({ ...formData, minimumBookingAmount: e.target.value })}
                      className="form-control"
                    />
                  </div>
                  <div className="form-group mb-0">
                    <label className="form-label">Usage Limit</label>
                    <input
                      type="number"
                      value={formData.usageLimit}
                      onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm-grid-cols-2 gap-3 mb-3">
                  <div className="form-group mb-0">
                    <label className="form-label">Start Date</label>
                    <input
                      type="date"
                      required
                      value={formData.startAt}
                      onChange={(e) => setFormData({ ...formData, startAt: e.target.value })}
                      className="form-control text-sm"
                    />
                  </div>
                  <div className="form-group mb-0">
                    <label className="form-label">Expiry Date</label>
                    <input
                      type="date"
                      required
                      value={formData.endAt}
                      onChange={(e) => setFormData({ ...formData, endAt: e.target.value })}
                      className="form-control text-sm"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Description</label>
                  <input
                    type="text"
                    placeholder="Short summary for customer view"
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
                  <span>Active & Redeemable</span>
                </label>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-outline btn-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-gold btn-sm">
                  {saving ? 'Saving...' : editingOffer ? 'Update Coupon' : 'Create Coupon'}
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

export default AdminOffers;


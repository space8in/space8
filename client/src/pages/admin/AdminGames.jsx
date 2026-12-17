import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useConfirm } from '../../context/ConfirmContext';
import {
  getAdminGames,
  createAdminGame,
  updateAdminGame,
  deleteAdminGame,
  toggleAdminGameStatus
} from '../../services/adminService';
import { useSettings } from '../../context/SettingsContext';
import {
  PlusCircle,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Star,
  ExternalLink,
  Layers,
  Clock,
  DollarSign
} from 'lucide-react';
import toast from 'react-hot-toast';
import { invalidateGamesCache } from '../../services/gameService';

const AdminGames = () => {
  const { currencySymbol } = useSettings();
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modal State for Add / Edit
  const [showModal, setShowModal] = useState(false);
  const [editingGame, setEditingGame] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    category: 'Snooker & Pool',
    shortDescription: '',
    description: '',
    coverImage: '',
    basePrice: 150,
    priceUnit: 'per_hour',
    peakPrice: '',
    weekendMultiplier: 1.0,
    allowedDurations: '30, 60, 90, 120',
    minimumDuration: 30,
    maximumDuration: 240,
    bookingIncrement: 30,
    isFeatured: false,
    onlineBookingEnabled: true,
    initialResourceCount: 2,
    rules: ''
  });
  const [saving, setSaving] = useState(false);
  const { confirm } = useConfirm();

  const fetchGames = async () => {
    setLoading(true);
    try {
      const res = await getAdminGames();
      if (res.success) {
        setGames(res.data);
      }
    } catch (err) {
      toast.error('Failed to load games list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGames();
  }, []);

  const openAddModal = () => {
    setEditingGame(null);
    setFormData({
      name: '',
      slug: '',
      category: 'Snooker & Pool',
      shortDescription: '',
      description: '',
      coverImage: '/images/games/8-ball-pool.jpg',
      basePrice: 150,
      priceUnit: 'per_hour',
      peakPrice: '',
      weekendMultiplier: 1.0,
      extra15MinPrice: '',
      extra30MinPrice: '',
      allowedDurations: '30, 60, 90, 120',
      minimumDuration: 30,
      maximumDuration: 240,
      bookingIncrement: 30,
      isFeatured: false,
      onlineBookingEnabled: true,
      initialResourceCount: 2,
      rules: 'Follow standard cue sports etiquette.\nNo drinks on table rails.'
    });
    setShowModal(true);
  };

  const openEditModal = (game) => {
    setEditingGame(game);
    setFormData({
      name: game.name,
      slug: game.slug,
      category: game.category,
      shortDescription: game.shortDescription,
      description: game.description,
      coverImage: game.coverImage,
      basePrice: game.pricingConfiguration?.basePrice || 100,
      priceUnit: game.pricingConfiguration?.priceUnit || 'per_hour',
      peakPrice: game.pricingConfiguration?.peakPrice || '',
      weekendMultiplier: game.pricingConfiguration?.weekendMultiplier || 1.0,
      extra15MinPrice: game.pricingConfiguration?.extra15MinPrice ?? '',
      extra30MinPrice: game.pricingConfiguration?.extra30MinPrice ?? '',
      allowedDurations: game.allowedDurations?.join(', ') || '60, 90, 120',
      minimumDuration: game.minimumDuration || 60,
      maximumDuration: game.maximumDuration || 240,
      bookingIncrement: game.bookingIncrement || 30,
      isFeatured: game.isFeatured,
      onlineBookingEnabled: game.onlineBookingEnabled,
      initialResourceCount: 0,
      rules: game.bookingRules?.join('\n') || ''
    });
    setShowModal(true);
  };

  const handleToggleStatus = async (gameId) => {
    try {
      const res = await toggleAdminGameStatus(gameId);
      if (res.success) {
        toast.success(res.message);
        invalidateGamesCache();
        fetchGames();
      }
    } catch (err) {
      toast.error('Failed to update game status.');
    }
  };

  const handleDelete = async (game) => {
    const confirmDelete = await confirm({
      title: `Remove "${game.name}"?`,
      message:
        'Are you sure you want to delete or archive this game? If bookings exist, it will be safely archived to protect records.',
      confirmLabel: 'Yes, Delete / Archive',
      variant: 'danger'
    });
    if (!confirmDelete) return;

    try {
      const res = await deleteAdminGame(game._id);
      if (res.success) {
        toast.success(res.message);
        invalidateGamesCache();
        fetchGames();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete game.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const durations = formData.allowedDurations
        .split(',')
        .map(s => parseInt(s.trim(), 10))
        .filter(n => !isNaN(n) && n > 0);

      const rulesList = formData.rules
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);

      const payload = {
        name: formData.name.trim(),
        slug: formData.slug.trim(),
        category: formData.category.trim(),
        shortDescription: formData.shortDescription.trim(),
        description: formData.description.trim(),
        coverImage: formData.coverImage.trim(),
        pricingConfiguration: {
          basePrice: Number(formData.basePrice),
          priceUnit: formData.priceUnit,
          peakPrice: formData.peakPrice ? Number(formData.peakPrice) : null,
          weekendMultiplier: Number(formData.weekendMultiplier),
          extra15MinPrice:
            formData.extra15MinPrice !== '' && formData.extra15MinPrice !== null
              ? Number(formData.extra15MinPrice)
              : null,
          extra30MinPrice:
            formData.extra30MinPrice !== '' && formData.extra30MinPrice !== null
              ? Number(formData.extra30MinPrice)
              : null
        },
        allowedDurations: durations.length ? durations : [60, 90, 120],
        minimumDuration: Number(formData.minimumDuration),
        maximumDuration: Number(formData.maximumDuration),
        bookingIncrement: Number(formData.bookingIncrement),
        isFeatured: formData.isFeatured,
        onlineBookingEnabled: formData.onlineBookingEnabled,
        bookingRules: rulesList,
        initialResourceCount: formData.initialResourceCount
      };

      if (editingGame) {
        await updateAdminGame(editingGame._id, payload);
        toast.success('Game updated successfully.');
      } else {
        await createAdminGame(payload);
        toast.success('New game created with tables.');
      }

      setShowModal(false);
      invalidateGamesCache();
      fetchGames();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving game specifications.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-games-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Catalog Management</span>
          <h1 className="text-3xl font-serif">Games & Activities</h1>
          <p className="text-secondary text-sm mt-0.5">
            Create, edit, price, and manage lounge games. Changes update public pages instantly.
          </p>
        </div>
        <button onClick={openAddModal} className="btn btn-gold btn-sm flex items-center gap-2">
          <PlusCircle size={18} />
          <span>Add New Game</span>
        </button>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Game & Category</th>
                <th>Base Price</th>
                <th>Durations</th>
                <th>Active Tables</th>
                <th>Featured</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-muted">Loading games catalogue...</td>
                </tr>
              ) : games.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-secondary">No games in database. Click "Add New Game" to create one.</td>
                </tr>
              ) : (
                games.map((game) => (
                  <tr key={game._id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <img
                          src={game.coverImage}
                          alt=""
                          className="w-12 h-12 rounded object-cover border border-color"
                        />
                        <div>
                          <p className="font-bold text-main">{game.name}</p>
                          <span className="badge badge-gold" style={{ fontSize: '0.65rem' }}>
                            {game.category}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="font-serif font-bold text-gold">
                        {currencySymbol}{game.pricingConfiguration?.basePrice}
                      </span>
                      <span className="text-xs text-muted">
                        /{game.pricingConfiguration?.priceUnit === 'per_30_min' ? '30m' : 'hr'}
                      </span>
                    </td>
                    <td>
                      <span className="text-xs text-secondary">
                        {game.allowedDurations?.map(d => `${d}m`).join(', ')}
                      </span>
                    </td>
                    <td>
                      <span className="text-sm font-bold text-main">
                        {game.activeResourceCount || 0} / {game.resourceCount || 0} Tables
                      </span>
                    </td>
                    <td>
                      {game.isFeatured ? (
                        <span className="badge badge-gold flex items-center gap-1 w-fit">
                          <Star size={12} /> Yes
                        </span>
                      ) : (
                        <span className="text-xs text-muted">No</span>
                      )}
                    </td>
                    <td>
                      <button
                        onClick={() => handleToggleStatus(game._id)}
                        className={`badge cursor-pointer ${game.isActive ? 'badge-success' : 'badge-danger'}`}
                      >
                        {game.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={`/games/${game.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline btn-sm p-1.5"
                          title="Preview public page"
                        >
                          <ExternalLink size={14} />
                        </a>
                        <button
                          onClick={() => openEditModal(game)}
                          className="btn btn-outline btn-sm p-1.5"
                          title="Edit game"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(game)}
                          className="btn btn-danger btn-sm p-1.5"
                          title="Archive or delete"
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

      {/* Add / Edit Game Modal (Portaled) */}
      {showModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div
              className="modal-content"
              style={{ maxWidth: 'min(750px, calc(100vw - 1.5rem))' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold truncate">
                  {editingGame ? `Edit Game: ${editingGame.name}` : 'Add New Game'}
                </h3>
                <button onClick={() => setShowModal(false)} className="btn btn-outline btn-sm flex-shrink-0">
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="modal-booking-form">
                <div className="modal-body">
                <div className="grid grid-cols-1 md-grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Game Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Russian Pyramid Billiards"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="form-control"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">URL Slug (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. russian-pyramid"
                      value={formData.slug}
                      onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>

                  <div className="form-group">
                    <label className="form-label">Category *</label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="form-select"
                    >
                      <option value="Snooker & Pool">Snooker & Pool</option>
                      <option value="Console Gaming">Console Gaming</option>
                      <option value="Board Games">Board Games</option>
                      <option value="Wellness & Relaxation">Wellness & Relaxation</option>
                      <option value="Arcade & Darts">Arcade & Darts</option>
                    </select>
                  </div>

                <div className="grid grid-cols-1 md-grid-cols-3 gap-4">
                  <div className="form-group">
                    <label className="form-label">Base Price (INR) *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={formData.basePrice}
                      onChange={(e) => setFormData({ ...formData, basePrice: e.target.value })}
                      className="form-control"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Pricing Unit</label>
                    <select
                      value={formData.priceUnit}
                      onChange={(e) => setFormData({ ...formData, priceUnit: e.target.value })}
                      className="form-select"
                    >
                      <option value="per_hour">Per Hour</option>
                      <option value="per_30_min">Per 30 Minutes</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Peak Price (Optional)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="e.g. 300"
                      value={formData.peakPrice}
                      onChange={(e) => setFormData({ ...formData, peakPrice: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md-grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Extra +15 Mins Rate (Optional)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="Auto from hourly rate if blank"
                      value={formData.extra15MinPrice}
                      onChange={(e) => setFormData({ ...formData, extra15MinPrice: e.target.value })}
                      className="form-control"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Extra +30 Mins Rate (Optional)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="Auto from hourly rate if blank"
                      value={formData.extra30MinPrice}
                      onChange={(e) => setFormData({ ...formData, extra30MinPrice: e.target.value })}
                      className="form-control"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md-grid-cols-3 gap-4">
                  <div className="form-group">
                    <label className="form-label">Allowed Durations (Mins)</label>
                    <input
                      type="text"
                      placeholder="30, 60, 90, 120"
                      value={formData.allowedDurations}
                      onChange={(e) => setFormData({ ...formData, allowedDurations: e.target.value })}
                      className="form-control"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Minimum Duration (Mins)</label>
                    <input
                      type="number"
                      min={15}
                      value={formData.minimumDuration}
                      onChange={(e) => setFormData({ ...formData, minimumDuration: e.target.value })}
                      className="form-control"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Slot Interval (Mins)</label>
                    <select
                      value={formData.bookingIncrement}
                      onChange={(e) => setFormData({ ...formData, bookingIncrement: e.target.value })}
                      className="form-select"
                    >
                      <option value={15}>15 Minutes</option>
                      <option value={30}>30 Minutes</option>
                      <option value={60}>60 Minutes</option>
                    </select>
                  </div>
                </div>

                {!editingGame && (
                  <div className="form-group p-3 bg-secondary rounded border border-color">
                    <label className="form-label font-bold text-gold">Create Initial Bookable Tables</label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={formData.initialResourceCount}
                      onChange={(e) => setFormData({ ...formData, initialResourceCount: e.target.value })}
                      className="form-control"
                    />
                    <span className="text-xs text-muted mt-1 block">
                      Number of tables or stations to automatically initialize for this game.
                    </span>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Short Description *</label>
                  <input
                    type="text"
                    required
                    maxLength={300}
                    placeholder="Brief highlights for cards..."
                    value={formData.shortDescription}
                    onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Full Game Description *</label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Comprehensive table specifications, cloth type, rules, etc."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="form-control"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Game Rules & Restrictions (One per line)</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Standard cue sports attire.\nNo drinks on table rails."
                    value={formData.rules}
                    onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
                    className="form-control"
                  />
                </div>

                <div className="flex items-center gap-6 mt-4">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={formData.isFeatured}
                      onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                    />
                    <span>Feature on Homepage</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={formData.onlineBookingEnabled}
                      onChange={(e) => setFormData({ ...formData, onlineBookingEnabled: e.target.checked })}
                    />
                    <span>Enable Online Table Booking</span>
                  </label>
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
                  className="btn btn-gold btn-sm"
                >
                  {saving ? 'Saving...' : editingGame ? 'Update Game' : 'Create Game'}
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

export default AdminGames;


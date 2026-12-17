import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useConfirm } from '../../context/ConfirmContext';
import {
  getGallery,
  createGalleryItem,
  updateGalleryItem,
  deleteGalleryItem
} from '../../services/adminService';
import { Image, PlusCircle, Trash2, Star, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import ImagePickerField from '../../components/common/ImagePickerField';

const AdminGallery = () => {
  const { confirm } = useConfirm();
  const [gallery, setGallery] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    imageUrl: '',
    category: 'Lounge Ambiance',
    caption: '',
    isFeatured: false
  });
  const [saving, setSaving] = useState(false);

  const fetchGalleryItems = async () => {
    setLoading(true);
    try {
      const res = await getGallery();
      if (res.success) {
        setGallery(res.data || []);
      }
    } catch (err) {
      toast.error('Failed to load gallery items.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGalleryItems();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createGalleryItem(formData);
      if (res.success) {
        toast.success('Image added to lounge gallery.');
        setShowModal(false);
        setFormData({
          title: '',
          imageUrl: '',
          category: 'Lounge Ambiance',
          caption: '',
          isFeatured: false
        });
        fetchGalleryItems();
      }
    } catch (err) {
      toast.error('Failed to add image.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirm({
      title: 'Remove Gallery Photo?',
      message: 'This photo will be removed from the Space8 gallery.',
      confirmLabel: 'Delete Photo',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await deleteGalleryItem(id);
      toast.success('Photo removed.');
      fetchGalleryItems();
    } catch (err) {
      toast.error('Failed to remove photo.');
    }
  };

  return (
    <div className="admin-gallery-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Visual Assets</span>
          <h1 className="text-3xl font-serif">Photo Gallery Management</h1>
          <p className="text-secondary text-sm mt-0.5">
            Showcase lounge ambiance, Strachan 6811 cloths, PS5 pod bays, and cafe drinks.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="btn btn-gold btn-sm flex items-center gap-2"
        >
          <PlusCircle size={16} />
          <span>Add Photo</span>
        </button>
      </div>

      {/* Grid of Gallery Photos */}
      {loading ? (
        <div className="text-center py-20 text-muted">Loading photo inventory...</div>
      ) : gallery.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-secondary">No images in the gallery yet. Click "Add Photo" to upload.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm-grid-cols-2 lg-grid-cols-3 gap-6">
          {gallery.map((item) => (
            <div key={item._id} className="card p-3 flex flex-col justify-between">
              <div>
                <div className="relative rounded-lg overflow-hidden mb-3" style={{ height: '200px' }}>
                  <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                  <div className="absolute top-2 left-2">
                    <span className="badge badge-gold text-xs">{item.category}</span>
                  </div>
                  {item.isFeatured && (
                    <div className="absolute top-2 right-2">
                      <span className="badge badge-burgundy text-xs flex items-center gap-1">
                        <Star size={10} fill="currentColor" /> Featured
                      </span>
                    </div>
                  )}
                </div>

                <h4 className="font-bold text-main text-base mb-1 truncate">{item.title}</h4>
                {item.caption && <p className="text-xs text-secondary mb-3">{item.caption}</p>}
              </div>

              <div className="flex items-center justify-end pt-3 border-t border-color">
                <button
                  onClick={() => handleDelete(item._id)}
                  className="btn btn-danger btn-sm p-1.5 flex items-center gap-1 text-xs"
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Modal (Portaled) */}
      {showModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3 className="font-serif font-bold text-lg text-gold truncate">Add Photo to Lounge Gallery</h3>
                <button onClick={() => setShowModal(false)} className="btn btn-outline btn-sm flex-shrink-0">✕</button>
              </div>

              <form onSubmit={handleSubmit} className="modal-booking-form">
                <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Image Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Table 1 Strachan Cloth Finish"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="form-control"
                  />
                </div>

                <ImagePickerField
                  label="Photo URL or Import from Device *"
                  required={true}
                  placeholder="https://images.unsplash.com/... or click Import"
                  value={formData.imageUrl}
                  onChange={(url) => setFormData({ ...formData, imageUrl: url })}
                />

                <div className="grid grid-cols-1 sm-grid-cols-2 gap-3 mb-3">
                  <div className="form-group mb-0">
                    <label className="form-label">Category</label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="form-select text-sm"
                    >
                      <option value="Lounge Ambiance">Lounge Ambiance</option>
                      <option value="Snooker & Pool">Snooker & Pool</option>
                      <option value="Gaming Station">Gaming Station</option>
                      <option value="Cafe & Bar">Cafe & Bar</option>
                      <option value="Events">Events</option>
                    </select>
                  </div>

                  <div className="form-group mb-0 flex items-center pt-6">
                    <label className="flex items-center gap-2 cursor-pointer text-sm">
                      <input
                        type="checkbox"
                        checked={formData.isFeatured}
                        onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                      />
                      <span>Feature on Homepage</span>
                    </label>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Caption / Description</label>
                  <input
                    type="text"
                    placeholder="Short description..."
                    value={formData.caption}
                    onChange={(e) => setFormData({ ...formData, caption: e.target.value })}
                    className="form-control"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" onClick={() => setShowModal(false)} className="btn btn-outline btn-sm">Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-gold btn-sm">
                  {saving ? 'Adding...' : 'Add Photo'}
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

export default AdminGallery;


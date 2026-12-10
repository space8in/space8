import React, { useState, useEffect } from 'react';
import { getSiteSettings, updateSiteSettings } from '../../services/adminService';
import { useSettings } from '../../context/SettingsContext';
import { FileText, Save, Sparkles, MapPin, Share2, HelpCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import ImagePickerField from '../../components/common/ImagePickerField';

const AdminContent = () => {
  const { refreshSettings } = useSettings();
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchContent = async () => {
      try {
        const res = await getSiteSettings();
        if (res.success) {
          setContent(res.data);
        }
      } catch (err) {
        toast.error('Failed to load website content.');
      } finally {
        setLoading(false);
      }
    };
    fetchContent();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateSiteSettings(content);
      if (res.success) {
        if (res.data) setContent(res.data);
        await refreshSettings();
        toast.success('Website content updated & live across the site!');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save website content.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-muted">Loading website content...</div>;
  }

  return (
    <div className="admin-content-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <span className="badge badge-gold mb-1">Content Management</span>
          <h1 className="text-3xl font-serif">Website Content & Branding</h1>
          <p className="text-secondary text-sm mt-0.5">
            Update marketing headlines, about story, contact details, and social channels without editing code.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave}>
        {/* General Branding */}
        <div className="card p-6 mb-6">
          <h3 className="font-serif font-bold text-lg mb-4 text-gold flex items-center gap-2">
            <Sparkles size={18} />
            <span>Lounge Identity & Hero Section</span>
          </h3>

          <div className="grid grid-cols-1 md-grid-cols-2 gap-4 mb-4">
            <div className="form-group">
              <label className="form-label">Lounge Display Name</label>
              <input
                type="text"
                value={content.loungeName || ''}
                onChange={(e) => setContent({ ...content, loungeName: e.target.value })}
                className="form-control"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Tagline / Motto</label>
              <input
                type="text"
                value={content.tagline || ''}
                onChange={(e) => setContent({ ...content, tagline: e.target.value })}
                className="form-control"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md-grid-cols-2 gap-4 mb-4">
            <div className="form-group">
              <label className="form-label">Hero Badge Text</label>
              <input
                type="text"
                value={content.heroContent?.badge || ''}
                onChange={(e) => setContent({
                  ...content,
                  heroContent: { ...content.heroContent, badge: e.target.value }
                })}
                className="form-control"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Hero Main Heading</label>
              <input
                type="text"
                value={content.heroContent?.heading || ''}
                onChange={(e) => setContent({
                  ...content,
                  heroContent: { ...content.heroContent, heading: e.target.value }
                })}
                className="form-control"
              />
            </div>
          </div>

          <div className="form-group mb-4">
            <label className="form-label">Hero Supporting Description</label>
            <textarea
              rows={2}
              value={content.heroContent?.subheading || ''}
              onChange={(e) => setContent({
                ...content,
                heroContent: { ...content.heroContent, subheading: e.target.value }
              })}
              className="form-control"
            />
          </div>

          <ImagePickerField
            label="Hero Background Image (URL or Import from Device)"
            placeholder="https://images.unsplash.com/... or click Import"
            value={content.heroContent?.bgImage || ''}
            onChange={(url) =>
              setContent({
                ...content,
                heroContent: { ...content.heroContent, bgImage: url }
              })
            }
          />
        </div>

        {/* Contact & Physical Location */}
        <div className="card p-6 mb-6">
          <h3 className="font-serif font-bold text-lg mb-4 text-gold flex items-center gap-2">
            <MapPin size={18} />
            <span>Contact & Physical Address</span>
          </h3>

          <div className="grid grid-cols-1 md-grid-cols-2 gap-4 mb-4">
            <div className="form-group">
              <label className="form-label">Concierge Phone Number</label>
              <input
                type="text"
                value={content.contactPhone || ''}
                onChange={(e) => setContent({ ...content, contactPhone: e.target.value })}
                className="form-control"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Official Inquiries Email</label>
              <input
                type="email"
                value={content.contactEmail || ''}
                onChange={(e) => setContent({ ...content, contactEmail: e.target.value })}
                className="form-control"
              />
            </div>
          </div>

          <div className="form-group mb-4">
            <label className="form-label">Lounge Physical Address</label>
            <input
              type="text"
              value={content.address || ''}
              onChange={(e) => setContent({ ...content, address: e.target.value })}
              className="form-control"
            />
          </div>

          <div className="grid grid-cols-1 md-grid-cols-3 gap-4 mb-4">
            <div className="form-group mb-0">
              <label className="form-label">City / Town</label>
              <input
                type="text"
                value={content.city || ''}
                onChange={(e) => setContent({ ...content, city: e.target.value })}
                className="form-control"
              />
            </div>
            <div className="form-group mb-0">
              <label className="form-label">State</label>
              <input
                type="text"
                value={content.state || ''}
                onChange={(e) => setContent({ ...content, state: e.target.value })}
                className="form-control"
              />
            </div>
            <div className="form-group mb-0">
              <label className="form-label">Postal / PIN Code</label>
              <input
                type="text"
                value={content.pincode || ''}
                onChange={(e) => setContent({ ...content, pincode: e.target.value })}
                className="form-control"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md-grid-cols-2 gap-4 mb-0">
            <div className="form-group mb-0">
              <label className="form-label">Google Maps Navigation Link (Directions URL)</label>
              <input
                type="text"
                value={content.mapUrl || ''}
                onChange={(e) => setContent({ ...content, mapUrl: e.target.value })}
                className="form-control"
              />
            </div>
            <div className="form-group mb-0">
              <label className="form-label">Google Maps Iframe Embed URL</label>
              <input
                type="text"
                value={content.mapEmbedUrl || ''}
                onChange={(e) => setContent({ ...content, mapEmbedUrl: e.target.value })}
                className="form-control"
              />
            </div>
          </div>
        </div>

        {/* Social Media Links */}
        <div className="card p-6 mb-6">
          <h3 className="font-serif font-bold text-lg mb-4 text-gold flex items-center gap-2">
            <Share2 size={18} />
            <span>Social Channels</span>
          </h3>

          <div className="grid grid-cols-1 md-grid-cols-3 gap-4">
            <div className="form-group mb-0">
              <label className="form-label">Instagram Link</label>
              <input
                type="text"
                value={content.socialLinks?.instagram || ''}
                onChange={(e) => setContent({
                  ...content,
                  socialLinks: { ...content.socialLinks, instagram: e.target.value }
                })}
                className="form-control"
              />
            </div>
            <div className="form-group mb-0">
              <label className="form-label">Facebook Link</label>
              <input
                type="text"
                value={content.socialLinks?.facebook || ''}
                onChange={(e) => setContent({
                  ...content,
                  socialLinks: { ...content.socialLinks, facebook: e.target.value }
                })}
                className="form-control"
              />
            </div>
            <div className="form-group mb-0">
              <label className="form-label">WhatsApp Contact Link</label>
              <input
                type="text"
                value={content.socialLinks?.whatsapp || ''}
                onChange={(e) => setContent({
                  ...content,
                  socialLinks: { ...content.socialLinks, whatsapp: e.target.value }
                })}
                className="form-control"
              />
            </div>
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex justify-end mb-8">
          <button
            type="submit"
            disabled={saving}
            className="btn btn-gold btn-lg flex items-center gap-2"
          >
            <Save size={18} />
            <span>{saving ? 'Publishing Changes...' : 'Publish Content Updates'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminContent;


import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { uploadAdminImage } from '../../services/adminService';
import { safeUrl } from '../../utils/sanitize';
import toast from 'react-hot-toast';

/**
 * Compress an image file client-side into a lightweight data URL as a fallback
 * if the backend upload route has not been restarted yet.
 */
const compressImageToDataUrl = (file, maxDimension = 1400, quality = 0.84) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outputType, quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

/**
 * Reusable image input supporting both pasting a URL and importing an image
 * directly from a computer or mobile phone (gallery / camera / files).
 */
const ImagePickerField = ({
  label = 'Image URL',
  value = '',
  onChange,
  required = false,
  placeholder = 'https://... or click Import'
}) => {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image must be 10 MB or smaller.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const res = await uploadAdminImage(file);
      if (res.success && res.data?.imageUrl) {
        onChange(res.data.imageUrl);
        toast.success('Image imported from device!');
        return;
      }
      throw new Error(res.message || 'Upload route unavailable');
    } catch (err) {
      // Fallback cleanly to optimized data URL when local server hasn't restarted with /api/uploads
      if (!err.response || err.response.status === 404) {
        try {
          const dataUrl = await compressImageToDataUrl(file);
          onChange(dataUrl);
          toast.success('Image imported from device!');
          return;
        } catch (fallbackErr) {
          toast.error(fallbackErr.message || 'Failed to import image.');
          return;
        }
      }
      toast.error(err.response?.data?.message || 'Failed to upload image.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div className="flex items-center gap-2 flex-wrap">
        <input
          type="text"
          required={required}
          placeholder={placeholder}
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          className="form-control flex-1"
          style={{ minWidth: '160px' }}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="btn btn-outline btn-sm flex items-center gap-1.5 flex-shrink-0"
          title="Import photo from computer or phone"
        >
          <Upload size={14} />
          <span>{uploading ? 'Importing...' : 'Import from System / Phone'}</span>
        </button>
      </div>

      {safeUrl(value) && (
        <div className="mt-2 relative inline-block rounded-lg overflow-hidden border border-color bg-secondary">
          <img
            src={safeUrl(value)}
            alt="Preview"
            style={{ maxHeight: '110px', maxWidth: '220px', objectFit: 'cover', display: 'block' }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <button
            type="button"
            onClick={() => onChange('')}
            className="btn btn-danger btn-xs"
            style={{
              position: 'absolute',
              top: '4px',
              right: '4px',
              padding: '2px 5px',
              minHeight: 'unset'
            }}
            title="Clear image"
          >
            <X size={12} />
          </button>
        </div>
      )}
    </div>
  );
};

export default ImagePickerField;

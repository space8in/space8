const SAFE_HTTP_RE = /^https?:\/\//i;
const SAFE_RELATIVE_RE = /^\/(?!\/)[a-zA-Z0-9\-_./?=&%]*$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Ensure external URLs, map embeds, and image sources use safe protocols only
 * (blocking javascript:, vbscript:, and data:text/html XSS vectors).
 */
export const safeUrl = (url, fallback = '') => {
  const trimmed = String(url || '').trim();
  if (!trimmed) return fallback;
  if (
    SAFE_HTTP_RE.test(trimmed) ||
    SAFE_RELATIVE_RE.test(trimmed) ||
    SAFE_DATA_IMAGE_RE.test(trimmed)
  ) {
    return trimmed;
  }
  return fallback;
};

/**
 * Strip angle brackets and inline script strings from plain form inputs
 */
export const sanitizeText = (value) =>
  String(value || '')
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/[<>]/g, '');

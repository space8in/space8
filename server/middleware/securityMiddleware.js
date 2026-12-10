/**
 * Defensive Input Sanitization, NoSQL Injection Prevention,
 * Prototype Pollution Blocking & Mass-Assignment Allowlisting
 */

const PROTO_POLLUTION_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const URL_FIELD_KEYS = new Set([
  'imageUrl',
  'coverImage',
  'galleryImages',
  'bgImage',
  'logo',
  'mapUrl',
  'mapEmbedUrl',
  'instagram',
  'facebook',
  'youtube',
  'primaryCtaLink',
  'secondaryCtaLink'
]);

const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_HTTP_RE = /^https?:\/\//i;
const SAFE_RELATIVE_RE = /^\/(?!\/)[a-zA-Z0-9\-_./?=&%]*$/;

/**
 * Validate URL strings to block javascript:, vbscript:, data:text/html, and protocol-relative XSS vectors
 */
const sanitizeUrlValue = (val) => {
  const trimmed = String(val || '').trim();
  if (!trimmed) return '';
  if (
    SAFE_HTTP_RE.test(trimmed) ||
    SAFE_RELATIVE_RE.test(trimmed) ||
    SAFE_DATA_IMAGE_RE.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
};

/**
 * Strip dangerous script/event-handler XSS payloads and control bytes from text inputs
 */
const sanitizeTextValue = (val) => {
  let clean = String(val)
    .replace(/\0/g, '')
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/on[a-z]+\s*=/gi, '')
    .replace(/[<>]/g, '');
  return clean;
};

/**
 * Recursively sanitize an object/array in-place to eliminate MongoDB $-operators,
 * dot-notation injection keys, prototype pollution keys, and XSS vectors.
 */
const sanitizeDeep = (node, keyName = '') => {
  if (node === null || node === undefined) return node;

  if (typeof node === 'string') {
    if (URL_FIELD_KEYS.has(keyName)) {
      return sanitizeUrlValue(node);
    }
    return sanitizeTextValue(node);
  }

  if (Array.isArray(node)) {
    return node.map((item) => sanitizeDeep(item, keyName));
  }

  if (typeof node === 'object') {
    const cleanObj = {};
    for (const [k, v] of Object.entries(node)) {
      if (PROTO_POLLUTION_KEYS.has(k)) continue;
      if (k.startsWith('$') || k.includes('.')) continue;
      cleanObj[k] = sanitizeDeep(v, k);
    }
    return cleanObj;
  }

  return node;
};

/**
 * Express middleware: sanitize req.body, req.query, and req.params
 */
const sanitizeRequestInputs = (req, res, next) => {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeDeep(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeDeep(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeDeep(req.params);
  }
  next();
};

/**
 * Pick only explicit allowlisted fields from an input object to prevent mass assignment
 */
const pickAllowed = (source, allowedFields) => {
  const result = {};
  if (!source || typeof source !== 'object') return result;
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(source, field) && source[field] !== undefined) {
      result[field] = source[field];
    }
  }
  return result;
};

module.exports = {
  sanitizeRequestInputs,
  sanitizeDeep,
  sanitizeTextValue,
  sanitizeUrlValue,
  pickAllowed
};

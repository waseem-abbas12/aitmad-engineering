/**
 * Aitmaad Engineering - Security middleware
 * Rate limiting + lightweight input sanitization (stored-XSS defense).
 */
import rateLimit from 'express-rate-limit';

/* ------------------------------------------------------------------ *
 * Rate limiters
 * ------------------------------------------------------------------ */

// Strict limiter for auth — slows down brute-force attempts.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,                  // 10 attempts / IP / window
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Please try again in 15 minutes.' }
});

// Public form limiter — stops inquiry/quote spam.
export const publicFormLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many submissions. Please try again shortly.' }
});

// General API limiter — catch-all against abuse.
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down.' }
});

/* ------------------------------------------------------------------ *
 * Input sanitization
 * Strips HTML tags/scripts from incoming string fields so content
 * stored in the CMS cannot inject markup when rendered later.
 * ------------------------------------------------------------------ */

const TAG_RE = /<\/?[a-z][^>]*>/gi;
const EVENT_RE = /on\w+\s*=/gi;

function cleanString(str) {
  if (typeof str !== 'string') return str;
  return str
    .replace(TAG_RE, '')          // remove any HTML tags
    .replace(EVENT_RE, '')        // remove inline event handlers
    .replace(/javascript:/gi, '') // remove javascript: URIs
    .trim();
}

function deepSanitize(value) {
  if (typeof value === 'string') return cleanString(value);
  if (Array.isArray(value)) return value.map(deepSanitize);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = deepSanitize(v);
    return out;
  }
  return value;
}

/**
 * Express middleware — sanitize req.body in place.
 * Applied globally; harmless for GET (empty body).
 */
export function sanitizeBody(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = deepSanitize(req.body);
  }
  next();
}

export { deepSanitize, cleanString };

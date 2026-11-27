import jwt from 'jsonwebtoken';

/**
 * JWT secret MUST come from the environment in production.
 * A local-dev fallback is used only when NODE_ENV !== 'production'
 * so the app still boots locally without extra setup.
 */
const DEV_FALLBACK_SECRET = 'aitmaad_local_dev_only_not_for_production';

export const JWT_SECRET = process.env.JWT_SECRET || DEV_FALLBACK_SECRET;

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
    // Fail loudly in production rather than shipping a known secret.
    throw new Error(
      '[SECURITY] JWT_SECRET environment variable is required in production. ' +
      'Set it in your hosting dashboard (e.g. Vercel → Settings → Environment Variables).'
    );
  }
  console.warn(
    '\n[SECURITY WARNING] JWT_SECRET not set — using an insecure local-dev fallback.\n' +
    'Set a strong JWT_SECRET env var before deploying.\n'
  );
}

export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ success: false, message: 'Invalid or expired session token' });
    }
    req.user = user;
    next();
  });
}

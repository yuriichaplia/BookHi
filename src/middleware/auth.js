import { setFlash } from '../utils/flash.js';
import { safeReturnTo } from '../utils/strings.js';

export function requireAuth(req, res, next) {
  if (req.isAuthenticated?.()) return next();
  const returnTo = safeReturnTo(req.originalUrl, '/dashboard');
  setFlash(req, 'info', 'Sign in to continue.');
  return res.redirect(`/login?returnTo=${encodeURIComponent(returnTo)}`);
}

export function requireGuest(req, res, next) {
  if (!req.isAuthenticated?.()) return next();
  return res.redirect('/dashboard');
}

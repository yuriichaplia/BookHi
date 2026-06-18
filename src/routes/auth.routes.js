import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import passport from 'passport';
import { env } from '../config/env.js';
import { requireGuest } from '../middleware/auth.js';
import { rotateCsrfToken } from '../middleware/csrf.js';
import { createLocalUser, findUserByEmail } from '../repositories/user.repository.js';
import { loginSchema, registerSchema } from '../schemas/auth.schema.js';
import { asyncHandler } from '../utils/async-handler.js';
import { setFlash } from '../utils/flash.js';
import { safeReturnTo } from '../utils/strings.js';
import { fieldErrors } from '../utils/validation.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: 'Too many sign-in attempts. Try again in a few minutes.',
});

function loginUser(req, user) {
  return new Promise((resolve, reject) => {
    req.login(user, (error) => (error ? reject(error) : resolve()));
  });
}

router.get('/login', requireGuest, (req, res) => {
  res.render('auth/login', {
    title: 'Sign in',
    values: { email: '', returnTo: safeReturnTo(req.query.returnTo, '/dashboard') },
    errors: {},
    layout: 'layouts/main',
  });
});

router.post(
  '/login',
  requireGuest,
  authLimiter,
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(422).render('auth/login', {
        title: 'Sign in',
        values: {
          email: req.body.email ?? '',
          returnTo: safeReturnTo(req.body.returnTo, '/dashboard'),
        },
        errors: fieldErrors(parsed.error),
        layout: 'layouts/main',
      });
    }

    const user = await findUserByEmail(parsed.data.email);
    const passwordMatches = user?.passwordHash
      ? await bcrypt.compare(parsed.data.password, user.passwordHash)
      : false;

    if (!user || !passwordMatches) {
      return res.status(401).render('auth/login', {
        title: 'Sign in',
        values: {
          email: parsed.data.email,
          returnTo: safeReturnTo(parsed.data.returnTo, '/dashboard'),
        },
        errors: { form: 'Email or password is incorrect.' },
        layout: 'layouts/main',
      });
    }

    await loginUser(req, user);
    rotateCsrfToken(req);
    setFlash(req, 'success', `Welcome back, ${user.displayName}.`);
    return res.redirect(safeReturnTo(parsed.data.returnTo, '/dashboard'));
  }),
);

router.get('/register', requireGuest, (_req, res) => {
  res.render('auth/register', {
    title: 'Create account',
    values: {},
    errors: {},
    layout: 'layouts/main',
  });
});

router.post(
  '/register',
  requireGuest,
  authLimiter,
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(422).render('auth/register', {
        title: 'Create account',
        values: req.body,
        errors: fieldErrors(parsed.error),
        layout: 'layouts/main',
      });
    }

    try {
      const passwordHash = await bcrypt.hash(parsed.data.password, 12);
      const user = await createLocalUser({
        email: parsed.data.email,
        username: parsed.data.username,
        displayName: parsed.data.displayName,
        passwordHash,
      });
      await loginUser(req, user);
      rotateCsrfToken(req);
      setFlash(req, 'success', 'Your reading journal is ready.');
      return res.redirect('/dashboard');
    } catch (error) {
      if (error.code === '23505') {
        const field = error.constraint?.includes('username') ? 'username' : 'email';
        return res.status(409).render('auth/register', {
          title: 'Create account',
          values: req.body,
          errors: { [field]: `That ${field} is already in use.` },
          layout: 'layouts/main',
        });
      }
      throw error;
    }
  }),
);

router.get('/auth/google', requireGuest, (req, res, next) => {
  if (!env.googleEnabled) {
    setFlash(req, 'info', 'Google sign-in is not configured for this environment yet.');
    return res.redirect('/login');
  }
  return passport.authenticate('google', { scope: ['profile', 'email'], state: true })(
    req,
    res,
    next,
  );
});

router.get(
  '/auth/google/callback',
  (req, res, next) => {
    if (!env.googleEnabled) return res.redirect('/login');
    return passport.authenticate('google', {
      failureRedirect: '/login',
      failureMessage: true,
    })(req, res, next);
  },
  (req, res) => {
    rotateCsrfToken(req);
    setFlash(req, 'success', `Welcome, ${req.user.displayName}.`);
    res.redirect('/dashboard');
  },
);

router.post('/logout', (req, res, next) => {
  req.logout((error) => {
    if (error) return next(error);
    req.session.destroy((sessionError) => {
      if (sessionError) return next(sessionError);
      res.clearCookie('bookhi.sid');
      return res.redirect('/');
    });
  });
});

export default router;

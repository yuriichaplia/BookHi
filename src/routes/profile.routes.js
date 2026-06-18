import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { updateUserProfile } from '../repositories/user.repository.js';
import { profileSchema } from '../schemas/profile.schema.js';
import { asyncHandler } from '../utils/async-handler.js';
import { setFlash } from '../utils/flash.js';
import { fieldErrors } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

router.get('/settings/profile', (req, res) => {
  res.render('profile/edit', {
    title: 'Profile settings',
    values: req.user,
    errors: {},
    layout: 'layouts/main',
  });
});

router.put(
  '/settings/profile',
  asyncHandler(async (req, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(422).render('profile/edit', {
        title: 'Profile settings',
        values: req.body,
        errors: fieldErrors(parsed.error),
        layout: 'layouts/main',
      });
    }

    try {
      const user = await updateUserProfile(req.user.id, parsed.data);
      req.user = user;
      setFlash(req, 'success', 'Profile settings saved.');
      return res.redirect('/settings/profile');
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).render('profile/edit', {
          title: 'Profile settings',
          values: req.body,
          errors: { username: 'That username is already in use.' },
          layout: 'layouts/main',
        });
      }
      throw error;
    }
  }),
);

export default router;

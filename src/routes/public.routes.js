import { Router } from 'express';
import { query } from '../db/index.js';
import { listBooks } from '../repositories/book.repository.js';
import { findPublicUserByUsername } from '../repositories/user.repository.js';
import { asyncHandler } from '../utils/async-handler.js';
import { getPagination } from '../utils/pagination.js';

const router = Router();

router.get('/', (_req, res) => {
  return res.render('public/landing', {
    title: 'A reading journal that stays yours',
    layout: 'layouts/main',
  });
});

router.get('/health', (_req, res) => res.json({ status: 'ok' }));

router.get(
  '/ready',
  asyncHandler(async (_req, res) => {
    await query('SELECT 1');
    res.json({ status: 'ready' });
  }),
);

router.get(
  '/u/:username',
  asyncHandler(async (req, res) => {
    const user = await findPublicUserByUsername(req.params.username);
    if (!user)
      return res
        .status(404)
        .render('errors/404', { title: 'Shelf not found', layout: 'layouts/main' });

    const pagination = getPagination(req.query.page, 12);
    const { books, meta } = await listBooks({
      userId: user.id,
      publicOnly: true,
      sort: 'updated',
      page: pagination.page,
      limit: pagination.limit,
      offset: pagination.offset,
    });

    return res.render('public/shelf', {
      title: `${user.displayName}'s shelf`,
      shelfOwner: user,
      books,
      meta,
      layout: 'layouts/main',
    });
  }),
);

export default router;

import bcrypt from 'bcryptjs';
import { pool } from '../src/db/index.js';
import { logger } from '../src/config/logger.js';

async function seed() {
  const email = 'demo@bookhi.app';
  const passwordHash = await bcrypt.hash('DemoPassword123!', 12);

  const insertedUser = await pool.query(
    `INSERT INTO users (email, username, display_name, password_hash, bio, is_public)
     VALUES ($1, $2, $3, $4, $5, true)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [
      email,
      'demo_reader',
      'Demo Reader',
      passwordHash,
      'A sample public reading journal for local development.',
    ],
  );

  let userId = insertedUser.rows[0]?.id;
  if (!userId) {
    const existingUser = await pool.query('SELECT id FROM users WHERE lower(email) = lower($1)', [
      email,
    ]);
    userId = existingUser.rows[0]?.id;
  }

  if (!userId) {
    throw new Error('Could not create or locate the demo user');
  }
  const existing = await pool.query('SELECT COUNT(*)::int AS count FROM books WHERE user_id = $1', [
    userId,
  ]);

  if (existing.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO books (
         user_id, title, author, notes, review, rating, status, is_favorite, is_public,
         cover_url, published_year, finished_at, tags
       ) VALUES
       ($1, 'The Left Hand of Darkness', 'Ursula K. Le Guin', 'Identity, loyalty, and the limits of perspective.', 'Quietly ambitious and deeply humane.', 5, 'finished', true, true, 'https://covers.openlibrary.org/b/isbn/9780441478125-L.jpg', 1969, CURRENT_DATE - 20, ARRAY['science-fiction', 'classic']),
       ($1, 'Piranesi', 'Susanna Clarke', 'Track the relationship between the House and memory.', NULL, NULL, 'reading', false, true, 'https://covers.openlibrary.org/b/isbn/9781635575637-L.jpg', 2020, NULL, ARRAY['fantasy', 'mystery']),
       ($1, 'Convenience Store Woman', 'Sayaka Murata', 'A concise study of conformity and chosen identity.', 'Sharp, funny, and uncomfortable in exactly the right way.', 4.5, 'finished', true, true, 'https://covers.openlibrary.org/b/isbn/9780802128256-L.jpg', 2016, CURRENT_DATE - 50, ARRAY['japanese-literature', 'contemporary'])`,
      [userId],
    );
  }

  logger.info({ email, password: 'DemoPassword123!' }, 'Demo data ready');
  await pool.end();
}

seed().catch((error) => {
  logger.error({ err: error }, 'Seed failed');
  process.exit(1);
});

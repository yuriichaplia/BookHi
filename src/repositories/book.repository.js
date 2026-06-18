import { query } from '../db/index.js';
import { buildPageMeta } from '../utils/pagination.js';

const bookColumns = `
  id,
  user_id AS "userId",
  title,
  author,
  subtitle,
  description,
  notes,
  review,
  rating,
  status,
  is_favorite AS "isFavorite",
  is_public AS "isPublic",
  cover_url AS "coverUrl",
  open_library_key AS "openLibraryKey",
  isbn,
  published_year AS "publishedYear",
  started_at AS "startedAt",
  finished_at AS "finishedAt",
  tags,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

function buildFilters({ userId, search, status, favorite, tag, publicOnly = false }) {
  const clauses = ['user_id = $1'];
  const params = [userId];

  if (publicOnly) clauses.push('is_public = true');

  if (search) {
    params.push(`%${search}%`);
    clauses.push(
      `(title ILIKE $${params.length} OR author ILIKE $${params.length} OR notes ILIKE $${params.length})`,
    );
  }

  if (status && status !== 'all') {
    params.push(status);
    clauses.push(`status = $${params.length}`);
  }

  if (favorite === true || favorite === 'true') {
    clauses.push('is_favorite = true');
  }

  if (tag) {
    params.push(tag.toLowerCase());
    clauses.push(`$${params.length} = ANY(tags)`);
  }

  return { where: clauses.join(' AND '), params };
}

const sortStatements = {
  newest: 'created_at DESC',
  updated: 'updated_at DESC',
  title: 'title ASC',
  author: 'author ASC',
  rating: 'rating DESC NULLS LAST, updated_at DESC',
};

export async function listBooks({
  userId,
  search,
  status,
  favorite,
  tag,
  sort = 'updated',
  page,
  limit,
  offset,
  publicOnly = false,
}) {
  const { where, params } = buildFilters({ userId, search, status, favorite, tag, publicOnly });
  const sortSql = sortStatements[sort] ?? sortStatements.updated;

  const countResult = await query(
    `SELECT COUNT(*)::int AS total FROM books WHERE ${where}`,
    params,
  );
  const total = countResult.rows[0].total;

  const dataParams = [...params, limit, offset];
  const result = await query(
    `SELECT ${bookColumns}
     FROM books
     WHERE ${where}
     ORDER BY ${sortSql}
     LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
    dataParams,
  );

  return {
    books: result.rows,
    meta: buildPageMeta(total, page, limit),
  };
}

export async function listRecentBooks(userId, limit = 5) {
  const result = await query(
    `SELECT ${bookColumns}
     FROM books
     WHERE user_id = $1
     ORDER BY updated_at DESC
     LIMIT $2`,
    [userId, limit],
  );
  return result.rows;
}

export async function findBookByIdForUser(id, userId) {
  const result = await query(`SELECT ${bookColumns} FROM books WHERE id = $1 AND user_id = $2`, [
    id,
    userId,
  ]);
  return result.rows[0] ?? null;
}

export async function createBook(userId, book) {
  const result = await query(
    `INSERT INTO books (
       user_id, title, author, subtitle, description, notes, review, rating, status,
       is_favorite, is_public, cover_url, open_library_key, isbn, published_year,
       started_at, finished_at, tags
     )
     VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8, $9,
       $10, $11, $12, $13, $14, $15, $16, $17, $18
     )
     RETURNING ${bookColumns}`,
    [
      userId,
      book.title,
      book.author,
      book.subtitle || null,
      book.description || null,
      book.notes || null,
      book.review || null,
      book.rating,
      book.status,
      book.isFavorite,
      book.isPublic,
      book.coverUrl || null,
      book.openLibraryKey || null,
      book.isbn || null,
      book.publishedYear,
      book.startedAt,
      book.finishedAt,
      book.tags,
    ],
  );
  return result.rows[0];
}

export async function updateBook(id, userId, book) {
  const result = await query(
    `UPDATE books
     SET title = $1,
         author = $2,
         subtitle = $3,
         description = $4,
         notes = $5,
         review = $6,
         rating = $7,
         status = $8,
         is_favorite = $9,
         is_public = $10,
         cover_url = $11,
         open_library_key = $12,
         isbn = $13,
         published_year = $14,
         started_at = $15,
         finished_at = $16,
         tags = $17,
         updated_at = now()
     WHERE id = $18 AND user_id = $19
     RETURNING ${bookColumns}`,
    [
      book.title,
      book.author,
      book.subtitle || null,
      book.description || null,
      book.notes || null,
      book.review || null,
      book.rating,
      book.status,
      book.isFavorite,
      book.isPublic,
      book.coverUrl || null,
      book.openLibraryKey || null,
      book.isbn || null,
      book.publishedYear,
      book.startedAt,
      book.finishedAt,
      book.tags,
      id,
      userId,
    ],
  );
  return result.rows[0] ?? null;
}

export async function deleteBook(id, userId) {
  const result = await query('DELETE FROM books WHERE id = $1 AND user_id = $2 RETURNING id', [
    id,
    userId,
  ]);
  return result.rowCount > 0;
}

export async function getDashboardStats(userId) {
  const result = await query(
    `SELECT
       COUNT(*)::int AS total,
       COUNT(*) FILTER (WHERE status = 'finished')::int AS finished,
       COUNT(*) FILTER (WHERE status = 'reading')::int AS reading,
       COUNT(*) FILTER (WHERE status = 'want_to_read')::int AS "wantToRead",
       COUNT(*) FILTER (WHERE is_favorite = true)::int AS favorites,
       AVG(rating)::numeric AS "averageRating"
     FROM books
     WHERE user_id = $1`,
    [userId],
  );
  const stats = result.rows[0];
  stats.averageRating =
    stats.averageRating === null ? null : Math.round(Number(stats.averageRating) * 10) / 10;
  return stats;
}

export async function getStatusBreakdown(userId) {
  const result = await query(
    `SELECT status, COUNT(*)::int AS count
     FROM books
     WHERE user_id = $1
     GROUP BY status
     ORDER BY count DESC`,
    [userId],
  );
  return result.rows;
}

export async function getAllTags(userId) {
  const result = await query('SELECT tags FROM books WHERE user_id = $1', [userId]);
  return [...new Set(result.rows.flatMap((row) => row.tags ?? []))].sort((a, b) =>
    a.localeCompare(b),
  );
}

import { query } from '../db/index.js';
import { slugifyUsername } from '../utils/strings.js';

const userColumns = `
  id,
  email,
  username,
  display_name AS "displayName",
  password_hash AS "passwordHash",
  google_id AS "googleId",
  avatar_url AS "avatarUrl",
  bio,
  is_public AS "isPublic",
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

export async function findUserById(id) {
  const result = await query(`SELECT ${userColumns} FROM users WHERE id = $1`, [id]);
  return result.rows[0] ?? null;
}

export async function findUserByEmail(email) {
  const result = await query(`SELECT ${userColumns} FROM users WHERE lower(email) = lower($1)`, [
    email,
  ]);
  return result.rows[0] ?? null;
}

export async function findUserByGoogleId(googleId) {
  const result = await query(`SELECT ${userColumns} FROM users WHERE google_id = $1`, [googleId]);
  return result.rows[0] ?? null;
}

export async function findPublicUserByUsername(username) {
  const result = await query(
    `SELECT ${userColumns} FROM users WHERE lower(username) = lower($1) AND is_public = true`,
    [username],
  );
  return result.rows[0] ?? null;
}

async function usernameExists(username) {
  const result = await query('SELECT 1 FROM users WHERE lower(username) = lower($1)', [username]);
  return result.rowCount > 0;
}

export async function createAvailableUsername(preferredValue) {
  const base = slugifyUsername(preferredValue) || 'reader';
  let candidate = base;
  let suffix = 1;

  while (await usernameExists(candidate)) {
    suffix += 1;
    candidate = `${base.slice(0, Math.max(1, 24 - String(suffix).length - 1))}_${suffix}`;
  }

  return candidate;
}

export async function createLocalUser({ email, username, displayName, passwordHash }) {
  const result = await query(
    `INSERT INTO users (email, username, display_name, password_hash)
     VALUES (lower($1), lower($2), $3, $4)
     RETURNING ${userColumns}`,
    [email, username, displayName, passwordHash],
  );
  return result.rows[0];
}

export async function findOrCreateGoogleUser({ googleId, email, displayName, avatarUrl }) {
  const byGoogleId = await findUserByGoogleId(googleId);
  if (byGoogleId) return byGoogleId;

  const byEmail = await findUserByEmail(email);
  if (byEmail) {
    const result = await query(
      `UPDATE users
       SET google_id = $1,
           avatar_url = COALESCE(avatar_url, $2),
           updated_at = now()
       WHERE id = $3
       RETURNING ${userColumns}`,
      [googleId, avatarUrl, byEmail.id],
    );
    return result.rows[0];
  }

  const username = await createAvailableUsername(email.split('@')[0] || displayName);
  const result = await query(
    `INSERT INTO users (email, username, display_name, google_id, avatar_url)
     VALUES (lower($1), $2, $3, $4, $5)
     RETURNING ${userColumns}`,
    [email, username, displayName, googleId, avatarUrl],
  );
  return result.rows[0];
}

export async function updateUserProfile(userId, { username, displayName, bio, isPublic }) {
  const result = await query(
    `UPDATE users
     SET username = lower($1),
         display_name = $2,
         bio = $3,
         is_public = $4,
         updated_at = now()
     WHERE id = $5
     RETURNING ${userColumns}`,
    [username, displayName, bio || null, isPublic, userId],
  );
  return result.rows[0];
}

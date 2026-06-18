CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  username text NOT NULL,
  display_name text NOT NULL,
  password_hash text,
  google_id text,
  avatar_url text,
  bio text,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_auth_method_check CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL),
  CONSTRAINT users_username_format_check CHECK (username ~ '^[a-z0-9_]{3,24}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_unique ON users (google_id) WHERE google_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title text NOT NULL,
  author text NOT NULL,
  subtitle text,
  description text,
  notes text,
  review text,
  rating numeric(2,1),
  status text NOT NULL DEFAULT 'want_to_read',
  is_favorite boolean NOT NULL DEFAULT false,
  is_public boolean NOT NULL DEFAULT false,
  cover_url text,
  open_library_key text,
  isbn text,
  published_year integer,
  started_at date,
  finished_at date,
  tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT books_rating_check CHECK (rating IS NULL OR (rating >= 0.5 AND rating <= 5.0)),
  CONSTRAINT books_status_check CHECK (status IN ('want_to_read', 'reading', 'finished', 'paused', 'abandoned')),
  CONSTRAINT books_dates_check CHECK (finished_at IS NULL OR started_at IS NULL OR finished_at >= started_at),
  CONSTRAINT books_published_year_check CHECK (published_year IS NULL OR published_year BETWEEN 1000 AND 9999)
);

CREATE INDEX IF NOT EXISTS books_user_updated_idx ON books (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS books_user_status_idx ON books (user_id, status);
CREATE INDEX IF NOT EXISTS books_user_favorite_idx ON books (user_id, is_favorite) WHERE is_favorite = true;
CREATE INDEX IF NOT EXISTS books_tags_idx ON books USING gin (tags);

CREATE TABLE IF NOT EXISTS user_sessions (
  sid varchar NOT NULL PRIMARY KEY,
  sess json NOT NULL,
  expire timestamp(6) NOT NULL
);

CREATE INDEX IF NOT EXISTS user_sessions_expire_idx ON user_sessions (expire);

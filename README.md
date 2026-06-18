# BookHi

> **Version 2.4.0:** Public assets are cache-versioned and dynamic pages use no-store headers, preventing old CSS or JavaScript from being combined with a newly deployed homepage.
> A full-stack personal reading journal built with Node.js, Express, EJS, PostgreSQL, and Google OAuth.

BookHi lets each account maintain a private library of reading notes, reviews, ratings, dates, tags, and reading status. The public home page is separate from account data and never renders a signed-in user's books. Readers can discover titles through Open Library and optionally publish a curated public shelf without exposing private entries.

## Why this project is portfolio-ready

This is not a shared CRUD demo. It includes account-owned data, two authentication methods, production sessions, security controls, external API integration, responsive server-rendered UI, migrations, tests, Docker, CI, and an explicit public/private content model.

### Main features

- Email/password registration and login
- Sign in with Google through OAuth 2.0 / OpenID Connect
- Safe linking of a Google identity to an existing account with the same email
- Private library isolation between users
- Open Library book discovery, metadata import, and same-origin cover delivery
- Full create, read, update, and delete workflow for journal entries
- Reading statuses, half-star ratings, dates, favorites, tags, notes, and reviews
- Dashboard statistics and recent reading activity
- Search, filtering, sorting, and pagination
- Optional public reader profile
- Per-book visibility controls
- PostgreSQL-backed sessions in production
- CSRF protection on state-changing requests
- Password hashing with bcrypt
- Rate limiting, Helmet security headers, and parameterized SQL
- Database migrations and repeatable demo seed data
- Docker Compose local environment
- Integration and validation tests
- GitHub Actions quality checks
- Original neutral product interface with responsive library, detail, dashboard, and authentication layouts

## Technology

- **Runtime:** Node.js 22+
- **Server:** Express 5
- **Views:** EJS with custom responsive CSS
- **Database:** PostgreSQL
- **Authentication:** Passport, Google OAuth 2.0, bcrypt
- **Sessions:** express-session and connect-pg-simple
- **Validation:** Zod
- **External data:** Open Library Search API and locally proxied Covers API
- **Security:** Helmet, CSRF tokens, rate limiting, secure cookies
- **Logging:** Pino
- **Testing:** Node test runner, Supertest, pg-mem
- **Infrastructure:** Docker, Docker Compose, GitHub Actions

## Architecture

```text
Browser
  │
  ├── EJS forms and server-rendered pages
  │
Express application
  │
  ├── security, sessions, Passport, CSRF, request logging
  ├── route controllers
  ├── Zod validation
  ├── repository layer
  │     └── parameterized PostgreSQL queries
  ├── Open Library search and cached cover proxy
  │
PostgreSQL
  ├── users
  ├── books
  └── user_sessions
```

### Data ownership

Every private query includes the authenticated user's ID. A book cannot be viewed, changed, or deleted by another account even when its UUID is known.

Public profiles require two independent choices:

1. The account must enable its public shelf.
2. Each visible book must be marked as a public entry.

This prevents an accidental profile setting from publishing an entire private library.

## Local setup with Docker

### Requirements

- Docker with Docker Compose
- Optional Google OAuth credentials

### Start the application

```bash
cp .env.example .env
# Add Google credentials to .env when needed.
docker compose up --build
```

Open `http://localhost:3000`.

Docker creates PostgreSQL, applies migrations, inserts demo data, and starts the web application.

### Demo account

```text
Email: demo@bookhi.app
Password: DemoPassword123!
```

The demo credentials are intended only for local development.

## Local setup without Docker

1. Create a PostgreSQL database named `bookhi`.
2. Copy and edit the environment file.
3. Install packages and initialize the database.

```bash
cp .env.example .env
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

## Configure Google sign-in

1. Create a project in Google Cloud Console.
2. Configure the OAuth consent screen.
3. Create an OAuth client with application type **Web application**.
4. For local development, add:

```text
Authorized JavaScript origin:
http://localhost:3000

Authorized redirect URI:
http://localhost:3000/auth/google/callback
```

5. Add the credentials to `.env`:

```bash
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
```

6. Restart the application.

For production, replace `http://localhost:3000` with the exact HTTPS value used by `APP_URL`. Google requires the configured redirect URI to match exactly.

Official references:

- https://developers.google.com/identity/openid-connect/openid-connect
- https://developers.google.com/identity/protocols/oauth2/web-server

When Google credentials are absent, the application still works with email/password authentication and hides the Google button.

## Environment variables

| Variable                | Required | Description                                    |
| ----------------------- | -------- | ---------------------------------------------- |
| `NODE_ENV`              | No       | `development`, `test`, or `production`         |
| `PORT`                  | No       | HTTP port; defaults to `3000`                  |
| `APP_URL`               | Yes      | Public base URL used by Google OAuth callbacks |
| `DATABASE_URL`          | Yes      | PostgreSQL connection string                   |
| `DATABASE_SSL`          | No       | Enable SSL for a managed production database   |
| `SESSION_SECRET`        | Yes      | Random value of at least 32 characters         |
| `SESSION_COOKIE_SECURE` | No       | Require HTTPS for the session cookie           |
| `GOOGLE_CLIENT_ID`      | No       | Google web OAuth client ID                     |
| `GOOGLE_CLIENT_SECRET`  | No       | Google web OAuth client secret                 |
| `LOG_LEVEL`             | No       | Pino log level                                 |
| `TRUST_PROXY`           | No       | Set to `true` behind a trusted reverse proxy   |

Generate a strong session secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Useful commands

```bash
npm run dev           # Start with Node watch mode
npm start             # Start in normal mode
npm run db:migrate    # Apply pending SQL migrations
npm run db:seed       # Add the local demo account and sample books
npm test              # Run all tests
npm run test:coverage # Run tests with coverage
npm run lint          # Run ESLint
npm run format        # Check formatting
npm run check         # Lint and test
```

## Tests

The test suite verifies:

- Registration and authenticated sessions
- Isolation between two users' private libraries
- Book creation through the real route and repository layers
- Opt-in profile publishing
- Public-book visibility
- CSRF rejection
- Book form normalization
- Reading-date validation
- Strong registration validation
- Safe pagination and redirect handling
- Open Library cover URL normalization and proxy validation

Integration tests use an in-memory PostgreSQL-compatible database, while production uses PostgreSQL itself.

## Main routes

| Method         | Route                                 | Purpose                                |
| -------------- | ------------------------------------- | -------------------------------------- |
| GET            | `/`                                   | Marketing landing page                 |
| GET/POST       | `/register`                           | Local account registration             |
| GET/POST       | `/login`                              | Local sign in                          |
| GET            | `/auth/google`                        | Start Google OAuth                     |
| GET            | `/auth/google/callback`               | Complete Google OAuth                  |
| POST           | `/logout`                             | End the session                        |
| GET            | `/dashboard`                          | Reading overview and statistics        |
| GET            | `/books`                              | Searchable private library             |
| GET            | `/books/search`                       | Open Library discovery                 |
| GET/POST       | `/books/new`, `/books`                | Add a journal entry                    |
| GET/PUT/DELETE | `/books/:id`                          | View, update, or remove an owned entry |
| GET/PUT        | `/settings/profile`                   | Public profile and account settings    |
| GET            | `/u/:username`                        | Optional public shelf                  |
| GET            | `/media/covers/:key/:value/:size.jpg` | Cached same-origin cover image         |
| GET            | `/health`                             | Process health check                   |
| GET            | `/ready`                              | Database readiness check               |

## Repository structure

```text
src/
  config/          environment, logger, Passport
  db/              PostgreSQL pool
  middleware/      auth, CSRF, errors, view locals
  repositories/    user and book SQL
  routes/          page controllers
  schemas/         Zod form validation
  services/        Open Library search and cover delivery
  utils/           pagination, flash, strings, helpers
views/              EJS layouts, pages, and partials
public/             responsive editorial CSS, JavaScript, and favicon
migrations/         versioned PostgreSQL schema
scripts/            migration and seed runners
tests/              integration and validation tests
.github/workflows/   continuous integration
```

## Deployment checklist

- Use a managed PostgreSQL database.
- Set `NODE_ENV=production`.
- Use an HTTPS `APP_URL`.
- Generate a new `SESSION_SECRET`.
- Set `TRUST_PROXY=true` only when the deployment platform uses a trusted proxy.
- Add the production Google callback URI in Google Cloud Console.
- Run `npm run db:migrate` before starting the new release.
- Do not run demo seed data in production.
- Configure health checks against `/health` and readiness checks against `/ready`.

A typical release command is:

```bash
npm run db:migrate && npm start
```

## Portfolio case study

A concise explanation of the problem, product decisions, engineering choices, CV bullets, and interview talking points is available in [`docs/PORTFOLIO.md`](docs/PORTFOLIO.md).

## License

MIT

### Database SSL and secure cookies

For local development and Docker Compose, keep:

```env
DATABASE_SSL=false
SESSION_COOKIE_SECURE=false
```

For an HTTPS production deployment, set `SESSION_COOKIE_SECURE=true`. Set `DATABASE_SSL=true` only when your managed PostgreSQL provider requires SSL.

## Diagnose Open Library search

BookHi classifies Open Library failures instead of reporting every exception as an outage. It retries transient network, timeout, rate-limit, and 5xx failures once; rejected 4xx requests and malformed responses are not retried. Final failures are written to the structured application log with an error code, upstream status, attempt count, and request duration context.

Test the integration from the same Node.js environment as the application:

```bash
npm run diagnose:open-library -- "The Hobbit"
```

When using Docker:

```bash
docker compose run --rm app npm run diagnose:open-library -- "The Hobbit"
```

Useful error codes include `OPEN_LIBRARY_TIMEOUT`, `OPEN_LIBRARY_NETWORK`, `OPEN_LIBRARY_RATE_LIMITED`, `OPEN_LIBRARY_UPSTREAM`, `OPEN_LIBRARY_REQUEST_REJECTED`, and `OPEN_LIBRARY_BAD_RESPONSE`.

The Axios request runs on the Node.js server, so browser CORS and CSP rules do not block the Open Library search call. When the diagnostic command reports a network failure, investigate the container's DNS, TLS certificates, proxy configuration, or outbound internet access rather than browser CORS.

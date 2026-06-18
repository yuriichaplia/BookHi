# BookHi portfolio case study

## One-line description

BookHi is a secure full-stack reading journal that combines private account-owned notes with Open Library discovery and an opt-in public bookshelf.

## Problem

Simple book trackers usually behave like lists. They record that a book was read but do not preserve the reader's thinking. Social reading platforms also encourage publishing by default, which is not appropriate for personal notes.

BookHi was designed around three questions:

1. How can a reader capture useful thoughts without turning the experience into data entry?
2. How can external metadata save time without replacing the reader's own perspective?
3. How can sharing remain explicit and safe?

## Product decisions

- **Private by default:** every journal belongs to one authenticated user.
- **Two-stage publishing:** both the profile and the individual book must be public.
- **External metadata, internal notes:** Open Library supplies book facts; BookHi stores the reader's personal interpretation.
- **Server-rendered interface:** EJS keeps the application fast and accessible without requiring a separate SPA and API.
- **Optional OAuth:** Google sign-in improves onboarding while local accounts keep development and self-hosting straightforward.

## Engineering decisions worth explaining

### Account isolation

All private book queries are constrained by both book ID and user ID. Authorization is therefore enforced in the database query rather than only in the UI.

### Google account linking

The OAuth callback first searches by Google ID. When no match exists, it searches by normalized email and attaches the Google identity to that account. This avoids creating two accounts for one person who registered locally first.

### Session storage

Production sessions live in PostgreSQL rather than process memory. Sessions survive server restarts and work across multiple application instances.

### CSRF protection

Every state-changing form includes a session-bound random token. Requests with missing or incorrect tokens are rejected before reaching route business logic.

### Public/private model

A public profile alone is not enough to expose a book. The entry must also be public. This defense-in-depth product rule protects old private notes when a user enables sharing later.

### Open Library boundary

The external API is isolated in a service module with a timeout and a small normalized response shape. A temporary Open Library failure does not prevent manual book creation.

## CV entry

**BookHi — Full-stack Reading Journal**  
_Node.js, Express, PostgreSQL, EJS, Google OAuth, Docker_

- Built a responsive multi-user reading journal with email/password and Google authentication, private per-user libraries, dashboard analytics, and opt-in public profiles.
- Integrated Open Library search and cover data, then implemented searchable CRUD workflows for notes, reviews, ratings, tags, dates, favorites, and reading status.
- Added PostgreSQL-backed sessions, Zod validation, CSRF protection, rate limiting, migrations, Docker Compose, structured logging, CI, and integration tests verifying data isolation between accounts.

## Interview demonstration

A good five-minute walkthrough:

1. Register or sign in with Google.
2. Search Open Library and import a book.
3. Add a rating, status, tags, and reading notes.
4. Show dashboard statistics and library filters.
5. Enable the public profile while leaving one book private.
6. Open the public shelf in a private browser window.
7. Explain why the private book cannot appear.
8. Show the integration test that creates two users and proves library isolation.

## Questions to be ready for

- Why use server-side sessions rather than JWTs?
- How does the app prevent one user from editing another user's book?
- Why is Google login not treated as proof based only on a client-supplied user ID?
- What happens when Open Library is unavailable?
- Why are CSRF tokens needed for cookie-based authentication?
- How would you add email verification or password reset?
- How would you deploy multiple application instances?
- What would you change for hundreds of thousands of books?
- How would you add full-text PostgreSQL search?

## Strong next enhancements

These are optional follow-up issues rather than requirements for the first portfolio release:

- Email verification and password reset
- Reading goals and yearly statistics
- PostgreSQL full-text search
- Image proxying or uploaded custom covers
- Export to JSON or CSV
- Account deletion and data download
- Accessibility audit with automated checks
- End-to-end browser tests in CI

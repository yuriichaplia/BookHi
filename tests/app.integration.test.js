import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DataType, newDb } from 'pg-mem';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.APP_URL = 'http://localhost:3000';
process.env.DATABASE_URL = 'postgres://test:test@localhost:5432/bookhi_test';
process.env.SESSION_SECRET = 'test-session-secret-that-is-longer-than-32-characters';
process.env.LOG_LEVEL = 'silent';

const memory = newDb({ autoCreateForeignKeyIndices: true });
memory.registerExtension('pgcrypto', (schema) => {
  schema.registerFunction({
    name: 'gen_random_uuid',
    returns: DataType.uuid,
    implementation: () => crypto.randomUUID(),
    impure: true,
  });
});

const adapter = memory.adapters.createPg();
globalThis.__BOOKHI_TEST_POOL_CLASS__ = adapter.Pool;

const { pool } = await import('../src/db/index.js');
const { createApp } = await import('../src/app.js');
const { createLocalUser, findOrCreateGoogleUser } =
  await import('../src/repositories/user.repository.js');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let migration = await fs.readFile(path.join(root, 'migrations', '001_initial_schema.sql'), 'utf8');
migration = migration.replace(
  ",\n  CONSTRAINT users_username_format_check CHECK (username ~ '^[a-z0-9_]{3,24}$')",
  '',
);
await pool.query(migration);

const app = createApp();

function csrfToken(html) {
  const match = html.match(/name="_csrf" value="([^"]+)"/);
  assert.ok(match, 'Expected a CSRF token in the HTML response');
  return match[1];
}

async function register(agent, suffix) {
  const page = await agent.get('/register').expect(200);
  const token = csrfToken(page.text);
  await agent
    .post('/register')
    .type('form')
    .send({
      _csrf: token,
      displayName: `Reader ${suffix}`,
      username: `reader_${suffix}`,
      email: `reader${suffix}@example.com`,
      password: 'Password123!',
      confirmPassword: 'Password123!',
    })
    .expect(302)
    .expect('Location', '/dashboard');
}

test('accounts receive isolated private libraries and an opt-in public shelf', async () => {
  const first = request.agent(app);
  const second = request.agent(app);

  await register(first, 'one');
  const dashboard = await first.get('/dashboard').expect(200);
  assert.match(dashboard.text, /Hello, Reader/);

  const newBookPage = await first.get('/books/new').expect(200);
  const created = await first
    .post('/books')
    .type('form')
    .send({
      _csrf: csrfToken(newBookPage.text),
      title: 'A Private Test Book',
      author: 'Test Author',
      subtitle: '',
      description: '',
      notes: 'Visible only to the owning account.',
      review: '',
      rating: '4.5',
      status: 'finished',
      isPublic: 'on',
      coverUrl: '',
      openLibraryKey: '',
      isbn: '',
      publishedYear: '2024',
      startedAt: '',
      finishedAt: '',
      tags: 'testing, backend',
    })
    .expect(302);

  const bookUrl = created.headers.location;
  const detail = await first.get(bookUrl).expect(200);
  assert.match(detail.text, /Visible only to the owning account/);

  const editPage = await first.get(`${bookUrl}/edit`).expect(200);
  await first
    .post(bookUrl)
    .type('form')
    .send({
      _method: 'PUT',
      _csrf: csrfToken(editPage.text),
      title: 'An Updated Test Book',
      author: 'Test Author',
      subtitle: '',
      description: '',
      notes: 'Updated private notes.',
      review: 'A useful integration-test review.',
      rating: '5',
      status: 'finished',
      isFavorite: 'on',
      isPublic: 'on',
      coverUrl: '',
      openLibraryKey: '',
      isbn: '',
      publishedYear: '2024',
      startedAt: '',
      finishedAt: '',
      tags: 'testing, backend',
    })
    .expect(302)
    .expect('Location', bookUrl);

  const firstLibrary = await first.get('/books').expect(200);
  assert.match(firstLibrary.text, /An Updated Test Book/);
  const populatedDashboard = await first.get('/dashboard').expect(200);
  assert.match(populatedDashboard.text, /An Updated Test Book/);

  const publicHome = await first.get('/').expect(200);
  assert.match(publicHome.text, /Remember more from the books you read/);
  assert.doesNotMatch(publicHome.text, /An Updated Test Book/);
  assert.match(publicHome.text, /Open BookHi/);
  assert.match(publicHome.text, /app\.css\?v=2\.5\.1/);
  assert.equal(publicHome.headers['cache-control'], 'no-store');
  assert.equal(publicHome.headers['x-bookhi-version'], '2.5.1');

  await register(second, 'two');
  const secondLibrary = await second.get('/books').expect(200);
  assert.doesNotMatch(secondLibrary.text, /An Updated Test Book/);

  await request(app).get('/u/reader_one').expect(404);

  const settings = await first.get('/settings/profile').expect(200);
  await first
    .put('/settings/profile')
    .type('form')
    .send({
      _csrf: csrfToken(settings.text),
      displayName: 'Reader One',
      username: 'reader_one',
      bio: 'A public test shelf.',
      isPublic: 'on',
    })
    .expect(302);

  const shelf = await request(app).get('/u/reader_one').expect(200);
  assert.match(shelf.text, /An Updated Test Book/);
  assert.match(shelf.text, /A public test shelf/);

  const finalDetail = await first.get(bookUrl).expect(200);
  await first
    .post(bookUrl)
    .type('form')
    .send({ _method: 'DELETE', _csrf: csrfToken(finalDetail.text) })
    .expect(302)
    .expect('Location', '/books');

  const emptyLibrary = await first.get('/books').expect(200);
  assert.doesNotMatch(emptyLibrary.text, /An Updated Test Book/);
});

test('versioned homepage assets are served from the current build', async () => {
  const home = await request(app).get('/').expect(200);
  assert.match(home.text, /app\.css\?v=2\.5\.1/);
  assert.match(home.text, /app\.js\?v=2\.5\.1/);

  const stylesheet = await request(app).get('/css/app.css?v=2.5.1').expect(200);
  assert.match(stylesheet.text, /\.home-hero-grid/);
  assert.match(stylesheet.text, /\.home-summary-list/);
});

test('Google identity links to an existing local account with the same email', async () => {
  const local = await createLocalUser({
    email: 'linked@example.com',
    username: 'linked_reader',
    displayName: 'Linked Reader',
    passwordHash: 'local-password-hash',
  });

  const linked = await findOrCreateGoogleUser({
    googleId: 'google-profile-123',
    email: 'linked@example.com',
    displayName: 'Linked Reader from Google',
    avatarUrl: 'https://lh3.googleusercontent.com/avatar.jpg',
  });

  assert.equal(linked.id, local.id);
  assert.equal(linked.googleId, 'google-profile-123');
});

test('unsafe requests without a CSRF token are rejected', async () => {
  const agent = request.agent(app);
  await agent.get('/register').expect(200);
  const response = await agent.post('/register').type('form').send({}).expect(403);
  assert.match(response.text, /That request expired/);
});

after(async () => {
  await pool.end();
  delete globalThis.__BOOKHI_TEST_POOL_CLASS__;
});

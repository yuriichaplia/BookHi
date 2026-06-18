import test from 'node:test';
import assert from 'node:assert/strict';
import { bookSchema } from '../src/schemas/book.schema.js';
import { registerSchema } from '../src/schemas/auth.schema.js';
import { getPagination } from '../src/utils/pagination.js';
import { normalizeTags, safeReturnTo, slugifyUsername } from '../src/utils/strings.js';

const validBook = {
  title: 'Piranesi',
  author: 'Susanna Clarke',
  subtitle: '',
  description: '',
  notes: '',
  review: '',
  rating: '4.5',
  status: 'finished',
  isFavorite: 'on',
  isPublic: 'on',
  coverUrl: '',
  openLibraryKey: '',
  isbn: '',
  publishedYear: '2020',
  startedAt: '2026-01-01',
  finishedAt: '2026-01-10',
  tags: 'fantasy, mystery, fantasy',
};

test('book form values are normalized into domain values', () => {
  const result = bookSchema.parse(validBook);
  assert.equal(result.rating, 4.5);
  assert.equal(result.isFavorite, true);
  assert.equal(result.isPublic, true);
  assert.deepEqual(result.tags, ['fantasy', 'mystery']);
  assert.equal(result.subtitle, null);
});

test('book validation rejects a finish date before the start date', () => {
  const result = bookSchema.safeParse({ ...validBook, finishedAt: '2025-12-31' });
  assert.equal(result.success, false);
  assert.equal(result.error.issues[0].path[0], 'finishedAt');
});

test('registration requires matching strong passwords', () => {
  const result = registerSchema.safeParse({
    displayName: 'Reader One',
    username: 'reader_one',
    email: 'reader@example.com',
    password: 'Password123!',
    confirmPassword: 'different',
  });
  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((issue) => issue.path[0] === 'confirmPassword'));
});

test('pagination clamps unsafe values', () => {
  assert.deepEqual(getPagination('-4', '999'), { page: 1, limit: 48, offset: 0 });
  assert.deepEqual(getPagination('3', '10'), { page: 3, limit: 10, offset: 20 });
});

test('redirect targets cannot escape the application', () => {
  assert.equal(safeReturnTo('/books?status=reading'), '/books?status=reading');
  assert.equal(safeReturnTo('//evil.example'), '/dashboard');
  assert.equal(safeReturnTo('https://evil.example'), '/dashboard');
});

test('usernames and tags are normalized consistently', () => {
  assert.equal(slugifyUsername('Kyōto Reader!'), 'kyoto_reader');
  assert.deepEqual(normalizeTags(' Sci-Fi, sci-fi, Japanese Literature '), [
    'sci-fi',
    'japanese literature',
  ]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseCoverRequest } from '../src/services/cover.service.js';
import { coverImageUrl } from '../src/utils/view-helpers.js';

test('Open Library cover URLs are routed through the local cover endpoint', () => {
  assert.equal(
    coverImageUrl({
      coverUrl: 'https://covers.openlibrary.org/b/id/123456-L.jpg',
    }),
    '/media/covers/id/123456/M.jpg',
  );

  assert.equal(
    coverImageUrl({
      coverUrl: 'https://covers.openlibrary.org/b/isbn/9781635575637-L.jpg',
    }),
    '/media/covers/isbn/9781635575637/M.jpg',
  );
});

test('ISBN is used as a cover fallback when no URL is stored', () => {
  assert.equal(
    coverImageUrl({ coverUrl: null, isbn: '9781635575637' }),
    '/media/covers/isbn/9781635575637/M.jpg',
  );
});

test('cover proxy accepts only known Open Library identifiers and sizes', () => {
  assert.deepEqual(normaliseCoverRequest('id', '12345', 'M'), {
    key: 'id',
    value: '12345',
    size: 'M',
  });
  assert.equal(normaliseCoverRequest('url', 'https://example.com', 'M'), null);
  assert.equal(normaliseCoverRequest('isbn', '../secret', 'M'), null);
  assert.equal(normaliseCoverRequest('isbn', '9781635575637', 'XL'), null);
});

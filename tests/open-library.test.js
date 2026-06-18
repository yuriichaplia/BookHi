import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgres://test:test@localhost:5432/bookhi_test';
process.env.SESSION_SECRET = 'test-session-secret-that-is-longer-than-32-characters';
process.env.LOG_LEVEL = 'silent';

const { createOpenLibrarySearch, getOpenLibraryErrorPresentation, OPEN_LIBRARY_ERROR_TYPES } =
  await import('../src/services/open-library.service.js');

function axiosError(message, { code, status } = {}) {
  return Object.assign(new Error(message), {
    isAxiosError: true,
    code,
    response: status ? { status, headers: {}, data: {} } : undefined,
  });
}

test('Open Library search retries a transient network error and returns results', async () => {
  let calls = 0;
  const search = createOpenLibrarySearch({
    maxAttempts: 2,
    sleep: async () => {},
    httpClient: {
      async get() {
        calls += 1;
        if (calls === 1) throw axiosError('socket reset', { code: 'ECONNRESET' });
        return {
          data: {
            docs: [
              {
                key: '/works/OL1W',
                title: 'The Test Book',
                author_name: ['Test Author'],
                cover_i: 123,
                isbn: ['9780000000001'],
              },
            ],
          },
        };
      },
    },
  });

  const results = await search('test book');
  assert.equal(calls, 2);
  assert.equal(results[0].title, 'The Test Book');
  assert.equal(results[0].coverUrl, 'https://covers.openlibrary.org/b/id/123-M.jpg');
});

test('Open Library search does not retry a rejected HTTP request', async () => {
  let calls = 0;
  const search = createOpenLibrarySearch({
    maxAttempts: 3,
    sleep: async () => {},
    httpClient: {
      async get() {
        calls += 1;
        throw axiosError('bad request', { status: 400 });
      },
    },
  });

  await assert.rejects(search('bad query'), (error) => {
    assert.equal(error.type, OPEN_LIBRARY_ERROR_TYPES.REJECTED);
    assert.equal(error.status, 400);
    assert.equal(error.retryable, false);
    return true;
  });
  assert.equal(calls, 1);
});

test('Open Library timeout and malformed responses have distinct diagnostics', async () => {
  const timeoutSearch = createOpenLibrarySearch({
    maxAttempts: 1,
    httpClient: {
      async get() {
        throw axiosError('timed out', { code: 'ECONNABORTED' });
      },
    },
  });

  await assert.rejects(timeoutSearch('slow query'), (error) => {
    assert.equal(error.type, OPEN_LIBRARY_ERROR_TYPES.TIMEOUT);
    const presentation = getOpenLibraryErrorPresentation(error);
    assert.equal(presentation.status, 504);
    assert.match(presentation.message, /(did not respond in time|too long to respond)/i);
    return true;
  });

  const malformedSearch = createOpenLibrarySearch({
    maxAttempts: 1,
    httpClient: {
      async get() {
        return { data: { unexpected: true } };
      },
    },
  });

  await assert.rejects(malformedSearch('broken response'), (error) => {
    assert.equal(error.type, OPEN_LIBRARY_ERROR_TYPES.INVALID_RESPONSE);
    return true;
  });
});

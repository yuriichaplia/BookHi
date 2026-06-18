import axios from 'axios';
import { env } from '../config/env.js';
import { logger as defaultLogger } from '../config/logger.js';

export const OPEN_LIBRARY_ERROR_TYPES = Object.freeze({
  TIMEOUT: 'timeout',
  RATE_LIMITED: 'rate_limited',
  NETWORK: 'network',
  UPSTREAM: 'upstream',
  REJECTED: 'rejected',
  INVALID_RESPONSE: 'invalid_response',
  UNKNOWN: 'unknown',
});

export class OpenLibraryError extends Error {
  constructor(
    type,
    message,
    { status = null, code = null, retryable = false, attempts = 1, cause } = {},
  ) {
    super(message, cause ? { cause } : undefined);
    this.name = 'OpenLibraryError';
    this.type = type;
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.attempts = attempts;
  }
}

const client = axios.create({
  baseURL: env.OPEN_LIBRARY_BASE_URL,
  timeout: env.OPEN_LIBRARY_TIMEOUT_MS,
  headers: {
    Accept: 'application/json',
    'User-Agent': 'BookHi/2.5 (portfolio reading journal; Open Library search)',
  },
});

function coverUrl(coverId) {
  return coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : null;
}

function asPositiveInteger(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

function retryDelayMs(attempt, responseHeaders = {}) {
  const retryAfter = responseHeaders?.['retry-after'];

  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 10_000);

    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return Math.min(Math.max(date - Date.now(), 0), 10_000);
  }

  const exponential = env.OPEN_LIBRARY_RETRY_BASE_MS * 2 ** Math.max(attempt - 1, 0);
  return Math.min(exponential + Math.floor(Math.random() * 100), 5_000);
}

function compactResponseMessage(data) {
  if (typeof data === 'string') return data.slice(0, 200);
  if (!data || typeof data !== 'object') return undefined;

  const value = data.error ?? data.message ?? data.detail;
  return typeof value === 'string' ? value.slice(0, 200) : undefined;
}

export function classifyOpenLibraryError(error, attempts = 1) {
  if (error instanceof OpenLibraryError) {
    return new OpenLibraryError(error.type, error.message, {
      status: error.status,
      code: error.code,
      retryable: error.retryable,
      attempts,
      cause: error.cause,
    });
  }

  if (!axios.isAxiosError(error)) {
    return new OpenLibraryError(OPEN_LIBRARY_ERROR_TYPES.UNKNOWN, 'Unexpected catalogue error', {
      attempts,
      cause: error,
    });
  }

  const status = error.response?.status ?? null;
  const code = error.code ?? null;
  const upstreamMessage = compactResponseMessage(error.response?.data);

  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
    return new OpenLibraryError(
      OPEN_LIBRARY_ERROR_TYPES.TIMEOUT,
      'Open Library request timed out',
      {
        status,
        code,
        retryable: true,
        attempts,
        cause: error,
      },
    );
  }

  if (status === 429) {
    return new OpenLibraryError(
      OPEN_LIBRARY_ERROR_TYPES.RATE_LIMITED,
      upstreamMessage || 'Open Library rate limit reached',
      { status, code, retryable: true, attempts, cause: error },
    );
  }

  if (status !== null && status >= 500) {
    return new OpenLibraryError(
      OPEN_LIBRARY_ERROR_TYPES.UPSTREAM,
      upstreamMessage || `Open Library returned HTTP ${status}`,
      { status, code, retryable: true, attempts, cause: error },
    );
  }

  if (status !== null && status >= 400) {
    return new OpenLibraryError(
      OPEN_LIBRARY_ERROR_TYPES.REJECTED,
      upstreamMessage || `Open Library rejected the request with HTTP ${status}`,
      { status, code, retryable: false, attempts, cause: error },
    );
  }

  if (!error.response) {
    return new OpenLibraryError(
      OPEN_LIBRARY_ERROR_TYPES.NETWORK,
      error.message || 'Could not reach Open Library',
      { status, code, retryable: true, attempts, cause: error },
    );
  }

  return new OpenLibraryError(
    OPEN_LIBRARY_ERROR_TYPES.UNKNOWN,
    error.message || 'Unexpected Open Library error',
    { status, code, retryable: false, attempts, cause: error },
  );
}

function normalizeSearchResponse(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.docs)) {
    throw new OpenLibraryError(
      OPEN_LIBRARY_ERROR_TYPES.INVALID_RESPONSE,
      'Open Library returned an invalid search response',
    );
  }

  return data.docs
    .filter((book) => book && typeof book === 'object')
    .map((book) => ({
      key: typeof book.key === 'string' ? book.key : null,
      title: typeof book.title === 'string' && book.title.trim() ? book.title : 'Untitled',
      subtitle: typeof book.subtitle === 'string' ? book.subtitle : '',
      author:
        Array.isArray(book.author_name) && book.author_name[0]
          ? String(book.author_name[0])
          : 'Unknown author',
      publishedYear: Number.isInteger(book.first_publish_year) ? book.first_publish_year : null,
      coverUrl: coverUrl(book.cover_i),
      isbn: Array.isArray(book.isbn) && book.isbn[0] ? String(book.isbn[0]) : '',
    }));
}

function logFailure(log, error, context, rawError) {
  const payload = {
    event: 'open_library.search_failed',
    ...context,
    errorType: error.type,
    errorCode: error.code,
    upstreamStatus: error.status,
    retryable: error.retryable,
    attempts: error.attempts,
    receivedResponse: Boolean(rawError?.response),
    errorMessage: rawError?.message ?? error.message,
  };

  if (
    error.type === OPEN_LIBRARY_ERROR_TYPES.REJECTED ||
    error.type === OPEN_LIBRARY_ERROR_TYPES.INVALID_RESPONSE ||
    error.type === OPEN_LIBRARY_ERROR_TYPES.UNKNOWN
  ) {
    log.error(payload, 'Open Library search failed');
  } else {
    log.warn(payload, 'Open Library search failed');
  }
}

export function createOpenLibrarySearch({
  httpClient = client,
  sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  logger = defaultLogger,
  maxAttempts: defaultMaxAttempts = env.OPEN_LIBRARY_MAX_ATTEMPTS,
} = {}) {
  return async function searchOpenLibraryWithDependencies(rawQuery, limit = 12, options = {}) {
    const query = String(rawQuery || '').trim();
    if (query.length < 2) return [];

    const resultLimit = Math.min(asPositiveInteger(limit, 12), 25);
    const maxAttempts = Math.max(1, options.maxAttempts ?? defaultMaxAttempts);
    const log = options.log ?? logger;
    const context = {
      service: 'open-library',
      operation: 'search',
      queryLength: query.length,
      limit: resultLimit,
      timeoutMs: env.OPEN_LIBRARY_TIMEOUT_MS,
    };

    let lastRawError;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await httpClient.get('/search.json', {
          params: {
            q: query,
            limit: resultLimit,
            fields: 'key,title,subtitle,author_name,first_publish_year,cover_i,isbn',
          },
        });

        return normalizeSearchResponse(response.data);
      } catch (rawError) {
        lastRawError = rawError;
        const classified = classifyOpenLibraryError(rawError, attempt);
        const canRetry = classified.retryable && attempt < maxAttempts;

        if (!canRetry) {
          logFailure(log, classified, context, rawError);
          throw classified;
        }

        const delayMs = retryDelayMs(attempt, rawError?.response?.headers);
        log.warn(
          {
            event: 'open_library.retry',
            ...context,
            attempt,
            nextAttempt: attempt + 1,
            delayMs,
            errorType: classified.type,
            errorCode: classified.code,
            upstreamStatus: classified.status,
            errorMessage: rawError?.message ?? classified.message,
          },
          'Retrying Open Library search',
        );
        await sleep(delayMs);
      }
    }

    const fallback = classifyOpenLibraryError(lastRawError, maxAttempts);
    logFailure(log, fallback, context, lastRawError);
    throw fallback;
  };
}

export const searchOpenLibrary = createOpenLibrarySearch();

export function openLibraryUserMessage(error) {
  if (!(error instanceof OpenLibraryError)) {
    return 'Book search failed unexpectedly. You can retry or add the book manually.';
  }

  switch (error.type) {
    case OPEN_LIBRARY_ERROR_TYPES.TIMEOUT:
      return 'Open Library did not respond in time. Please retry the search.';
    case OPEN_LIBRARY_ERROR_TYPES.RATE_LIMITED:
      return 'Open Library is receiving too many requests. Wait a moment, then retry.';
    case OPEN_LIBRARY_ERROR_TYPES.NETWORK:
      return 'BookHi could not reach Open Library. Check the server network connection and retry.';
    case OPEN_LIBRARY_ERROR_TYPES.UPSTREAM:
      return `Open Library returned a server error${error.status ? ` (${error.status})` : ''}. Please retry shortly.`;
    case OPEN_LIBRARY_ERROR_TYPES.REJECTED:
      return `Open Library rejected the catalogue request${error.status ? ` (${error.status})` : ''}. Try a different search.`;
    case OPEN_LIBRARY_ERROR_TYPES.INVALID_RESPONSE:
      return 'Open Library returned an unexpected response. Please retry or add the book manually.';
    default:
      return 'Book search failed unexpectedly. You can retry or add the book manually.';
  }
}

export function getOpenLibraryErrorPresentation(error) {
  const normalized =
    error instanceof OpenLibraryError
      ? error
      : classifyOpenLibraryError(error, error?.attempts ?? 1);

  const codeByType = {
    [OPEN_LIBRARY_ERROR_TYPES.TIMEOUT]: 'OPEN_LIBRARY_TIMEOUT',
    [OPEN_LIBRARY_ERROR_TYPES.RATE_LIMITED]: 'OPEN_LIBRARY_RATE_LIMITED',
    [OPEN_LIBRARY_ERROR_TYPES.NETWORK]: 'OPEN_LIBRARY_NETWORK',
    [OPEN_LIBRARY_ERROR_TYPES.UPSTREAM]: 'OPEN_LIBRARY_UPSTREAM',
    [OPEN_LIBRARY_ERROR_TYPES.REJECTED]: 'OPEN_LIBRARY_REQUEST_REJECTED',
    [OPEN_LIBRARY_ERROR_TYPES.INVALID_RESPONSE]: 'OPEN_LIBRARY_BAD_RESPONSE',
    [OPEN_LIBRARY_ERROR_TYPES.UNKNOWN]: 'OPEN_LIBRARY_UNKNOWN',
  };

  const statusByType = {
    [OPEN_LIBRARY_ERROR_TYPES.TIMEOUT]: 504,
    [OPEN_LIBRARY_ERROR_TYPES.RATE_LIMITED]: 503,
    [OPEN_LIBRARY_ERROR_TYPES.NETWORK]: 503,
    [OPEN_LIBRARY_ERROR_TYPES.UPSTREAM]: 502,
    [OPEN_LIBRARY_ERROR_TYPES.REJECTED]: 502,
    [OPEN_LIBRARY_ERROR_TYPES.INVALID_RESPONSE]: 502,
    [OPEN_LIBRARY_ERROR_TYPES.UNKNOWN]: 500,
  };

  return {
    code: codeByType[normalized.type] ?? 'OPEN_LIBRARY_UNKNOWN',
    status: statusByType[normalized.type] ?? 500,
    retryable: normalized.retryable,
    attempts: normalized.attempts,
    message: openLibraryUserMessage(normalized),
  };
}

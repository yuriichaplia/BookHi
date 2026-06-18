import { performance } from 'node:perf_hooks';
import {
  getOpenLibraryErrorPresentation,
  searchOpenLibrary,
} from '../src/services/open-library.service.js';

const query = process.argv.slice(2).join(' ').trim() || 'The Hobbit';
const startedAt = performance.now();

try {
  const results = await searchOpenLibrary(query, 3);
  const durationMs = Math.round(performance.now() - startedAt);
  process.stdout.write(
    `${JSON.stringify(
      {
        ok: true,
        query,
        durationMs,
        resultCount: results.length,
        sample: results.slice(0, 3).map(({ title, author, isbn }) => ({ title, author, isbn })),
      },
      null,
      2,
    )}\n`,
  );
} catch (error) {
  const presentation = getOpenLibraryErrorPresentation(error);
  const durationMs = Math.round(performance.now() - startedAt);
  process.stderr.write(
    `${JSON.stringify(
      {
        ok: false,
        query,
        durationMs,
        code: error.code,
        upstreamStatus: error.status,
        attempts: error.attempts,
        retryable: error.retryable,
        systemCode: error.cause?.code ?? null,
        message: error.message,
        userMessage: presentation.message,
      },
      null,
      2,
    )}\n`,
  );
  process.exitCode = 1;
}

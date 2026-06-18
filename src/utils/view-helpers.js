const statusLabels = {
  want_to_read: 'Want to read',
  reading: 'Reading',
  finished: 'Finished',
  paused: 'Paused',
  abandoned: 'Did not finish',
};

export function formatDate(value) {
  if (!value) return 'Not set';
  return new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value));
}

export function inputDate(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export function pageUrl(basePath, query, page) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query || {})) {
    if (
      value !== undefined &&
      value !== null &&
      value !== '' &&
      value !== false &&
      value !== 'all'
    ) {
      params.set(key, String(value));
    }
  }
  params.set('page', String(page));
  return `${basePath}?${params.toString()}`;
}

export function statusLabel(value) {
  return statusLabels[value] ?? value;
}

export function initials(name) {
  return String(name || 'Reader')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export function stars(rating) {
  if (rating === null || rating === undefined || rating === '') return 'Not rated';
  return `${Number(rating).toFixed(1)} / 5`;
}

function openLibraryProxyFromUrl(value) {
  if (!value) return null;
  if (String(value).startsWith('/media/covers/')) return String(value);

  try {
    const url = new URL(String(value));
    if (url.hostname !== 'covers.openlibrary.org') return null;

    const match = url.pathname.match(/^\/b\/(id|isbn|olid)\/([^/]+)-(S|M|L)\.jpg$/i);
    if (!match) return null;

    const [, key, identifier] = match;
    return `/media/covers/${key.toLowerCase()}/${encodeURIComponent(identifier)}/M.jpg`;
  } catch {
    return null;
  }
}

export function coverImageUrl(book) {
  const proxied = openLibraryProxyFromUrl(book?.coverUrl);
  if (proxied) return proxied;

  if (book?.coverUrl) return String(book.coverUrl);
  if (book?.isbn) {
    return `/media/covers/isbn/${encodeURIComponent(String(book.isbn))}/M.jpg`;
  }

  return null;
}

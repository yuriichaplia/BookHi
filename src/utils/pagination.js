export function getPagination(rawPage, rawLimit, defaultLimit = 12, maxLimit = 48) {
  const page = Math.max(1, Number.parseInt(rawPage, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(rawLimit, 10) || defaultLimit));
  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

export function buildPageMeta(total, page, limit) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    pages,
    hasPrevious: page > 1,
    hasNext: page < pages,
    previousPage: Math.max(1, page - 1),
    nextPage: Math.min(pages, page + 1),
  };
}

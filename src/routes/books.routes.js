import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createBook,
  deleteBook,
  findBookByIdForUser,
  getAllTags,
  getDashboardStats,
  getStatusBreakdown,
  listBooks,
  listRecentBooks,
  updateBook,
} from '../repositories/book.repository.js';
import { BOOK_STATUSES, bookDraftSchema, bookSchema } from '../schemas/book.schema.js';
import {
  getOpenLibraryErrorPresentation,
  searchOpenLibrary,
} from '../services/open-library.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { setFlash } from '../utils/flash.js';
import { getPagination } from '../utils/pagination.js';
import { fieldErrors } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

function emptyBook() {
  return {
    title: '',
    author: '',
    subtitle: '',
    description: '',
    notes: '',
    review: '',
    rating: '',
    status: 'want_to_read',
    isFavorite: false,
    isPublic: false,
    coverUrl: '',
    openLibraryKey: '',
    isbn: '',
    publishedYear: '',
    startedAt: '',
    finishedAt: '',
    tags: [],
  };
}

function renderBookForm(res, { title, book, errors = {}, action, method = 'POST' }, status = 200) {
  return res.status(status).render('books/form', {
    title,
    book,
    errors,
    action,
    method,
    statuses: BOOK_STATUSES,
    layout: 'layouts/main',
  });
}

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const [stats, recentBooks, statusBreakdown] = await Promise.all([
      getDashboardStats(req.user.id),
      listRecentBooks(req.user.id),
      getStatusBreakdown(req.user.id),
    ]);

    res.render('books/dashboard', {
      title: 'Dashboard',
      stats,
      recentBooks,
      statusBreakdown,
      layout: 'layouts/main',
    });
  }),
);

router.get(
  '/books',
  asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query.page, req.query.limit);
    const filters = {
      search: String(req.query.q || '').trim(),
      status: String(req.query.status || 'all'),
      favorite: req.query.favorite === 'true',
      tag: String(req.query.tag || '').trim(),
      sort: String(req.query.sort || 'updated'),
    };

    const [{ books, meta }, tags] = await Promise.all([
      listBooks({ userId: req.user.id, ...filters, ...pagination }),
      getAllTags(req.user.id),
    ]);

    res.render('books/index', {
      title: 'My library',
      books,
      meta,
      filters,
      tags,
      statuses: BOOK_STATUSES,
      layout: 'layouts/main',
    });
  }),
);

router.get(
  '/books/search',
  asyncHandler(async (req, res) => {
    const query = String(req.query.q || '').trim();
    let results = [];
    let searchError = null;
    let responseStatus = 200;

    if (query.length >= 2) {
      try {
        results = await searchOpenLibrary(query, 12, { log: req.log });
      } catch (error) {
        searchError = getOpenLibraryErrorPresentation(error);
        responseStatus = searchError.status;
      }
    }

    res.status(responseStatus).render('books/search', {
      title: 'Discover a book',
      query,
      results,
      searchError,
      layout: 'layouts/main',
    });
  }),
);

router.post('/books/draft', (req, res) => {
  const parsed = bookDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    setFlash(req, 'error', 'That search result could not be imported. Try another book.');
    return res.redirect('/books/search');
  }
  req.session.bookDraft = parsed.data;
  return res.redirect('/books/new');
});

router.get('/books/new', (req, res) => {
  const draft = req.session.bookDraft ?? {};
  delete req.session.bookDraft;
  return renderBookForm(res, {
    title: 'Add a book',
    book: { ...emptyBook(), ...draft },
    action: '/books',
  });
});

router.post(
  '/books',
  asyncHandler(async (req, res) => {
    const parsed = bookSchema.safeParse(req.body);
    if (!parsed.success) {
      return renderBookForm(
        res,
        {
          title: 'Add a book',
          book: { ...emptyBook(), ...req.body, tags: req.body.tags || '' },
          errors: fieldErrors(parsed.error),
          action: '/books',
        },
        422,
      );
    }

    const book = await createBook(req.user.id, parsed.data);
    setFlash(req, 'success', `“${book.title}” was added to your library.`);
    res.redirect(`/books/${book.id}`);
  }),
);

router.get(
  '/books/:id',
  asyncHandler(async (req, res) => {
    const book = await findBookByIdForUser(req.params.id, req.user.id);
    if (!book)
      return res
        .status(404)
        .render('errors/404', { title: 'Book not found', layout: 'layouts/main' });
    return res.render('books/show', { title: book.title, book, layout: 'layouts/main' });
  }),
);

router.get(
  '/books/:id/edit',
  asyncHandler(async (req, res) => {
    const book = await findBookByIdForUser(req.params.id, req.user.id);
    if (!book)
      return res
        .status(404)
        .render('errors/404', { title: 'Book not found', layout: 'layouts/main' });
    return renderBookForm(res, {
      title: `Edit ${book.title}`,
      book,
      action: `/books/${book.id}`,
      method: 'PUT',
    });
  }),
);

router.put(
  '/books/:id',
  asyncHandler(async (req, res) => {
    const parsed = bookSchema.safeParse(req.body);
    if (!parsed.success) {
      return renderBookForm(
        res,
        {
          title: 'Edit book',
          book: { id: req.params.id, ...req.body },
          errors: fieldErrors(parsed.error),
          action: `/books/${req.params.id}`,
          method: 'PUT',
        },
        422,
      );
    }

    const book = await updateBook(req.params.id, req.user.id, parsed.data);
    if (!book)
      return res
        .status(404)
        .render('errors/404', { title: 'Book not found', layout: 'layouts/main' });
    setFlash(req, 'success', 'Your notes were updated.');
    return res.redirect(`/books/${book.id}`);
  }),
);

router.delete(
  '/books/:id',
  asyncHandler(async (req, res) => {
    const deleted = await deleteBook(req.params.id, req.user.id);
    if (!deleted)
      return res
        .status(404)
        .render('errors/404', { title: 'Book not found', layout: 'layouts/main' });
    setFlash(req, 'success', 'The book was removed from your library.');
    return res.redirect('/books');
  }),
);

export default router;

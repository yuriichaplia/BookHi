import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).render('errors/404', {
    title: 'Page not found',
    layout: 'layouts/main',
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = error.status ?? 500;

  if (status >= 500) {
    req.log?.error({ err: error }, 'Unhandled request error');
    logger.error({ err: error }, 'Unhandled request error');
  }

  const message =
    status >= 500 && env.isProduction ? 'Something went wrong on our side.' : error.message;

  res.status(status).render('errors/500', {
    title: status === 403 ? 'Request expired' : 'Something went wrong',
    status,
    message,
    layout: 'layouts/main',
  });
}

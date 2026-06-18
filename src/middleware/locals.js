import { consumeFlash } from '../utils/flash.js';
import {
  coverImageUrl,
  formatDate,
  initials,
  inputDate,
  pageUrl,
  stars,
  statusLabel,
} from '../utils/view-helpers.js';

export function viewLocals(req, res, next) {
  res.locals.currentUser = req.user ?? null;
  res.locals.currentPath = req.path;
  res.locals.flash = consumeFlash(req);
  res.locals.googleEnabled = req.app.locals.googleEnabled;
  res.locals.helpers = {
    coverImageUrl,
    formatDate,
    initials,
    inputDate,
    pageUrl,
    stars,
    statusLabel,
  };
  next();
}

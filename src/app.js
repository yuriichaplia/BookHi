import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import connectPgSimple from 'connect-pg-simple';
import express from 'express';
import expressLayouts from 'express-ejs-layouts';
import rateLimit from 'express-rate-limit';
import session from 'express-session';
import helmet from 'helmet';
import methodOverride from 'method-override';
import passport from 'passport';
import pinoHttp from 'pino-http';
import { configurePassport } from './config/passport.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { pool } from './db/index.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { viewLocals } from './middleware/locals.js';
import authRoutes from './routes/auth.routes.js';
import booksRoutes from './routes/books.routes.js';
import profileRoutes from './routes/profile.routes.js';
import publicRoutes from './routes/public.routes.js';
import mediaRoutes from './routes/media.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PgSession = connectPgSimple(session);
const packageMetadata = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'),
);
const assetVersion = packageMetadata.version;

export function createApp() {
  const app = express();

  if (env.TRUST_PROXY) app.set('trust proxy', 1);

  app.disable('x-powered-by');
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  app.use(expressLayouts);
  app.set('layout', 'layouts/main');
  app.locals.googleEnabled = env.googleEnabled;
  app.locals.assetVersion = assetVersion;

  app.use(
    pinoHttp({
      logger,
      autoLogging: {
        ignore: (req) => req.url === '/health' || req.url.startsWith('/media/covers/'),
      },
    }),
  );
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: [
            "'self'",
            'data:',
            'https://covers.openlibrary.org',
            'https://lh3.googleusercontent.com',
            'https:',
          ],
          styleSrc: ["'self'", 'https://fonts.googleapis.com'],
          scriptSrc: ["'self'"],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(compression());
  app.use(
    express.static(path.join(__dirname, '..', 'public'), {
      etag: true,
      maxAge: env.isProduction ? '1h' : 0,
      immutable: false,
    }),
  );
  app.use((req, res, next) => {
    if (req.method === 'GET' && req.accepts('html')) {
      res.set('Cache-Control', 'no-store');
      res.set('X-BookHi-Version', assetVersion);
    }
    next();
  });
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use(
    methodOverride((req) => {
      const bodyMethod =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? req.body._method
          : undefined;
      const queryMethod = typeof req.query?._method === 'string' ? req.query._method : undefined;
      const headerMethod = req.get('x-http-method-override');
      return bodyMethod || queryMethod || headerMethod;
    }),
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 500,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      skip: (req) => req.path === '/health' || req.path.startsWith('/media/covers/'),
    }),
  );

  const sessionOptions = {
    name: 'bookhi.sid',
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: env.SESSION_COOKIE_SECURE,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24 * 14,
    },
  };

  if (env.NODE_ENV !== 'test') {
    sessionOptions.store = new PgSession({
      pool,
      tableName: 'user_sessions',
      pruneSessionInterval: 60 * 15,
    });
  }

  app.use(session(sessionOptions));

  configurePassport();
  app.use(passport.initialize());
  app.use(passport.session());
  app.use(viewLocals);
  app.use(csrfProtection);

  app.use(mediaRoutes);
  app.use(publicRoutes);
  app.use(authRoutes);
  app.use(booksRoutes);
  app.use(profileRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

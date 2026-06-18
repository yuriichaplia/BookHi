import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { env } from './env.js';
import { findOrCreateGoogleUser, findUserById } from '../repositories/user.repository.js';

export function configurePassport() {
  passport.serializeUser((user, done) => done(null, user.id));

  passport.deserializeUser(async (id, done) => {
    try {
      const user = await findUserById(id);
      done(null, user || false);
    } catch (error) {
      done(error);
    }
  });

  if (env.googleEnabled) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          callbackURL: `${env.APP_URL}/auth/google/callback`,
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const googleEmail = profile.emails?.find((entry) => entry.verified === true);
            const email = googleEmail?.value;
            if (!email) {
              return done(new Error('Google did not provide a verified email address.'));
            }

            const user = await findOrCreateGoogleUser({
              googleId: profile.id,
              email,
              displayName: profile.displayName || email.split('@')[0],
              avatarUrl: profile.photos?.[0]?.value || null,
            });
            return done(null, user);
          } catch (error) {
            return done(error);
          }
        },
      ),
    );
  }

  return passport;
}

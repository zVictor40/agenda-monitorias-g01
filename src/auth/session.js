import session from 'express-session';
import { env } from '../config/env.js';
import { generateCsrfToken } from '../middleware/csrf.js';

// RF03: Configuração de sessão com cookie HttpOnly e SameSite=Lax.
export function createSessionMiddleware() {
  return session({
    name: env.session.cookieName,
    secret: env.session.secret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProduction,
      maxAge: env.session.maxAgeMs,
      path: '/',
    },
  });
}

// RF03: Renova o identificador da sessão após o login (evita session fixation)
// e guarda apenas a referência à conta local no servidor.
export function regenerateAuthenticatedSession(req, accountId) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenErr) => {
      if (regenErr) {
        return reject(regenErr);
      }
      req.session.accountId = accountId;
      req.session.csrfToken = generateCsrfToken();
      req.session.save((saveErr) => {
        if (saveErr) {
          return reject(saveErr);
        }
        resolve();
      });
    });
  });
}

// RF03: Invalida a sessão local no servidor e remove o cookie do navegador.
export function destroySession(req, res) {
  return new Promise((resolve, reject) => {
    const cookieOptions = {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProduction,
      path: '/',
    };

    if (!req.session) {
      res.clearCookie(env.session.cookieName, cookieOptions);
      return resolve();
    }

    req.session.destroy((err) => {
      res.clearCookie(env.session.cookieName, cookieOptions);
      if (err) {
        return reject(err);
      }
      resolve();
    });
  });
}

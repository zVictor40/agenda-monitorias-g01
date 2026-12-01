import crypto from 'node:crypto';

export function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function safeCompareStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function attachCsrfToken(req, res, next) {
  if (req.session && req.session.accountId) {
    if (!req.session.csrfToken) {
      req.session.csrfToken = generateCsrfToken();
    }
    res.locals.csrfToken = req.session.csrfToken;
  } else {
    res.locals.csrfToken = null;
  }
  next();
}

// RF03 / RF04: Proteção contra CSRF em operações de escrita baseadas em cookie
// (POST /logout, POST /horarios e POST /api/token).
export function requireCsrf(req, res, next) {
  const sessionToken = req.session?.csrfToken;
  const submittedToken = req.get('X-CSRF-Token') || req.body?._csrf;

  if (!safeCompareStrings(sessionToken, submittedToken)) {
    if (req.originalUrl.startsWith('/api/') || req.accepts(['json', 'html']) === 'json') {
      return res.status(403).json({
        error: 'csrf_invalido',
        message: 'Token CSRF ausente ou inválido.',
      });
    }

    return res.status(403).render('erro', {
      titulo: 'Requisição bloqueada (403)',
      codigo: 403,
      mensagem:
        'Token CSRF ausente ou inválido. Recarregue a página autenticada e tente novamente.',
      voltarPara: req.account ? '/painel' : '/',
    });
  }

  next();
}

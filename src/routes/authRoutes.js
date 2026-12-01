import { Router } from 'express';
import { isProviderConfigured } from '../config/providers.js';
import {
  buildGitLabAuthorizationUrl,
  handleGitLabCallback,
} from '../auth/gitlabOidc.js';
import {
  buildGitHubAuthorizationUrl,
  handleGitHubCallback,
} from '../auth/githubOAuth.js';
import {
  destroySession,
  regenerateAuthenticatedSession,
} from '../auth/session.js';
import { upsertFederatedAccount } from '../db/accountRepository.js';
import { requireCsrf, safeCompareStrings } from '../middleware/csrf.js';

export const authRouter = Router();

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

async function clearUnauthenticatedTempSession(req, res) {
  if (req.session && !req.session.accountId) {
    await destroySession(req, res);
  } else if (req.session) {
    delete req.session.oauthPending;
    await saveSession(req);
  }
}

// Provedor 1: GitLab (OpenID Connect - OIDC)
authRouter.get('/auth/gitlab', async (req, res) => {
  if (!isProviderConfigured('gitlab')) {
    return res.redirect('/?erro=provedor_nao_configurado&provedor=gitlab');
  }

  try {
    const { url, state, nonce, codeVerifier } = await buildGitLabAuthorizationUrl();
    req.session.oauthPending = {
      provider: 'gitlab',
      state,
      nonce,
      codeVerifier,
      createdAt: Date.now(),
    };
    await saveSession(req);
    return res.redirect(url);
  } catch (err) {
    console.error('[GitLab OIDC] Erro ao iniciar login:', err.message);
    return res.redirect('/?erro=falha_autenticacao&provedor=gitlab');
  }
});

authRouter.get('/auth/gitlab/callback', async (req, res) => {
  const pending = req.session?.oauthPending;

  if (req.query.error) {
    await clearUnauthenticatedTempSession(req, res);
    const tipoErro =
      req.query.error === 'access_denied' ? 'cancelado' : 'falha_autenticacao';
    return res.redirect(`/?erro=${tipoErro}&provedor=gitlab`);
  }

  const code = String(req.query.code || '');
  const returnedState = String(req.query.state || '');

  if (
    !pending ||
    pending.provider !== 'gitlab' ||
    !code ||
    !safeCompareStrings(pending.state, returnedState)
  ) {
    await clearUnauthenticatedTempSession(req, res);
    return res.redirect('/?erro=state_invalido&provedor=gitlab');
  }

  delete req.session.oauthPending;

  try {
    const identity = await handleGitLabCallback({
      code,
      expectedNonce: pending.nonce,
      codeVerifier: pending.codeVerifier,
    });

    const account = upsertFederatedAccount(identity);
    await regenerateAuthenticatedSession(req, account.id);
    return res.redirect('/painel');
  } catch (err) {
    console.error('[GitLab OIDC] Erro no callback:', err.message);
    await clearUnauthenticatedTempSession(req, res);
    return res.redirect('/?erro=falha_autenticacao&provedor=gitlab');
  }
});

// Provedor 2: GitHub (OAuth App + GET /user)
authRouter.get('/auth/github', async (req, res) => {
  if (!isProviderConfigured('github')) {
    return res.redirect('/?erro=provedor_nao_configurado&provedor=github');
  }

  try {
    const { url, state } = buildGitHubAuthorizationUrl();
    req.session.oauthPending = {
      provider: 'github',
      state,
      createdAt: Date.now(),
    };
    await saveSession(req);
    return res.redirect(url);
  } catch (err) {
    console.error('[GitHub OAuth] Erro ao iniciar login:', err.message);
    return res.redirect('/?erro=falha_autenticacao&provedor=github');
  }
});

authRouter.get('/auth/github/callback', async (req, res) => {
  const pending = req.session?.oauthPending;

  if (req.query.error) {
    await clearUnauthenticatedTempSession(req, res);
    const tipoErro =
      req.query.error === 'access_denied' ? 'cancelado' : 'falha_autenticacao';
    return res.redirect(`/?erro=${tipoErro}&provedor=github`);
  }

  const code = String(req.query.code || '');
  const returnedState = String(req.query.state || '');

  if (
    !pending ||
    pending.provider !== 'github' ||
    !code ||
    !safeCompareStrings(pending.state, returnedState)
  ) {
    await clearUnauthenticatedTempSession(req, res);
    return res.redirect('/?erro=state_invalido&provedor=github');
  }

  delete req.session.oauthPending;

  try {
    const identity = await handleGitHubCallback({ code });
    const account = upsertFederatedAccount(identity);
    await regenerateAuthenticatedSession(req, account.id);
    return res.redirect('/painel');
  } catch (err) {
    console.error('[GitHub OAuth] Erro no callback:', err.message);
    await clearUnauthenticatedTempSession(req, res);
    return res.redirect('/?erro=falha_autenticacao&provedor=github');
  }
});

// Logout via POST protegido por CSRF (RF03)
authRouter.post('/logout', requireCsrf, async (req, res) => {
  try {
    await destroySession(req, res);
    return res.redirect('/?msg=logout_sucesso');
  } catch (err) {
    console.error('[Logout] Erro ao encerrar sessão:', err.message);
    return res.redirect('/');
  }
});

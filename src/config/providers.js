import 'dotenv/config';
import { env } from './env.js';

function stripTrailingSlash(url) {
  return url.trim().replace(/\/+$/, '');
}

// Configuração exclusiva dos provedores externos de identidade.
// Mantida separada da política local de perfis (src/auth/rolePolicy.js).
export const providers = {
  gitlab: {
    id: 'gitlab',
    name: 'GitLab',
    protocol: 'OpenID Connect (OIDC)',
    baseUrl: stripTrailingSlash(process.env.GITLAB_BASE_URL || 'https://gitlab.com'),
    clientId: (process.env.GITLAB_CLIENT_ID || '').trim(),
    clientSecret: (process.env.GITLAB_CLIENT_SECRET || '').trim(),
    callbackUrl: (
      process.env.GITLAB_CALLBACK_URL || `${env.appBaseUrl}/auth/gitlab/callback`
    ).trim(),
    // Somente escopos de identidade, sem acesso a repositórios (RF01 / GitLab)
    scope: 'openid profile email',
  },
  github: {
    id: 'github',
    name: 'GitHub',
    protocol: 'OAuth 2.0 (OAuth App)',
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    userApiUrl: 'https://api.github.com/user',
    issuer: 'github.com',
    clientId: (process.env.GITHUB_CLIENT_ID || '').trim(),
    clientSecret: (process.env.GITHUB_CLIENT_SECRET || '').trim(),
    callbackUrl: (
      process.env.GITHUB_CALLBACK_URL || `${env.appBaseUrl}/auth/github/callback`
    ).trim(),
    // Escopo mínimo para leitura do perfil autenticado em GET /user
    scope: 'read:user',
  },
};

export function isProviderConfigured(providerKey) {
  const cfg = providers[providerKey];
  return Boolean(cfg && cfg.clientId && cfg.clientSecret && cfg.callbackUrl);
}

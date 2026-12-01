import crypto from 'node:crypto';
import { providers } from '../config/providers.js';

export function buildGitHubAuthorizationUrl() {
  const state = crypto.randomBytes(32).toString('hex');

  const authUrl = new URL(providers.github.authorizeUrl);
  authUrl.searchParams.set('client_id', providers.github.clientId);
  authUrl.searchParams.set('redirect_uri', providers.github.callbackUrl);
  authUrl.searchParams.set('scope', providers.github.scope);
  authUrl.searchParams.set('state', state);

  return {
    url: authUrl.toString(),
    state,
  };
}

// Fluxo OAuth App do GitHub (RF01 e RF02):
// 1. Troca o código por access_token no servidor (sem esperar ID token).
// 2. Consulta GET /user com o access_token para confirmar a identidade.
// 3. Usa (github.com, id numérico estável) — nunca o nome de usuário como chave.
export async function handleGitHubCallback({ code }) {
  const body = new URLSearchParams({
    client_id: providers.github.clientId,
    client_secret: providers.github.clientSecret,
    code,
    redirect_uri: providers.github.callbackUrl,
  });

  const tokenResponse = await fetch(providers.github.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body,
  });

  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok || tokenData.error || !tokenData.access_token) {
    throw new Error(
      `Falha ao obter access token no GitHub: ${tokenData.error_description || tokenData.error || tokenResponse.status}`
    );
  }

  const profileResponse = await fetch(providers.github.userApiUrl, {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'agenda-monitorias-g01',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });

  if (!profileResponse.ok) {
    throw new Error(
      `Falha ao consultar perfil autenticado em GET /user no GitHub (HTTP ${profileResponse.status}).`
    );
  }

  const profile = await profileResponse.json();
  const numericId = String(profile.id ?? '');

  if (!/^\d+$/.test(numericId)) {
    throw new Error('Perfil do GitHub não retornou um id numérico estável.');
  }

  return {
    provider: 'github',
    issuer: providers.github.issuer,
    externalId: numericId,
    displayName: String(profile.name || profile.login || 'Usuário GitHub'),
    username: profile.login ? String(profile.login) : null,
  };
}

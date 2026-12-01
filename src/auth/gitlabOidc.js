import crypto from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { providers } from '../config/providers.js';

let cachedDiscovery = null;
let cachedJwks = null;

async function getGitLabDiscovery() {
  if (cachedDiscovery && cachedJwks) {
    return { discovery: cachedDiscovery, jwks: cachedJwks };
  }

  const discoveryUrl = `${providers.gitlab.baseUrl}/.well-known/openid-configuration`;
  const response = await fetch(discoveryUrl, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(
      `Falha ao consultar OIDC Discovery do GitLab (HTTP ${response.status}).`
    );
  }

  const discovery = await response.json();
  if (
    !discovery.issuer ||
    !discovery.authorization_endpoint ||
    !discovery.token_endpoint ||
    !discovery.jwks_uri
  ) {
    throw new Error('Documento OIDC Discovery do GitLab está incompleto.');
  }

  cachedDiscovery = discovery;
  cachedJwks = createRemoteJWKSet(new URL(discovery.jwks_uri));

  return { discovery: cachedDiscovery, jwks: cachedJwks };
}

function generatePkcePair() {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');
  return { codeVerifier, codeChallenge };
}

export async function buildGitLabAuthorizationUrl() {
  const { discovery } = await getGitLabDiscovery();
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const { codeVerifier, codeChallenge } = generatePkcePair();

  const authUrl = new URL(discovery.authorization_endpoint);
  authUrl.searchParams.set('client_id', providers.gitlab.clientId);
  authUrl.searchParams.set('redirect_uri', providers.gitlab.callbackUrl);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', providers.gitlab.scope);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('nonce', nonce);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');

  return {
    url: authUrl.toString(),
    state,
    nonce,
    codeVerifier,
  };
}

// Troca o código no servidor e valida criptograficamente o ID token do GitLab
// (assinatura via JWKS, emissor, audiência, expiração e nonce).
export async function handleGitLabCallback({ code, expectedNonce, codeVerifier }) {
  const { discovery, jwks } = await getGitLabDiscovery();

  const body = new URLSearchParams({
    client_id: providers.gitlab.clientId,
    client_secret: providers.gitlab.clientSecret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: providers.gitlab.callbackUrl,
    code_verifier: codeVerifier,
  });

  const tokenResponse = await fetch(discovery.token_endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body,
  });

  const tokenData = await tokenResponse.json();
  if (!tokenResponse.ok || tokenData.error || !tokenData.id_token) {
    throw new Error(
      `Falha ao trocar código por ID token no GitLab: ${tokenData.error_description || tokenData.error || tokenResponse.status}`
    );
  }

  // RF01: validação completa do ID token por biblioteca (assinatura, iss, aud, exp)
  const { payload } = await jwtVerify(tokenData.id_token, jwks, {
    issuer: discovery.issuer,
    audience: providers.gitlab.clientId,
  });

  if (!payload.nonce || payload.nonce !== expectedNonce) {
    throw new Error('Nonce do ID token do GitLab não corresponde à tentativa iniciada.');
  }

  if (!payload.iss || !payload.sub) {
    throw new Error('ID token do GitLab não contém iss e sub obrigatórios.');
  }

  return {
    provider: 'gitlab',
    issuer: String(payload.iss),
    externalId: String(payload.sub),
    displayName: String(
      payload.name || payload.preferred_username || payload.nickname || 'Usuário GitLab'
    ),
    username: payload.preferred_username || payload.nickname || null,
  };
}

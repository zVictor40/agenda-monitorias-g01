import { env } from '../config/env.js';

// Política local de perfis (RF02).
// Totalmente separada das configurações dos provedores externos.
// O provedor escolhido nunca determina o perfil do usuário.
export const ROLES = Object.freeze({
  ESTUDANTE: 'estudante',
  MONITOR: 'monitor',
});

export function isValidRole(role) {
  return role === ROLES.ESTUDANTE || role === ROLES.MONITOR;
}

function parseMonitorEntries(rawValue) {
  if (!rawValue) return [];

  return rawValue
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      // Formato 1: issuer|external_id (ex.: https://gitlab.com|12345)
      if (entry.includes('|')) {
        const [issuer, externalId] = entry.split('|').map((s) => s.trim());
        return { type: 'issuer', issuer: issuer.replace(/\/+$/, ''), externalId };
      }
      // Formato 2: provider:external_id (ex.: gitlab:12345 ou github:98765)
      const sepIndex = entry.indexOf(':');
      if (sepIndex > 0) {
        const provider = entry.slice(0, sepIndex).trim().toLowerCase();
        const externalId = entry.slice(sepIndex + 1).trim();
        return { type: 'provider', provider, externalId };
      }
      return null;
    })
    .filter(Boolean);
}

export function isProvisionedMonitor({ provider, issuer, externalId }) {
  const entries = parseMonitorEntries(env.monitorIdentitiesRaw);
  const normalizedIssuer = String(issuer || '').replace(/\/+$/, '');
  const normalizedExternalId = String(externalId || '');
  const normalizedProvider = String(provider || '').toLowerCase();

  return entries.some((entry) => {
    if (entry.externalId !== normalizedExternalId) return false;
    if (entry.type === 'issuer') {
      return entry.issuer === normalizedIssuer;
    }
    return entry.provider === normalizedProvider;
  });
}

export function resolveLocalRole({ provider, issuer, externalId, existingRole }) {
  if (isProvisionedMonitor({ provider, issuer, externalId })) {
    return ROLES.MONITOR;
  }
  if (isValidRole(existingRole)) {
    return existingRole;
  }
  return ROLES.ESTUDANTE;
}

export function formatRoleLabel(role) {
  return role === ROLES.MONITOR ? 'Monitor' : 'Estudante';
}

export function formatProviderLabel(provider) {
  if (provider === 'gitlab') return 'GitLab (OIDC)';
  if (provider === 'github') return 'GitHub (OAuth 2.0)';
  return provider;
}

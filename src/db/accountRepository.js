import { execute, queryAll, queryOne } from './database.js';
import { isValidRole, resolveLocalRole } from '../auth/rolePolicy.js';

export function findAccountById(id) {
  return queryOne(
    `SELECT id, provider, issuer, external_id, display_name, username, role, created_at, updated_at
     FROM accounts
     WHERE id = ?`,
    [Number(id)]
  );
}

export function findAccountByIdentity(issuer, externalId) {
  return queryOne(
    `SELECT id, provider, issuer, external_id, display_name, username, role, created_at, updated_at
     FROM accounts
     WHERE issuer = ? AND external_id = ?`,
    [String(issuer), String(externalId)]
  );
}

export function listAllAccounts() {
  return queryAll(
    `SELECT id, provider, issuer, external_id, display_name, username, role, created_at, updated_at
     FROM accounts
     ORDER BY id ASC`
  );
}

// RF02: Identifica contas exclusivamente por (issuer, external_id).
// Não unifica contas por e-mail nem aceita perfil informado pelo cliente.
export function upsertFederatedAccount({
  provider,
  issuer,
  externalId,
  displayName,
  username,
}) {
  const now = new Date().toISOString();
  const existing = findAccountByIdentity(issuer, externalId);

  const role = resolveLocalRole({
    provider,
    issuer,
    externalId,
    existingRole: existing?.role,
  });

  if (existing) {
    execute(
      `UPDATE accounts
       SET display_name = ?, username = ?, role = ?, updated_at = ?
       WHERE id = ?`,
      [displayName, username ?? null, role, now, existing.id]
    );
    return findAccountById(existing.id);
  }

  const { lastInsertRowid } = execute(
    `INSERT INTO accounts (provider, issuer, external_id, display_name, username, role, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      provider,
      String(issuer),
      String(externalId),
      displayName,
      username ?? null,
      role,
      now,
      now,
    ]
  );

  return findAccountById(lastInsertRowid);
}

export function updateAccountRoleByProviderAndExternalId(provider, externalId, newRole) {
  if (!isValidRole(newRole)) {
    throw new Error(`Perfil inválido: "${newRole}". Use "estudante" ou "monitor".`);
  }

  const normalizedProvider = String(provider).trim().toLowerCase();
  const normalizedExternalId = String(externalId).trim();
  const now = new Date().toISOString();

  const existing = queryOne(
    `SELECT id, provider, issuer, external_id, display_name, username, role
     FROM accounts
     WHERE provider = ? AND external_id = ?`,
    [normalizedProvider, normalizedExternalId]
  );

  if (!existing) {
    return null;
  }

  execute(
    `UPDATE accounts
     SET role = ?, updated_at = ?
     WHERE id = ?`,
    [newRole, now, existing.id]
  );

  return findAccountById(existing.id);
}

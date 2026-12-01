import { initDatabase } from '../src/db/database.js';
import { updateAccountRoleByProviderAndExternalId } from '../src/db/accountRepository.js';

async function main() {
  const [, , provider, externalId, role] = process.argv;

  if (!provider || !externalId || !role) {
    console.error(
      'Uso: npm run set-role -- <gitlab|github> <external_id> <estudante|monitor>'
    );
    console.error('Exemplo: npm run set-role -- github 12345678 monitor');
    process.exit(1);
  }

  await initDatabase();
  const updated = updateAccountRoleByProviderAndExternalId(provider, externalId, role);

  if (!updated) {
    console.error(
      `Conta não encontrada para provedor="${provider}" e external_id="${externalId}".`
    );
    console.error('Dica: execute "npm run list-users" para ver as contas já autenticadas.');
    process.exit(1);
  }

  console.log('Perfil local atualizado com sucesso:');
  console.table([
    {
      id: updated.id,
      provider: updated.provider,
      issuer: updated.issuer,
      external_id: updated.external_id,
      display_name: updated.display_name,
      role: updated.role,
    },
  ]);
}

main().catch((err) => {
  console.error('Erro ao atualizar perfil:', err.message);
  process.exit(1);
});

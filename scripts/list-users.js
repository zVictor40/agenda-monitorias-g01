import { initDatabase } from '../src/db/database.js';
import { listAllAccounts } from '../src/db/accountRepository.js';

async function main() {
  await initDatabase();
  const accounts = listAllAccounts();

  if (accounts.length === 0) {
    console.log('Nenhuma conta registrada ainda. Faça login pelo navegador primeiro.');
    return;
  }

  console.table(
    accounts.map(({ id, provider, issuer, external_id, display_name, username, role }) => ({
      id,
      provider,
      issuer,
      external_id,
      display_name,
      username: username || '-',
      role,
    }))
  );
}

main().catch((err) => {
  console.error('Erro ao listar contas:', err.message);
  process.exit(1);
});

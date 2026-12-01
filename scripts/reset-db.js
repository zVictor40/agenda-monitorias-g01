import { initDatabase, resetDemoData } from '../src/db/database.js';
import { listHorarios } from '../src/db/horarioRepository.js';

async function main() {
  const clearAccounts = process.argv.includes('--all');
  await initDatabase();
  resetDemoData({ clearAccounts });

  const horarios = listHorarios();
  console.log('Base de demonstração restaurada com sucesso.');
  if (clearAccounts) {
    console.log('Contas locais também foram removidas (--all).');
  } else {
    console.log('Contas locais e perfis provisionados foram preservados.');
  }
  console.table(
    horarios.map(({ id, disciplina, data, inicio, fim, sala }) => ({
      id,
      disciplina,
      data,
      inicio,
      fim,
      sala,
    }))
  );
}

main().catch((err) => {
  console.error('Erro ao restaurar a base:', err.message);
  process.exit(1);
});

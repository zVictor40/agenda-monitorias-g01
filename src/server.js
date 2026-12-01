import { env, validateServerConfig } from './config/env.js';
import { initDatabase } from './db/database.js';
import { createApp } from './app.js';

async function bootstrap() {
  validateServerConfig();
  await initDatabase();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[Agenda de Monitorias - G01] Servidor em execução em ${env.appBaseUrl}`);
    console.log(`[Banco SQLite] ${env.dbPath}`);
  });
}

bootstrap().catch((err) => {
  console.error('[Bootstrap] Falha ao iniciar servidor:', err.message);
  process.exit(1);
});

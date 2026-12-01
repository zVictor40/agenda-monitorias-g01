import { ROLES } from '../auth/rolePolicy.js';

// RF06: Decisão única de autorização compartilhada entre formulário web e API JWT.
// Decide exclusivamente pelo perfil local da conta, nunca pelo provedor de login.
export function podeConsultarAgenda(account) {
  return Boolean(
    account && (account.role === ROLES.ESTUDANTE || account.role === ROLES.MONITOR)
  );
}

export function podePublicarHorario(account) {
  return Boolean(account && account.role === ROLES.MONITOR);
}

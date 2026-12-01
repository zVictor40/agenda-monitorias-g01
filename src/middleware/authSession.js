import { findAccountById } from '../db/accountRepository.js';
import { formatProviderLabel, formatRoleLabel } from '../auth/rolePolicy.js';
import { podePublicarHorario } from '../authorization/permissions.js';

// Carrega a conta atualizada do banco local a partir da referência guardada na sessão.
export function loadSessionAccount(req, res, next) {
  req.account = null;
  res.locals.account = null;

  if (req.session && req.session.accountId) {
    const account = findAccountById(req.session.accountId);
    if (account) {
      req.account = account;
      res.locals.account = {
        ...account,
        roleLabel: formatRoleLabel(account.role),
        providerLabel: formatProviderLabel(account.provider),
        isMonitor: podePublicarHorario(account),
      };
    } else {
      delete req.session.accountId;
    }
  }

  next();
}

export function requireSessionWeb(req, res, next) {
  if (!req.account) {
    return res.redirect('/?erro=nao_autenticado');
  }
  res.setHeader('Cache-Control', 'no-store');
  next();
}

export function requireSessionApi(req, res, next) {
  if (!req.account) {
    return res.status(401).json({
      error: 'nao_autenticado',
      message: 'Sessão ativa obrigatória para executar esta operação.',
    });
  }
  res.setHeader('Cache-Control', 'no-store');
  next();
}

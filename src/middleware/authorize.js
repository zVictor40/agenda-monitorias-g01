import { podePublicarHorario } from '../authorization/permissions.js';
import { formatRoleLabel } from '../auth/rolePolicy.js';

// RF06: Verificação de autorização no servidor para a interface web.
export function requireMonitorWeb(req, res, next) {
  if (!podePublicarHorario(req.account)) {
    return res.status(403).render('erro', {
      titulo: 'Acesso negado (403)',
      codigo: 403,
      mensagem: `Sua identidade foi confirmada, mas seu perfil local é "${formatRoleLabel(
        req.account.role
      )}". Apenas contas com perfil "Monitor" podem publicar horários de atendimento.`,
      voltarPara: '/painel',
    });
  }
  next();
}

// RF06: Mesma decisão de autorização para a API protegida por JWT.
export function requireMonitorApi(req, res, next) {
  if (!podePublicarHorario(req.apiAccount)) {
    return res.status(403).json({
      error: 'acesso_negado',
      message:
        'Identidade confirmada, mas a operação exige perfil local Monitor.',
      perfil_atual: req.apiAccount.role,
      provedor: req.apiAccount.provider,
    });
  }
  next();
}

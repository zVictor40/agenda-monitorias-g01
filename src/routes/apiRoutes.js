import { Router } from 'express';
import { issueLocalJwt } from '../auth/jwtService.js';
import { requireSessionApi } from '../middleware/authSession.js';
import { requireCsrf } from '../middleware/csrf.js';
import { requireJwtAuth } from '../middleware/authJwt.js';
import { requireMonitorApi } from '../middleware/authorize.js';
import {
  buscarHorarioPorId,
  DomainError,
  listarHorarios,
  publicarHorario,
} from '../services/horarioService.js';

export const apiRouter = Router();

// RF04: Emissão do JWT local da aplicação.
// Exige sessão ativa + proteção CSRF. Sem sessão, não emite token (401).
apiRouter.post('/api/token', requireSessionApi, requireCsrf, async (req, res) => {
  try {
    const tokenPayload = await issueLocalJwt(req.account);
    return res.status(200).json(tokenPayload);
  } catch (err) {
    console.error('[POST /api/token] Erro ao emitir JWT:', err);
    return res.status(500).json({
      error: 'erro_interno',
      message: 'Não foi possível emitir o JWT local.',
    });
  }
});

// Consulta dos horários pela API (protegida por JWT local).
apiRouter.get('/api/horarios', requireJwtAuth, (req, res) => {
  try {
    const horarios = listarHorarios(req.apiAccount);
    return res.status(200).json({ horarios });
  } catch (err) {
    if (err instanceof DomainError) {
      return res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
      });
    }
    return res.status(500).json({
      error: 'erro_interno',
      message: 'Erro ao consultar horários.',
    });
  }
});

// Consulta de horário específico por ID (retorna 404 se o alvo não existir).
apiRouter.get('/api/horarios/:id', requireJwtAuth, (req, res) => {
  try {
    const horario = buscarHorarioPorId(req.params.id, req.apiAccount);
    return res.status(200).json({ horario });
  } catch (err) {
    if (err instanceof DomainError) {
      return res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
      });
    }
    return res.status(500).json({
      error: 'erro_interno',
      message: 'Erro ao consultar horário.',
    });
  }
});

// Contrato da operação principal do G01: POST /api/horarios
// 1. Há credencial válida? (requireJwtAuth -> 401 se ausente/inválido/só cookie)
// 2. A conta tem permissão? (requireMonitorApi -> 403 se Estudante)
// 3. Os dados respeitam a regra de negócio? (publicarHorario -> 400 se término <= início; 201 se válido)
apiRouter.post('/api/horarios', requireJwtAuth, requireMonitorApi, (req, res) => {
  try {
    const horario = publicarHorario(req.body, req.apiAccount);
    return res.status(201).json({
      message: 'Horário publicado com sucesso.',
      horario,
    });
  } catch (err) {
    if (err instanceof DomainError) {
      return res.status(err.statusCode).json({
        error: err.code,
        message: err.message,
      });
    }
    console.error('[POST /api/horarios] Erro inesperado:', err);
    return res.status(500).json({
      error: 'erro_interno',
      message: 'Erro interno ao publicar horário.',
    });
  }
});

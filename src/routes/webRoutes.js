import { Router } from 'express';
import { isProviderConfigured } from '../config/providers.js';
import { requireSessionWeb } from '../middleware/authSession.js';
import { requireCsrf } from '../middleware/csrf.js';
import { requireMonitorWeb } from '../middleware/authorize.js';
import {
  DomainError,
  formatarDataBr,
  listarHorarios,
  publicarHorario,
} from '../services/horarioService.js';

export const webRouter = Router();

const ERROR_MESSAGES = {
  cancelado:
    'Login cancelado no provedor externo. Nenhuma sessão foi criada.',
  state_invalido:
    'Falha de validação de segurança (state inválido ou expirado). Tente entrar novamente.',
  falha_autenticacao:
    'Não foi possível validar sua identidade no provedor externo. Nenhuma sessão foi criada.',
  nao_autenticado:
    'Acesso restrito: faça login por um dos provedores para abrir o painel.',
  provedor_nao_configurado:
    'O provedor escolhido ainda não teve suas credenciais configuradas no arquivo .env.',
};

const INFO_MESSAGES = {
  logout_sucesso: 'Sessão encerrada com sucesso.',
};

// Tela 1: Entrada pública (não exibe dados restritos da agenda)
webRouter.get('/', (req, res) => {
  const erroCode = String(req.query.erro || '');
  const msgCode = String(req.query.msg || '');
  const provedor = String(req.query.provedor || '');

  res.render('home', {
    titulo: 'Agenda de Monitorias — Entrada Pública',
    erroMensagem: ERROR_MESSAGES[erroCode] || null,
    infoMensagem: INFO_MESSAGES[msgCode] || null,
    provedorErro: provedor,
    gitlabConfigurado: isProviderConfigured('gitlab'),
    githubConfigurado: isProviderConfigured('github'),
  });
});

// Tela 2: Painel autenticado (consulta horários, exibe perfil, emite JWT e faz logout)
webRouter.get('/painel', requireSessionWeb, (req, res) => {
  const horarios = listarHorarios(req.account).map((h) => ({
    ...h,
    dataFormatada: formatarDataBr(h.data),
  }));

  res.render('painel', {
    titulo: 'Painel — Agenda de Monitorias',
    horarios,
  });
});

// Tela 3: Operação restrita (formulário para publicar horário — apenas Monitor)
webRouter.get(
  '/horarios/novo',
  requireSessionWeb,
  requireMonitorWeb,
  (req, res) => {
    res.render('novo-horario', {
      titulo: 'Publicar Horário — Agenda de Monitorias',
      formValues: {
        disciplina: '',
        data: '',
        inicio: '',
        fim: '',
        sala: '',
      },
      erroValidacao: null,
      horarioCriado: null,
    });
  }
);

// Execução da operação restrita via formulário web (Sessão + CSRF + Monitor + Serviço)
webRouter.post(
  '/horarios',
  requireSessionWeb,
  requireCsrf,
  requireMonitorWeb,
  (req, res) => {
    const formValues = {
      disciplina: String(req.body?.disciplina ?? '').trim(),
      data: String(req.body?.data ?? '').trim(),
      inicio: String(req.body?.inicio ?? '').trim(),
      fim: String(req.body?.fim ?? '').trim(),
      sala: String(req.body?.sala ?? '').trim(),
    };

    try {
      const novoHorario = publicarHorario(formValues, req.account);
      return res.status(201).render('novo-horario', {
        titulo: 'Horário Publicado — Agenda de Monitorias',
        formValues: {
          disciplina: '',
          data: '',
          inicio: '',
          fim: '',
          sala: '',
        },
        erroValidacao: null,
        horarioCriado: {
          ...novoHorario,
          dataFormatada: formatarDataBr(novoHorario.data),
        },
      });
    } catch (err) {
      if (err instanceof DomainError) {
        return res.status(err.statusCode).render('novo-horario', {
          titulo: 'Publicar Horário — Agenda de Monitorias',
          formValues,
          erroValidacao: err.message,
          horarioCriado: null,
        });
      }
      console.error('[POST /horarios] Erro inesperado:', err);
      return res.status(500).render('erro', {
        titulo: 'Erro interno (500)',
        codigo: 500,
        mensagem: 'Ocorreu um erro interno ao publicar o horário.',
        voltarPara: '/painel',
      });
    }
  }
);

import { podeConsultarAgenda, podePublicarHorario } from '../authorization/permissions.js';
import {
  createHorario,
  findHorarioById,
  listHorarios,
} from '../db/horarioRepository.js';

export class DomainError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.name = 'DomainError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function isValidIsoDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function parseTimeToMinutes(timeStr) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }

  const normalized = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  return {
    normalized,
    totalMinutes: hours * 60 + minutes,
  };
}

export function formatarDataBr(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function listarHorarios(account) {
  if (!podeConsultarAgenda(account)) {
    throw new DomainError(
      403,
      'acesso_negado',
      'Conta sem permissão para consultar a agenda de monitorias.'
    );
  }
  return listHorarios();
}

export function buscarHorarioPorId(id, account) {
  if (!podeConsultarAgenda(account)) {
    throw new DomainError(
      403,
      'acesso_negado',
      'Conta sem permissão para consultar horários.'
    );
  }

  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new DomainError(404, 'nao_encontrado', 'Horário não encontrado.');
  }

  const horario = findHorarioById(numericId);
  if (!horario) {
    throw new DomainError(404, 'nao_encontrado', 'Horário não encontrado.');
  }

  return horario;
}

// Serviço centralizado da operação principal (G01 — Publicar horário).
// Chamado tanto pelo formulário web (POST /horarios) quanto pela API JWT (POST /api/horarios).
export function publicarHorario(input, account) {
  if (!podePublicarHorario(account)) {
    throw new DomainError(
      403,
      'acesso_negado',
      'Apenas contas com perfil Monitor podem publicar horários de atendimento.'
    );
  }

  const disciplina = String(input?.disciplina ?? '').trim();
  const data = String(input?.data ?? '').trim();
  const inicioRaw = String(input?.inicio ?? '').trim();
  const fimRaw = String(input?.fim ?? '').trim();
  const sala = String(input?.sala ?? '').trim();

  if (!disciplina || !data || !inicioRaw || !fimRaw || !sala) {
    throw new DomainError(
      400,
      'dados_invalidos',
      'Todos os campos são obrigatórios: disciplina, data, inicio, fim e sala.'
    );
  }

  if (disciplina.length > 120) {
    throw new DomainError(
      400,
      'dados_invalidos',
      'O nome da disciplina deve ter no máximo 120 caracteres.'
    );
  }

  if (sala.length > 40) {
    throw new DomainError(
      400,
      'dados_invalidos',
      'A identificação da sala deve ter no máximo 40 caracteres.'
    );
  }

  if (!isValidIsoDate(data)) {
    throw new DomainError(
      400,
      'dados_invalidos',
      'A data deve estar no formato válido AAAA-MM-DD (ex.: 2027-05-12).'
    );
  }

  const inicioParsed = parseTimeToMinutes(inicioRaw);
  const fimParsed = parseTimeToMinutes(fimRaw);

  if (!inicioParsed || !fimParsed) {
    throw new DomainError(
      400,
      'dados_invalidos',
      'Os horários de início e término devem estar no formato HH:MM (ex.: 14:00).'
    );
  }

  // Regra de negócio do G01: o término precisa ser posterior ao início no mesmo dia
  if (fimParsed.totalMinutes <= inicioParsed.totalMinutes) {
    throw new DomainError(
      400,
      'regra_negocio_violada',
      'O horário de término precisa ser posterior ao horário de início no mesmo dia.'
    );
  }

  return createHorario({
    disciplina,
    data,
    inicio: inicioParsed.normalized,
    fim: fimParsed.normalized,
    sala,
    criadoPorId: account.id,
  });
}

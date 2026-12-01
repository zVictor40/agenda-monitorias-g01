import { execute, queryAll, queryOne } from './database.js';

export function listHorarios() {
  return queryAll(
    `SELECT
       h.id,
       h.disciplina,
       h.data,
       h.inicio,
       h.fim,
       h.sala,
       h.criado_por_id,
       h.criado_em,
       a.display_name AS criado_por_nome
     FROM horarios h
     LEFT JOIN accounts a ON a.id = h.criado_por_id
     ORDER BY h.data ASC, h.inicio ASC, h.id ASC`
  );
}

export function findHorarioById(id) {
  return queryOne(
    `SELECT
       h.id,
       h.disciplina,
       h.data,
       h.inicio,
       h.fim,
       h.sala,
       h.criado_por_id,
       h.criado_em,
       a.display_name AS criado_por_nome
     FROM horarios h
     LEFT JOIN accounts a ON a.id = h.criado_por_id
     WHERE h.id = ?`,
    [Number(id)]
  );
}

export function createHorario({ disciplina, data, inicio, fim, sala, criadoPorId }) {
  const now = new Date().toISOString();
  const { lastInsertRowid } = execute(
    `INSERT INTO horarios (disciplina, data, inicio, fim, sala, criado_por_id, criado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [disciplina, data, inicio, fim, sala, criadoPorId ?? null, now]
  );

  return findHorarioById(lastInsertRowid);
}

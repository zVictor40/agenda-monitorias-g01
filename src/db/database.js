import fs from 'node:fs';
import path from 'node:path';
import initSqlJs from 'sql.js';
import { env } from '../config/env.js';

export const INITIAL_HORARIOS = Object.freeze([
  {
    disciplina: 'Matemática',
    data: '2027-05-10',
    inicio: '14:00',
    fim: '15:00',
    sala: 'B02',
    criado_em: '2027-05-01T08:00:00.000Z',
  },
  {
    disciplina: 'Física',
    data: '2027-05-11',
    inicio: '08:00',
    fim: '09:00',
    sala: 'B04',
    criado_em: '2027-05-01T08:00:00.000Z',
  },
]);

let SQL = null;
let db = null;
let lastFileStamp = null;

function readFileStamp(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const stat = fs.statSync(filePath);
  return `${stat.ino}:${stat.size}:${stat.mtimeMs}`;
}

function persistDatabase() {
  const dir = path.dirname(env.dbPath);
  fs.mkdirSync(dir, { recursive: true });

  const binary = Buffer.from(db.export());
  const tmpPath = `${env.dbPath}.tmp`;

  try {
    fs.writeFileSync(tmpPath, binary);
    fs.renameSync(tmpPath, env.dbPath);
  } catch {
    fs.writeFileSync(env.dbPath, binary);
    if (fs.existsSync(tmpPath)) {
      fs.unlinkSync(tmpPath);
    }
  }

  lastFileStamp = readFileStamp(env.dbPath);
}

function createSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL CHECK (provider IN ('gitlab', 'github')),
      issuer TEXT NOT NULL,
      external_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      username TEXT,
      role TEXT NOT NULL DEFAULT 'estudante' CHECK (role IN ('estudante', 'monitor')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (issuer, external_id)
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS horarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      disciplina TEXT NOT NULL,
      data TEXT NOT NULL,
      inicio TEXT NOT NULL,
      fim TEXT NOT NULL,
      sala TEXT NOT NULL,
      criado_por_id INTEGER,
      criado_em TEXT NOT NULL,
      FOREIGN KEY (criado_por_id) REFERENCES accounts(id)
    );
  `);
}

function insertInitialHorarios() {
  const stmt = db.prepare(`
    INSERT INTO horarios (disciplina, data, inicio, fim, sala, criado_por_id, criado_em)
    VALUES (?, ?, ?, ?, ?, NULL, ?)
  `);
  try {
    for (const item of INITIAL_HORARIOS) {
      stmt.run([
        item.disciplina,
        item.data,
        item.inicio,
        item.fim,
        item.sala,
        item.criado_em,
      ]);
    }
  } finally {
    stmt.free();
  }
}

// Recarrega o arquivo SQLite automaticamente se um script CLI externo
// (como npm run db:reset ou npm run set-role) modificou a base em disco.
function ensureFreshDatabase() {
  if (!db) {
    throw new Error('Banco de dados não inicializado. Chame initDatabase() primeiro.');
  }
  const currentStamp = readFileStamp(env.dbPath);
  if (currentStamp && currentStamp !== lastFileStamp) {
    const fileBuffer = fs.readFileSync(env.dbPath);
    db.close();
    db = new SQL.Database(fileBuffer);
    createSchema();
    lastFileStamp = currentStamp;
  }
}

export async function initDatabase() {
  if (!SQL) {
    SQL = await initSqlJs();
  }

  const dir = path.dirname(env.dbPath);
  fs.mkdirSync(dir, { recursive: true });

  const fileExists = fs.existsSync(env.dbPath);
  if (fileExists) {
    const fileBuffer = fs.readFileSync(env.dbPath);
    db = new SQL.Database(fileBuffer);
    createSchema();
    lastFileStamp = readFileStamp(env.dbPath);
  } else {
    db = new SQL.Database();
    createSchema();
    insertInitialHorarios();
    persistDatabase();
  }
}

export function queryAll(sql, params = []) {
  ensureFreshDatabase();
  const stmt = db.prepare(sql);
  try {
    if (params.length > 0) {
      stmt.bind(params);
    }
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function execute(sql, params = []) {
  ensureFreshDatabase();
  if (params.length > 0) {
    db.run(sql, params);
  } else {
    db.run(sql);
  }
  const changes = db.getRowsModified();
  const idResult = db.exec('SELECT last_insert_rowid() AS id');
  const lastInsertRowid =
    idResult.length > 0 && idResult[0].values.length > 0
      ? Number(idResult[0].values[0][0])
      : null;

  persistDatabase();
  return { lastInsertRowid, changes };
}

export function resetDemoData({ clearAccounts = false } = {}) {
  ensureFreshDatabase();
  db.run('DELETE FROM horarios');
  db.run("DELETE FROM sqlite_sequence WHERE name = 'horarios'");

  if (clearAccounts) {
    db.run('DELETE FROM accounts');
    db.run("DELETE FROM sqlite_sequence WHERE name = 'accounts'");
  }

  insertInitialHorarios();
  persistDatabase();
}

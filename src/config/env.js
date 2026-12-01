import 'dotenv/config';
import path from 'node:path';

function cleanUrl(value, fallback) {
  return (value || fallback).trim().replace(/\/+$/, '');
}

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  appBaseUrl: cleanUrl(process.env.APP_BASE_URL, 'http://localhost:3000'),
  dbPath: path.resolve(process.cwd(), process.env.DB_PATH || './data/agenda.sqlite'),
  session: {
    secret: process.env.SESSION_SECRET || '',
    cookieName: 'agenda.sid',
    maxAgeMs: 2 * 60 * 60 * 1000,
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
    issuer: process.env.JWT_ISSUER || 'agenda-monitorias-g01',
    audience: process.env.JWT_AUDIENCE || 'agenda-monitorias-api',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  },
  monitorIdentitiesRaw: process.env.MONITOR_IDENTITIES || '',
};

export function validateServerConfig() {
  const missing = [];
  if (!env.session.secret || env.session.secret.length < 16) {
    missing.push('SESSION_SECRET (mínimo 16 caracteres)');
  }
  if (!env.jwt.secret || env.jwt.secret.length < 16) {
    missing.push('JWT_SECRET (mínimo 16 caracteres)');
  }
  if (missing.length > 0) {
    throw new Error(
      `Configuração inválida no .env. Defina corretamente: ${missing.join(', ')}.`
    );
  }
}

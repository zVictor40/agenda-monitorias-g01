import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';

export const JWT_TTL_SECONDS = 15 * 60;

function getSecretKey() {
  return new TextEncoder().encode(env.jwt.secret);
}

// RF04: Emite um JWT local da aplicação (HS256) com sub, iss, aud e exp (15m).
// Não inclui senhas, segredos nem tokens de provedores externos.
export async function issueLocalJwt(account) {
  const token = await new SignJWT({
    provider: account.provider,
    name: account.display_name,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(String(account.id))
    .setIssuer(env.jwt.issuer)
    .setAudience(env.jwt.audience)
    .setIssuedAt()
    .setExpirationTime(env.jwt.expiresIn)
    .sign(getSecretKey());

  return {
    token,
    token_type: 'Bearer',
    expires_in: JWT_TTL_SECONDS,
    issuer: env.jwt.issuer,
    audience: env.jwt.audience,
    subject: String(account.id),
    provider: account.provider,
    role: account.role,
  };
}

// RF05: Verifica assinatura, algoritmo esperado (HS256), emissor, audiência e validade.
// Rejeita qualquer token externo (GitLab/GitHub) ou adulterado.
export async function verifyLocalJwt(token) {
  const { payload } = await jwtVerify(token, getSecretKey(), {
    algorithms: ['HS256'],
    issuer: env.jwt.issuer,
    audience: env.jwt.audience,
  });

  if (!payload.sub) {
    throw new Error('JWT local sem sujeito (sub).');
  }

  return payload;
}

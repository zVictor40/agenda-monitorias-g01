import { verifyLocalJwt } from '../auth/jwtService.js';
import { findAccountById } from '../db/accountRepository.js';

// RF05: Autenticação da API exclusivamente via Authorization: Bearer <JWT local>.
// Cookie de sessão sozinho NÃO libera a rota. Tokens externos são rejeitados.
export async function requireJwtAuth(req, res, next) {
  res.setHeader('Cache-Control', 'no-store');

  const authHeader = req.get('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());

  if (!match || !match[1]) {
    return res.status(401).json({
      error: 'nao_autenticado',
      message:
        'Credencial ausente. Envie o JWT da aplicação no cabeçalho Authorization: Bearer <token>. Cookie de sessão não libera a API.',
    });
  }

  const rawToken = match[1].trim();

  try {
    const payload = await verifyLocalJwt(rawToken);
    const accountId = Number(payload.sub);

    if (!Number.isInteger(accountId) || accountId <= 0) {
      return res.status(401).json({
        error: 'token_invalido',
        message: 'Sujeito (sub) inválido no JWT da aplicação.',
      });
    }

    const account = findAccountById(accountId);
    if (!account) {
      return res.status(401).json({
        error: 'conta_nao_encontrada',
        message: 'A conta associada ao JWT não existe na base local.',
      });
    }

    req.apiAccount = account;
    req.jwtPayload = payload;
    next();
  } catch {
    return res.status(401).json({
      error: 'token_invalido',
      message:
        'JWT local inválido, expirado ou não emitido por esta aplicação.',
    });
  }
}

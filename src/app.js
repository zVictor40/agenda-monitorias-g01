import path from 'node:path';
import express from 'express';
import { createSessionMiddleware } from './auth/session.js';
import { loadSessionAccount } from './middleware/authSession.js';
import { attachCsrfToken } from './middleware/csrf.js';
import { authRouter } from './routes/authRoutes.js';
import { webRouter } from './routes/webRoutes.js';
import { apiRouter } from './routes/apiRoutes.js';

export function createApp() {
  const app = express();

  app.set('view engine', 'ejs');
  app.set('views', path.resolve(process.cwd(), 'views'));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(express.static(path.resolve(process.cwd(), 'public')));
  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());

  app.use(createSessionMiddleware());
  app.use(loadSessionAccount);
  app.use(attachCsrfToken);

  app.use(authRouter);
  app.use(webRouter);
  app.use(apiRouter);

  app.use((req, res) => {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(404).json({
        error: 'nao_encontrado',
        message: 'Rota da API não encontrada.',
      });
    }
    return res.status(404).render('erro', {
      titulo: 'Página não encontrada (404)',
      codigo: 404,
      mensagem: 'O endereço solicitado não existe nesta aplicação.',
      voltarPara: req.account ? '/painel' : '/',
    });
  });

  app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({
        error: 'json_invalido',
        message: 'Corpo JSON malformado.',
      });
    }

    console.error('[App] Erro não tratado:', err);
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(500).json({
        error: 'erro_interno',
        message: 'Erro interno do servidor.',
      });
    }

    return res.status(500).render('erro', {
      titulo: 'Erro interno (500)',
      codigo: 500,
      mensagem: 'Ocorreu um erro inesperado no servidor.',
      voltarPara: '/',
    });
  });

  return app;
}

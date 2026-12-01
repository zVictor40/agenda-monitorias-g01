# G01 — Agenda de Monitorias

Aplicação web desenvolvida para a avaliação prática de **Programação para Internet** (IFRN — Técnico Integrado em Informática), demonstrando na prática a separação entre **autenticação federada** (provedores externos) e **autorização local** (perfis controlados pelo servidor), com proteção por **sessão** no navegador e por **JWT próprio** na API.

## Integrantes do grupo

- João Victor Ferreira do Nascimento
- Erick de Lima Silva

## Provedores de identidade utilizados

Conforme a especificação do grupo G01 com dois provedores obrigatórios:

1. **GitLab** _(obrigatório comum)_ — **OpenID Connect (OIDC)** com descoberta automática (`/.well-known/openid-configuration`), `state`, `nonce`, PKCE e validação criptográfica do ID token via biblioteca `jose` (assinatura JWKS, emissor, audiência e expiração). Escopos solicitados: `openid profile email` (sem acesso a repositórios).
2. **GitHub** _(segundo provedor obrigatório escolhido)_ — **OAuth App (OAuth 2.0)** com `state`, troca de código por `access_token` no servidor e consulta ao perfil autenticado em `GET https://api.github.com/user` utilizando o identificador numérico estável (`github.com`, `id`). Escopo solicitado: `read:user`.

_(O terceiro provedor sorteado, Microsoft, é opcional nesta entrega e não foi implementado.)_

---

## Arquitetura e mapeamento de arquivos

| Responsabilidade | Arquivos |
| --- | --- |
| Configuração dos provedores externos (separada dos perfis) | `src/config/providers.js`, `src/config/env.js` |
| Política local de perfis (`estudante` padrão / `monitor` no servidor) | `src/auth/rolePolicy.js`, `scripts/set-role.js`, `scripts/list-users.js` |
| Login externo — GitLab (OIDC) | `src/auth/gitlabOidc.js`, `src/routes/authRoutes.js` |
| Login externo — GitHub (OAuth App) | `src/auth/githubOAuth.js`, `src/routes/authRoutes.js` |
| Sessão, cookie `HttpOnly`, renovação de ID, logout e CSRF | `src/auth/session.js`, `src/middleware/authSession.js`, `src/middleware/csrf.js` |
| Emissão e verificação do JWT local (`HS256`, 15 min) | `src/auth/jwtService.js`, `src/middleware/authJwt.js`, `src/routes/apiRoutes.js` |
| Autorização (decisão única para formulário e API) | `src/authorization/permissions.js`, `src/middleware/authorize.js` |
| Regra de negócio centralizada (Agenda de Monitorias) | `src/services/horarioService.js` |
| Persistência SQLite e restauração da base | `src/db/database.js`, `src/db/accountRepository.js`, `src/db/horarioRepository.js`, `scripts/reset-db.js` |
| Telas (Entrada pública, Painel autenticado e Operação restrita) | `views/home.ejs`, `views/painel.ejs`, `views/novo-horario.ejs`, `views/erro.ejs` |

---

## Pré-requisitos

- **Node.js 18.17+** (recomendado Node.js 20 LTS ou 22 LTS)
- **npm**
- Contas ativas no **GitLab** e no **GitHub**

---

## Configuração dos provedores externos

### 1. GitLab (OIDC)

1. Acesse **GitLab -> Preferences -> Applications** (`https://gitlab.com/-/user_settings/applications`).
2. Clique em **Add new application**.
3. Preencha:
   - **Name:** `Agenda de Monitorias G01 (Local)`
   - **Redirect URI:** `http://localhost:3000/auth/gitlab/callback`
   - **Confidential:** marcado (`true`)
   - **Scopes:** marque **apenas** `openid`, `profile` e `email` (**não** marque `api`, `read_api` nem acesso a repositórios).
4. Salve e copie o **Application ID** (`GITLAB_CLIENT_ID`) e o **Secret** (`GITLAB_CLIENT_SECRET`) para o `.env`.

### 2. GitHub (OAuth App)

1. Acesse **GitHub -> Settings -> Developer settings -> OAuth Apps -> New OAuth App**.
2. Preencha:
   - **Application name:** `Agenda de Monitorias G01 (Local)`
   - **Homepage URL:** `http://localhost:3000`
   - **Authorization callback URL:** `http://localhost:3000/auth/github/callback`
3. Clique em **Register application**, gere um **Client Secret** e copie `GITHUB_CLIENT_ID` e `GITHUB_CLIENT_SECRET` para o `.env`.

### Callbacks e variáveis correspondentes

| Provedor | Callback | Variáveis no `.env` |
| --- | --- | --- |
| GitLab (OIDC) | `http://localhost:3000/auth/gitlab/callback` | `GITLAB_BASE_URL`, `GITLAB_CLIENT_ID`, `GITLAB_CLIENT_SECRET`, `GITLAB_CALLBACK_URL` |
| GitHub (OAuth App) | `http://localhost:3000/auth/github/callback` | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL` |

---

## Instalação e execução

1. Instale as dependências:
```bash
npm install
```

2. Crie o arquivo `.env` a partir do exemplo:
```bash
cp .env.example .env
```
   _(No Windows PowerShell: `Copy-Item .env.example .env`)_

3. Gere dois segredos fortes e distintos para `SESSION_SECRET` e `JWT_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
   Preencha também as credenciais do GitLab e do GitHub no `.env`.

4. Inicialize/restaure a base de demonstração:
```bash
npm run db:reset
```

5. Inicie o servidor:
```bash
npm start
```
   A aplicação ficará disponível em `http://localhost:3000`.

---

## Como preparar os perfis locais (`Estudante` e `Monitor`)

Por padrão, **toda conta autenticada entra com o perfil `Estudante`**. A aplicação nunca confia em perfil enviado pelo cliente e nunca unifica contas pelo e-mail.

### Opção A — Via linha de comando (recomendado após o primeiro login)

1. Entre uma vez com a conta desejada pelo navegador (ela será registrada como `Estudante`).
2. Liste as contas salvas para ver `provider` e `external_id`:
```bash
npm run list-users
```
3. Promova a conta desejada para `monitor`:
```bash
npm run set-role -- gitlab <external_id> monitor
# ou
npm run set-role -- github <id_numerico> monitor
```
   Para retornar para `estudante`:
```bash
npm run set-role -- gitlab <external_id> estudante
```

### Opção B — Via variável de ambiente `.env`

Defina `MONITOR_IDENTITIES` no `.env` usando `provedor:external_id` (separados por vírgula):
```dotenv
MONITOR_IDENTITIES=gitlab:1234567,github:98765432
```

---

## Como restaurar a base de demonstração

Os dados iniciais exigidos para o G01 são:
- **Matemática**, `10/05/2027`, `14:00` às `15:00`, sala `B02`
- **Física**, `11/05/2027`, `08:00` às `09:00`, sala `B04`

Para restaurar os horários para esse estado inicial (preservando os perfis locais):
```bash
npm run db:reset
```

Para apagar também todas as contas locais:
```bash
npm run db:reset:all
```

## Como gerar o ZIP de entrega (`G01-projeto.zip`)

Para gerar automaticamente o pacote sem `node_modules`, `.env` nem arquivos `.sqlite`:
```bash
npm run zip
```

---

## Comandos `curl` para demonstração da API (`POST /api/horarios`)

### 1. Sem credencial (`401 Unauthorized`)
```bash
curl -i -X POST http://localhost:3000/api/horarios \
  -H "Content-Type: application/json" \
  -d '{"disciplina":"Redes","data":"2027-05-12","inicio":"14:00","fim":"15:00","sala":"B02"}'
```

### 2. Com JWT inválido ou expirado (`401 Unauthorized`)
```bash
curl -i -X POST http://localhost:3000/api/horarios \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer token.invalido.aqui" \
  -d '{"disciplina":"Redes","data":"2027-05-12","inicio":"14:00","fim":"15:00","sala":"B02"}'
```

### 3. Apenas com cookie de sessão, sem Bearer (`401 Unauthorized`)
```bash
curl -i -X POST http://localhost:3000/api/horarios \
  -H "Content-Type: application/json" \
  -H "Cookie: agenda.sid=<valor_do_cookie_no_navegador>" \
  -d '{"disciplina":"Redes","data":"2027-05-12","inicio":"14:00","fim":"15:00","sala":"B02"}'
```

### 4. Com JWT válido de `Estudante` (`403 Forbidden`)
```bash
curl -i -X POST http://localhost:3000/api/horarios \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT_ESTUDANTE>" \
  -d '{"disciplina":"Redes","data":"2027-05-12","inicio":"14:00","fim":"15:00","sala":"B02"}'
```

### 5. Com JWT válido de `Monitor` e regra violada (`400 Bad Request`)
```bash
curl -i -X POST http://localhost:3000/api/horarios \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT_MONITOR>" \
  -d '{"disciplina":"Redes","data":"2027-05-12","inicio":"14:00","fim":"13:00","sala":"B02"}'
```

### 6. Com JWT válido de `Monitor` e dados válidos (`201 Created`)
```bash
curl -i -X POST http://localhost:3000/api/horarios \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT_MONITOR>" \
  -d '{"disciplina":"Redes","data":"2027-05-12","inicio":"14:00","fim":"15:00","sala":"B02"}'
```

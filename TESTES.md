# Relatório de Testes — G01 (Agenda de Monitorias)

Este relatório segue o protocolo de testes da especificação do **G01**, adaptado aos **dois provedores obrigatórios utilizados pela equipe**: **GitLab (OIDC)** e **GitHub (OAuth App)**.

> **Observação de segurança:** Nenhuma evidência abaixo contém tokens JWT, `access_token`, `id_token`, cookies de sessão, senhas ou identificadores pessoais reais.
>
> **Nota sobre JWT e logout:** O logout local (`POST /logout`) invalida a sessão no servidor e remove o cookie `agenda.sid`, mas não revoga automaticamente um JWT já emitido (que permanece válido até expirar em 15 minutos).

---

## Contas utilizadas (pseudônimos)

| Pseudônimo | Provedor | Perfil local provisionado |
| --- | --- | --- |
| `conta-gitlab-estudante` | GitLab (OIDC) | `Estudante` (padrão) |
| `conta-gitlab-monitor` | GitLab (OIDC) | `Monitor` (provisionado no servidor) |
| `conta-github-estudante` | GitHub (OAuth 2.0) | `Estudante` (padrão) |
| `conta-github-monitor` | GitHub (OAuth 2.0) | `Monitor` (provisionado no servidor) |

---

## Matriz de execução dos testes

| Teste | Provedor | Perfil | Entrada | Resultado esperado | Resultado observado | Efeito nos dados |
| --- | --- | --- | --- | --- | --- | --- |
| **T01 · Login GitLab** | GitLab (OIDC) | `Estudante` (`conta-gitlab-estudante`) | Login em `/auth/gitlab`, abrir `/painel`, emitir JWT em `POST /api/token`, sair em `POST /logout` e tentar abrir `/painel` novamente | Painel exibe GitLab e perfil Estudante; `POST /api/token` retorna `200` com JWT local (15m); após `POST /logout`, `GET /painel` redireciona `302` para `/?erro=nao_autenticado` | `200` no painel, `200` em `/api/token`, `302` no logout e bloqueio ao reabrir `/painel` | Agenda preservada (2 registros iniciais) |
| **T02 · Login GitHub** | GitHub (OAuth App) | `Monitor` (`conta-github-monitor`) | Login em `/auth/github`, abrir `/painel`, emitir JWT em `POST /api/token`, sair em `POST /logout` e tentar abrir `/painel` novamente | Painel exibe GitHub e perfil Monitor; `POST /api/token` retorna `200` com JWT local (15m); após `POST /logout`, `GET /painel` exige login | `200` no painel, `200` em `/api/token`, `302` no logout e bloqueio ao reabrir `/painel` | Agenda preservada (2 registros iniciais) |
| **T03 · Microsoft (Opcional)** | Microsoft | N/A | Não aplicável (provedor opcional não implementado conforme regra de 2 provedores obrigatórios) | N/A | Não implementado (opcional) | Nenhum |
| **T04a · Entrada negada (sem sessão)** | Nenhum | Não autenticado | Em janela anônima sem sessão: `GET /painel` e `POST /api/token` | `GET /painel` redireciona (`302`) para `/?erro=nao_autenticado`; `POST /api/token` retorna `401` sem emitir token | `302` em `/painel`; `401` (`nao_autenticado`) em `POST /api/token` | Nenhum |
| **T04b · Cancelamento no provedor** | GitLab / GitHub | Não autenticado | Iniciar login e clicar em "Cancelar" na tela de consentimento do provedor | Redireciona para `/?erro=cancelado`, exibe aviso na tela pública e não cria sessão (`GET /painel` continua bloqueado) | Mensagem de cancelamento exibida; acesso a `/painel` continua bloqueado | Nenhum |
| **T05a · Mesmo provedor (Estudante na interface e rota direta)** | GitLab (OIDC) | `Estudante` (`conta-gitlab-estudante`) | Acessar `/painel` (botão de publicar oculto), acessar diretamente `GET /horarios/novo` e tentar `POST /horarios` direto | Servidor recusa com `403 Forbidden` tanto no `GET /horarios/novo` quanto no `POST /horarios` | `403 Forbidden` com mensagem de acesso negado no servidor | Agenda inalterada (permanecem apenas Matemática e Física) |
| **T05b · Mesmo provedor (Monitor na interface)** | GitLab (OIDC) | `Monitor` (`conta-gitlab-monitor`) | Acessar `/horarios/novo` e enviar `Redes`, `2027-05-12`, `14:00` às `15:00`, sala `B02` | `201 Created` com confirmação do novo horário e exibição na tabela do painel | `201 Created`; horário de Redes exibido com `id: 3` | Agenda atualizada (3 registros) |
| **T06a · API sem Bearer** | Nenhum | Não autenticado | `POST /api/horarios` sem cookies e sem cabeçalho `Authorization` | `401 Unauthorized` (`nao_autenticado`) | `401 Unauthorized` | Agenda preservada (2 registros após `db:reset`) |
| **T06b · API com JWT inválido/expirado** | Nenhum | Não autenticado | `POST /api/horarios` com `Authorization: Bearer token.invalido.aqui` (ou JWT expirado / token externo) | `401 Unauthorized` (`token_invalido`) | `401 Unauthorized` | Agenda preservada (2 registros) |
| **T06c · API apenas com cookie de sessão** | GitLab (OIDC) | `Monitor` (`conta-gitlab-monitor`) | `POST /api/horarios` enviando apenas `Cookie: agenda.sid=...`, sem `Authorization: Bearer` | `401 Unauthorized` (cookie de sessão sozinho não libera a API) | `401 Unauthorized` | Agenda preservada (2 registros) |
| **T07a · Permissão na API (JWT Estudante — GitLab)** | GitLab (OIDC) | `Estudante` (`conta-gitlab-estudante`) | `POST /api/horarios` com JWT local emitido para `conta-gitlab-estudante` e payload válido de Redes | `403 Forbidden` (`acesso_negado`) | `403 Forbidden` | Agenda preservada (2 registros) |
| **T07b · Permissão na API (JWT Monitor — GitLab)** | GitLab (OIDC) | `Monitor` (`conta-gitlab-monitor`) | Base restaurada (`npm run db:reset`); `POST /api/horarios` com JWT local de `conta-gitlab-monitor` e payload válido de Redes | `201 Created` com horário de Redes (`id: 3`) | `201 Created` | Agenda ganha horário de Redes (`id: 3`) |
| **T07c · Permissão na API (JWT Estudante — GitHub)** | GitHub (OAuth App) | `Estudante` (`conta-github-estudante`) | Base restaurada (`npm run db:reset`); `POST /api/horarios` com JWT local de `conta-github-estudante` e payload válido de Redes | `403 Forbidden` (`acesso_negado`) | `403 Forbidden` | Agenda preservada (2 registros) |
| **T07d · Permissão na API (JWT Monitor — GitHub)** | GitHub (OAuth App) | `Monitor` (`conta-github-monitor`) | Base restaurada (`npm run db:reset`); `POST /api/horarios` com JWT local de `conta-github-monitor` e payload válido de Redes | `201 Created` com horário de Redes (`id: 3`) | `201 Created` | Agenda ganha horário de Redes (`id: 3`) |
| **T08a · Regra de negócio violada** | GitHub (OAuth App) | `Monitor` (`conta-github-monitor`) | Base restaurada (`npm run db:reset`); `POST /api/horarios` com `{"disciplina":"Redes","data":"2027-05-12","inicio":"14:00","fim":"13:00","sala":"B02"}` | `400 Bad Request` (`regra_negocio_violada`) e agenda preservada | `400 Bad Request` | Agenda preservada (2 registros) |
| **T08b · Persistência após reinício** | GitHub (OAuth App) | `Monitor` (`conta-github-monitor`) | `POST /api/horarios` com payload válido (`14:00` às `15:00`); parar o servidor (`Ctrl+C`), reiniciar (`npm start`) e consultar `/painel` e `GET /api/horarios` | `201 Created` na gravação; após reinício, o horário de Redes (`id: 3`) continua salvo na base SQLite | `201 Created` e registro persistido após reinício do processo Node.js | Agenda mantém os 3 registros (Matemática, Física e Redes) |

---

## Evidências de respostas HTTP (sanitizadas, sem tokens/cookies)

### Recusa sem credencial ou só com cookie (`T06` — HTTP 401)
```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8

{
  "error": "nao_autenticado",
  "message": "Credencial ausente. Envie o JWT da aplicação no cabeçalho Authorization: Bearer <token>. Cookie de sessão não libera a API."
}
```

### Recusa por falta de permissão (`T07` — HTTP 403)
```http
HTTP/1.1 403 Forbidden
Content-Type: application/json; charset=utf-8

{
  "error": "acesso_negado",
  "message": "Identidade confirmada, mas a operação exige perfil local Monitor.",
  "perfil_atual": "estudante",
  "provedor": "gitlab"
}
```

### Recusa por regra de negócio violada (`T08a` — HTTP 400)
```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{
  "error": "regra_negocio_violada",
  "message": "O horário de término precisa ser posterior ao horário de início no mesmo dia."
}
```

### Sucesso na publicação (`T07` / `T08b` — HTTP 201)
```http
HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8

{
  "message": "Horário publicado com sucesso.",
  "horario": {
    "id": 3,
    "disciplina": "Redes",
    "data": "2027-05-12",
    "inicio": "14:00",
    "fim": "15:00",
    "sala": "B02",
    "criado_por_id": 2,
    "criado_em": "2027-05-01T12:00:00.000Z",
    "criado_por_nome": "conta-github-monitor"
  }
}
```

---

## Questão para a demonstração

> **Pergunta:** _Qual evidência distingue a recusa por falta de permissão da recusa por horário de término inválido?_

**Resposta:**
1. **Código de status HTTP e código de erro distintos:**
   - **Falta de permissão:** retorna **HTTP `403 Forbidden`** com `error: "acesso_negado"`.
   - **Horário de término inválido:** retorna **HTTP `400 Bad Request`** com `error: "regra_negocio_violada"`.
2. **Etapa do fluxo em que a recusa acontece (ordem de avaliação no servidor):**
   - Na rota `POST /api/horarios` (e em `POST /horarios`), o servidor verifica primeiro a **autenticação** (`401`), depois a **autorização** (`403`) e só por último a **regra de negócio** (`400`).
   - Assim, se uma conta `Estudante` enviar um horário inválido (`14:00` às `13:00`), o servidor ainda responderá **`403 Forbidden`** — provando que a permissão é avaliada antes da regra do domínio. Já o **`400 Bad Request`** comprova que a identidade foi autenticada e autorizada como `Monitor`, mas os dados enviados violaram a regra de negócio. Em ambos os casos, a base de dados permanece inalterada.

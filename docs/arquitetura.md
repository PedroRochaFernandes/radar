# Arquitetura

O RADAR é um servidor Node.js sem dependências externas que serve uma API JSON e um app web instalável (PWA). O banco é SQLite, embutido no Node. As atualizações chegam ao app em tempo real por Server-Sent Events.

```mermaid
flowchart LR
  subgraph Navegador["App (web/) — celular ou computador"]
    VIEWS["views/<br/>estado → HTML"]
    RUNTIME["app/runtime.js<br/>rota, desenho, dados, tempo real"]
    ACTIONS["app/actions/* + forms.js<br/>o que cada botão e formulário faz"]
    MAP["map.js<br/>Leaflet + OpenStreetMap"]
  end
  subgraph Servidor["Servidor (server/)"]
    APP["app.js<br/>sessão, segurança, estáticos"]
    ROUTES["routes.js<br/>rotas da API"]
    SERVICES["services/<br/>contas, catálogo, reservas,<br/>conversas, casas"]
    HUB["realtime.js<br/>SSE"]
    PAY["payments.js"]
    MAIL["mailer.js"]
  end
  DB[("SQLite<br/>data/radar.db")]
  SHARED["shared/<br/>regras puras"]
  ACTIONS --> RUNTIME
  RUNTIME --> VIEWS
  RUNTIME -- "fetch /api/*" --> APP
  HUB -- "EventSource /api/stream" --> RUNTIME
  APP --> ROUTES --> SERVICES
  SERVICES --> DB
  SERVICES --> HUB
  SERVICES --> PAY
  SERVICES --> MAIL
  SERVICES --> SHARED
  VIEWS --> SHARED
```

## Pastas

| Pasta / arquivo | O que tem |
| --- | --- |
| `shared/` | Regras puras, iguais no servidor e no app: tempo em São Paulo, status do evento, filtros, "% com você", orçamento da reserva, estados da reserva, catálogo de vibes e bairros, números do produto (`rules.js`). |
| `server/index.js` | Sobe tudo: lê a configuração, abre o banco, cria a demonstração num banco vazio, roda as tarefas de minuto em minuto e desliga com calma no Ctrl+C. |
| `server/config.js` | Variáveis de ambiente com padrões para o computador e avisos do que falta em produção. |
| `server/app.js` | Sessão por cookie, proteção contra requisição forjada, limite de tentativas, cabeçalhos de segurança (CSP), log das chamadas, canal de tempo real e arquivos do app. |
| `server/routes.js` | Todas as rotas da API, cada uma chamando um serviço. É o índice do que a API faz. |
| `server/services/context.js` | O que os serviços compartilham: consultas ao banco, conversão de linhas em objetos, validação, avisos e tempo real. |
| `server/services/accounts.js` | Cadastro, entrada, sessão, preferências, nova senha por e-mail, troca de senha e exclusão de conta. |
| `server/services/catalog.js` | Casas, eventos, avaliações públicas, seguir, "vou" e visualizações. |
| `server/services/bookings.js` | Reserva, lotação, pagamento, cancelamento, reembolso e, do lado da casa, confirmação e entrada pelo QR. |
| `server/services/messaging.js` | Conversas, cupom enviado pela casa, avisos no app e avaliações. |
| `server/services/venues.js` | Cadastro da casa, agenda, edição e cancelamento de eventos, promoções, créditos e os dados do painel. |
| `server/services/index.js` | Junta os serviços, monta o `/api/bootstrap` e as tarefas periódicas. |
| `server/db.js` | Abre o SQLite e aplica as migrações numeradas (a v2 trouxe lotação, nova senha e pedidos de crédito). |
| `server/auth.js` | Senhas com scrypt e tokens de sessão (só o hash do token é guardado). |
| `server/payments.js` | Interface de pagamento e o provedor `simulado`. |
| `server/mailer.js` | Interface de e-mail e o provedor `console`. |
| `server/seed.js` | Dados de demonstração com horários relativos a agora. |
| `web/js/state.js` | Estado do app (o que veio de `/api/bootstrap`) e consultas. Não toca no DOM. |
| `web/js/router.js` | Endereços (`#/role/12`) → nome da tela, e quem pode abrir cada uma. |
| `web/js/views/` | Telas: funções que recebem parâmetros da rota e devolvem `{ html, tabs?, title?, mount? }`. Testadas no Node. |
| `web/js/app/runtime.js` | Desenho da tela, painel inferior, dados, tempo real, avisos, compartilhar, baixar arquivo e leitor de QR. |
| `web/js/app/actions/` | O que cada botão (`data-a`) faz, por área: conta, explorar, reserva, painel. |
| `web/js/app/forms.js` | O que cada formulário (`data-f`) envia e o que cada campo com `data-ch` faz ao mudar. |
| `web/js/app/index.js` | Liga tudo à página: delega cliques, envios e digitação e desenha a primeira tela. |
| `web/js/map.js` | Mapa do Explorar e mapa de cadastro da casa. |
| `web/sw.js` | Service worker: instalação, abertura sem internet e toque nos avisos do sistema. |
| `web/css/` | `tokens` (cores), `base`, `app` (moldura), `screens`, `biz` (painel), `polish` (acabamento e computador) e `motion` (menos movimento). |
| `scripts/` | `check.mjs` (sintaxe e imports), `reset.mjs` e `backup.mjs`. |

### Como adicionar uma tela

1. Escreva a função em `web/js/views/` e registre em `views/index.js`.
2. Dê um endereço em `web/js/router.js` (e diga se é só para quem sai, só para a casa ou só logado).
3. Botões com `data-a="nome"` → função em `app/actions/`; formulários com `data-f="nome"` → `app/forms.js`.
4. `npm test` confere que todo `data-a`, `data-f` e `data-ch` tem quem responda.

## Fluxo de uma reserva paga

```mermaid
sequenceDiagram
  participant C as Cliente (app)
  participant API as Servidor
  participant P as Provedor de pagamento
  participant Casa as Painel da casa
  C->>API: POST /api/reservations (oferta, pessoas, chegada, cupom, pix)
  API->>API: valida evento, horário, limite de pessoas, cupom; calcula o orçamento
  API->>P: createCharge(total, pix)
  P-->>API: código Pix + validade
  API-->>C: reserva "aguardando_pagamento" + Pix
  P->>API: pagamento confirmado (webhook; no simulado, POST /payments/:id/simulate)
  API->>API: reserva → "pendente" (mesa/camarote) ou "confirmada"
  API-->>Casa: aviso "Nova reserva" (SSE)
  Casa->>API: POST /venue/reservations/:code/confirm
  API-->>C: aviso "confirmou seu camarote" + QR liberado (SSE)
  Casa->>API: POST /venue/checkin (código lido no QR)
  API-->>C: +50 pontos e cartão fidelidade (SSE)
```

Estados da reserva: `aguardando_pagamento → pendente → confirmada`, com saídas para `cancelada`, `recusada` e `expirada`. As transições permitidas ficam em `shared/booking.js` e são conferidas no servidor.

## Tempo real

Cada pessoa logada abre `GET /api/stream`. Quando algo muda para ela, o servidor manda `{ type: 'refresh', notice? }`. O app busca `/api/bootstrap` de novo e redesenha a tela, preservando rolagem, foco e o que está sendo digitado. Formulários longos (cadastro, novo evento) não são redesenhados no meio do preenchimento. `notice` vira o aviso no topo do app e, com o app em segundo plano e a permissão concedida, um aviso do sistema.

Uma tarefa roda a cada minuto (`service.runJobs`): expira Pix vencidos (de reservas e de créditos), manda o lembrete 2h antes da chegada, uma vez por reserva, e limpa sessões e links de nova senha vencidos.

`GET /api/health` responde `{ ok, time }` (confere o banco) para o monitor da hospedagem.

## Segurança

- Senhas com scrypt (N=16384) e comparação em tempo constante; login de conta inexistente leva o mesmo tempo.
- Sessão em cookie `HttpOnly`, `SameSite=Lax` (e `Secure` com `COOKIE_SECURE=1`); só o hash SHA-256 do token vai para o banco.
- Toda escrita exige o cabeçalho `X-Requested-With: radar`, que um site de terceiros não consegue mandar sem CORS.
- Limite de 10 tentativas de login ou cadastro a cada 10 minutos por IP.
- Corpo JSON até 64 KB; textos cortados no tamanho máximo; todo texto de pessoas é escapado antes de entrar no HTML (há teste para isso).
- Autorização em toda operação da casa: uma casa só vê e mexe nas próprias reservas e conversas, e só escreve para quem falou com ela ou reservou.
- A casa vê de quem reserva só o primeiro nome e a inicial do sobrenome.
- Cabeçalhos: CSP restrita, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` e `Permissions-Policy`.

## Testes

| Arquivo | Cobre |
| --- | --- |
| `tests/shared.test.js` | Fuso e "noite", formatação, status, filtros, horários de chegada, orçamento, cupons, estados e níveis. |
| `tests/api.test.js` | Servidor de verdade com banco em memória e relógio controlado: cadastro, sessão, proteções, reserva com Pix e cupom, confirmação, entrada, avaliação, conversa com cupom, Pix vencido, casa nova, promoção, cancelamentos e lembretes. |
| `tests/api-account-venue.test.js` | Nova senha (link, validade, uso único), troca de senha, exclusão de conta com reembolso, lotação (esgotar, vaga voltando com Pix vencido, piso na edição), edição de evento, créditos e `/api/health`. |
| `tests/views.test.js` | Todas as telas do app e do painel desenhadas com dados reais da API, inclusive cada evento em cada passo da reserva, vagas e esgotado, arquivo .ics e o teste de que todo botão e formulário tem quem responda. |

## Limites desta versão e próximos passos técnicos

- **Banco:** SQLite atende um servidor só. Para várias instâncias, migre para PostgreSQL + PostGIS (as consultas estão concentradas em `server/services/`).
- **Tempo real:** o canal SSE vive na memória do processo. Com mais de uma instância, use um barramento (Redis, Postgres LISTEN/NOTIFY).
- **Avisos com o app fechado:** hoje dependem do navegador aberto. O próximo passo é Web Push com chaves VAPID e um provedor (ou FCM).
- **Mapa:** os tiles vêm do servidor público do OpenStreetMap, que é para uso leve. Em produção, contrate um provedor de tiles.
- **Pagamento e e-mail:** só os provedores `simulado` e `console` estão implementados (veja `docs/lancamento.md`).

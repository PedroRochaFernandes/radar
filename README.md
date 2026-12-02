<p align="center"><img src="web/icons/logo.svg" width="72" alt="RADAR"></p>

<h1 align="center">RADAR</h1>

<p align="center">O radar de rolês de São Paulo: onde ir, o que está rolando agora e avisos na hora certa.<br>Do outro lado, um painel para bares, casas e restaurantes encherem a casa.</p>

---

**Status:** MVP funcional (1.0.0-mvp). App web instalável no celular, painel para estabelecimentos e API com banco de dados, contas e tempo real. Pagamento roda em modo simulado até um provedor ser contratado (veja [docs/lancamento.md](docs/lancamento.md)).

## O que funciona

**Para quem sai**

- Conta com e-mail e senha, interesses (vibes, bairros, orçamento) e cupom de boas-vindas.
- Recuperação de senha por e-mail, troca de nome e senha, e exclusão da conta (com cancelamento e reembolso das reservas futuras).
- Home com "% com você", destaque do que está rolando, promoções relâmpago e coleções.
- Mapa real de São Paulo (OpenStreetMap), com localização do aparelho, busca sem acento e filtros.
- Reserva de lista, ingresso, mesa ou camarote, com cupom, taxa de serviço e pagamento por Pix ou cartão.
- Vagas limitadas por forma de entrar: "Últimas 3 vagas", "Esgotado", e a vaga volta quando um Pix expira.
- Ingresso com QR code de verdade, "Salvar na agenda" (.ics), cancelamento com reembolso até 2h antes e avaliação depois da visita.
- Conversa com a casa e avisos em tempo real, inclusive avisos do sistema com o app em segundo plano.
- Pontos, níveis e cartão fidelidade calculados a partir das entradas registradas.

**Para o estabelecimento**

- Cadastro da casa com o pino no mapa.
- Agenda de eventos com formas de entrar (lista, ingresso, mesa e camarote) e lotação de cada uma.
- Edição do evento: nome, descrição, vibe, etiquetas, preço, lotação e horário (o horário trava quando já há reservas).
- Reservas para confirmar ou recusar, com reembolso automático.
- Entrada pelo QR, lido pela câmera do celular (BarcodeDetector) ou pelo código digitado.
- Conversas com clientes, com envio de cupom.
- Lotação ao vivo, indicadores do dia e visualizações dos últimos 7 dias.
- Compra de créditos por Pix (pacotes de R$ 50, 100 e 200) e promoções pagas com eles (destaque, aviso para seguidores, relâmpago), respeitando o limite de avisos de cada pessoa.
- Resposta pública a avaliações.

## Como rodar

Precisa do [Node.js](https://nodejs.org) 22.13 ou mais novo. Não há dependências para instalar: o servidor usa só o que vem no Node, inclusive o SQLite (`node:sqlite`).

```bash
npm start        # http://localhost:5173
npm test         # testes de regras, API e telas
npm run check    # sintaxe, imports e arquivos do app
npm run reset    # apaga o banco local; o próximo start recria a demonstração
npm run backup   # cópia do banco em data/backups/ (mantém as 14 mais novas)
```

Na primeira vez, o banco é criado em `data/radar.db` com dados de demonstração relativos ao horário atual: sempre há rolê hoje e nos próximos dias.

| Conta de teste | Senha | Papel |
| --- | --- | --- |
| `ana@radar.demo` | `radar-demo` | quem sai |
| `terraco@radar.demo` | `radar-demo` | Terraço Alto (as outras casas usam `<chave>@radar.demo`, ex.: `lilas@radar.demo`) |

Para testar cliente e casa ao mesmo tempo, abra uma janela anônima: cada janela guarda uma sessão.

Para abrir no celular na mesma rede Wi-Fi, use `HOST=0.0.0.0 npm start` e acesse o IP do computador. Câmera, localização e instalação exigem HTTPS fora do `localhost`.

### Variáveis de ambiente

| Variável | Padrão | Para quê |
| --- | --- | --- |
| `PORT` | `5173` | Porta |
| `HOST` | `127.0.0.1` | `0.0.0.0` para aceitar conexões de outros aparelhos |
| `DB_PATH` | `data/radar.db` | Arquivo do banco |
| `RADAR_SEED` | (liga) | `0` para não criar dados de demonstração num banco vazio |
| `PAYMENT_PROVIDER` | `simulado` | Provedor de pagamento |
| `COOKIE_SECURE` | (desliga) | `1` atrás de HTTPS |
| `NODE_ENV` | | `production` liga os avisos de configuração insegura na subida |
| `PUBLIC_URL` | `http://localhost:PORT` | Endereço público, usado nos links dos e-mails |
| `MAILER` | `console` | Envio de e-mail. `console` só escreve no log e, fora de produção, mostra o link de nova senha na própria tela |
| `TRUST_PROXY` | (desliga) | `1` atrás de um proxy (Render, Fly, Nginx) para usar o IP real no limite de tentativas |
| `LOG_REQUESTS` | (liga) | `0` para não registrar cada chamada da API no log |

## Organização

```
server/      API HTTP (routes.js), serviços por área (services/), banco SQLite, sessões, tempo real (SSE), pagamentos, e-mail e configuração
shared/      regras puras usadas pelo servidor e pelo app: tempo em SP, filtros, orçamento da reserva, catálogo
web/         app instalável (PWA): telas (views/), motor do app (app/), mapa, service worker, estilos
tests/       37 testes: regras, API (servidor real com banco em memória) e todas as telas
scripts/     checagem, reset e backup do banco
docs/        escopo do produto, arquitetura e roteiro de lançamento
```

Detalhes em [docs/arquitetura.md](docs/arquitetura.md).

## Regras de negócio

| Regra | Valor |
| --- | --- |
| Taxa de serviço sobre o valor pago antecipado | 8% |
| Cupom | desconta antes da taxa; vale só na casa indicada (ou em qualquer uma, se for do RADAR) |
| Mesa e camarote | sinal do grupo; ficam pendentes até a casa confirmar; recusa devolve o valor |
| Pix | expira em 10 minutos; a reserva expira junto e o cupom volta |
| Cancelamento pelo app | até 2h antes da chegada, com reembolso |
| Entrada pelo QR | abre 2h antes do início do evento |
| Pontos | +30 na confirmação, +50 na entrada, +20 por avaliação |
| Avaliação | só depois de a casa registrar a entrada; uma por visita |
| Avisos de marketing | até 3 por dia, sem som entre 1h e 10h; patrocinados no máximo 1 por dia |
| Promoção relâmpago | 2 horas |
| Casa nova | ganha R$ 50 em créditos para promover |
| Créditos | pacotes de R$ 50, R$ 100 e R$ 200 por Pix; não expiram |
| Link de nova senha | vale 30 minutos e uma vez só; usar encerra as outras sessões |
| Lotação | mesa e camarote contam reservas; lista e ingresso contam pessoas; não pode ficar abaixo do que já foi reservado |

## Documentos

- [Escopo do produto](docs/escopo.md)
- [Arquitetura](docs/arquitetura.md)
- [Roteiro de lançamento](docs/lancamento.md): o que falta para cobrar de verdade e abrir ao público.
- [Histórico de versões](CHANGELOG.md)

O protótipo navegável anterior está na tag `v0.3.0`.

---

Uso interno. Todos os direitos reservados.

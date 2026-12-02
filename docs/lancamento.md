# Roteiro de lançamento

O que já está pronto no código e o que depende de contas, contratos e decisões fora dele para o RADAR abrir ao público.

## Já pronto no código

- [x] Contas com e-mail e senha, sessões seguras e limite de tentativas.
- [x] Catálogo, mapa, filtros, reservas, entrada pelo QR, conversas, avaliações, pontos e fidelidade.
- [x] Painel da casa: cadastro, agenda, confirmação, entrada, conversas, promoções e indicadores.
- [x] Tempo real entre cliente e casa e avisos do navegador.
- [x] App instalável (PWA) com service worker.
- [x] Testes automáticos e CI no GitHub Actions.
- [x] Interface de pagamento pronta para receber um provedor real.
- [x] Recuperação de senha, troca de senha e exclusão de conta (falta só ligar um provedor de e-mail).
- [x] Lotação por forma de entrar, edição de eventos e compra de créditos por Pix no painel.
- [x] Configuração por ambiente com avisos de produção (`NODE_ENV=production`) e `/api/health` para o monitor da hospedagem.
- [x] Backup do banco (`npm run backup`).

## Depende de você (contas e contratos)

- [ ] **Provedor de pagamento (PSP)** com Pix e cartão: Mercado Pago, Pagar.me, Stripe ou outro. Com a conta criada:
  1. implementar `createCharge` e `refund` em `server/payments.js` com a API do provedor;
  2. ligar o webhook `POST /api/payments/webhook/:provider` para chamar `service.markPaid` depois de validar a assinatura do provedor;
  3. no cartão, usar o formulário seguro do próprio provedor (o RADAR não deve receber número de cartão);
  4. subir com `PAYMENT_PROVIDER=<nome>`.
- [ ] **Repasse às casas:** definir prazo e forma (split do PSP ou transferência), e a nota fiscal da taxa de serviço.
- [ ] **Hospedagem com HTTPS:** qualquer serviço que rode Node 22 com disco persistente (Render, Railway, Fly.io, uma VPS). O `Dockerfile` já está no repositório. Use `HOST=0.0.0.0`, `COOKIE_SECURE=1`, `RADAR_SEED=0` e um volume em `/app/data`.
- [ ] **Domínio** (ex.: radar.app) e e-mail de suporte.
- [ ] **E-mail transacional** (recuperação de senha): Resend, SES ou Postmark. A interface está em `server/mailer.js`: implemente `send({ to, subject, text })` para o provedor e suba com `MAILER=<nome>` e `PUBLIC_URL=https://seu-dominio`.
- [ ] **Provedor de tiles do mapa** (MapTiler, Stadia, Mapbox), trocando a URL em `web/js/map.js`.
- [ ] **Termos de Uso e Política de Privacidade** revisados por advogado (LGPD: localização, avisos, dados de reserva compartilhados com a casa).
- [ ] **Marca:** checar disponibilidade de "RADAR" no INPI e nas lojas de apps.

## Próximas funcionalidades recomendadas

- [ ] Web Push com o app fechado (chaves VAPID).
- [ ] Verificação da casa (CNPJ ou MEI) antes de receber pagamentos.
- [ ] Moderação: denúncia de evento errado e de avaliação abusiva.
- [ ] Métricas de produto (eventos de uso) e painel de saúde do servidor.
- [ ] Agendar `npm run backup` todo dia na hospedagem (cron) e copiar a pasta `data/backups/` para fora do servidor.

## Antes de abrir

- [ ] `npm test` e `npm run check` passando.
- [ ] Banco de produção sem dados de demonstração (`RADAR_SEED=0`).
- [ ] Subida sem nenhum aviso de configuração no log (`NODE_ENV=production`).
- [ ] Teste de ponta a ponta no celular: cadastro, reserva paga de verdade com valor baixo, confirmação, entrada pelo QR e reembolso.
- [ ] Beta fechado com as casas dos bairros piloto (meta da fase 1: retenção na semana 4 ≥ 20%).

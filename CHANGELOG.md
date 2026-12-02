# Histórico de versões

## 1.0.0-mvp · 2026-11-29

Saída do protótipo: o RADAR passa a ser um produto com servidor, banco e contas.

- Servidor Node sem dependências, com API JSON, banco SQLite (`node:sqlite`) e migrações.
- Contas com e-mail e senha (scrypt), sessão por cookie seguro e limite de tentativas.
- Reservas gravadas no banco, com estados validados, Pix que expira, cupons de uso único, reembolso e lembrete 2h antes.
- Pagamento atrás de uma interface de provedor; provedor `simulado` incluso.
- Tempo real por Server-Sent Events entre cliente e casa, com avisos do sistema.
- Mapa real de São Paulo com Leaflet e OpenStreetMap, e localização do aparelho.
- Ingresso com QR code de verdade e leitura pela câmera no painel (BarcodeDetector).
- Painel da casa: cadastro com pino no mapa, agenda com formas de entrar, confirmação, entrada, conversas com cupom, promoções com créditos, lotação, indicadores e respostas a avaliações.
- App web instalável (PWA) com service worker.
- Dados de demonstração com horários relativos a agora; contas de teste.
- Recuperação de senha por e-mail (link de 30 minutos, uso único), troca de nome e senha, e exclusão da conta com cancelamento e reembolso das reservas futuras.
- Lotação por forma de entrar, com "Últimas N vagas" e "Esgotado"; a vaga volta quando o Pix expira.
- Painel: edição de eventos, lotação na agenda e compra de créditos por Pix.
- Ingresso: "Salvar na agenda" gera um arquivo .ics com lembrete 2h antes.
- Botão de reserva mostra o preço certo ("a partir de R$ 40", "Grátis" só quando tudo é grátis).
- Nova identidade visual: logo "R" com ondas de radar, preto fosco (#121212), rosa neon (#FF007F) para marca e mapa, verde lima elétrico (#39FF14) para ação, Poppins nos títulos e Inter no texto, mapa em cinza neutro e o slogan "Encontre seus rolês".
- Visual refinado: coluna lateral com a marca no computador, aba ativa destacada, sombras, estados de hover e foco visível, tela de carregamento, senha com botão de mostrar.
- Servidor dividido em `routes.js`, `services/` por área, `config.js` e `mailer.js`; app web dividido em `app/runtime.js`, `app/actions/*`, `app/forms.js` e `app/index.js`.
- `/api/health`, log de cada chamada da API, avisos de configuração em produção e `npm run backup`.
- 37 testes: regras compartilhadas, API de ponta a ponta e todas as telas, inclusive um teste que garante que todo botão e formulário das telas tem quem responda.
- Dockerfile, roteiro de lançamento e arquitetura atualizada.

## 0.3.0 · 2026-11-29

Projeto reorganizado para crescer com segurança.

- Código dividido em camadas: `core`, `data`, `domain`, `ui` e `app`, com CSS separado por área.
- Regras de negócio como funções puras, cobertas por 39 testes com o runner nativo do Node.
- Todas as telas dos dois celulares renderizadas nos testes, inclusive cada evento em cada passo da reserva.
- Valores de reserva calculados em centavos.
- Estados da reserva com transições validadas: não dá para confirmar uma reserva cancelada nem registrar entrada duas vezes.
- Busca sem acento ("eletronica" encontra "Eletrônica").
- Códigos de reserva sem caracteres ambíguos e sem repetição.
- QR do Pix expirado gera um código novo.
- Erros numa ação mostram um aviso em vez de travar a demo.
- Servidor local (`npm start`), checagem de sintaxe e imports (`npm run check`) e CI no GitHub Actions.
- Documentação: README, escopo do produto e arquitetura.

## 0.2.0 · 2026-11-29

- Dois celulares lado a lado: quem sai e o Terraço Alto.
- Boas-vindas, login por celular com código, entrada como visitante e cadastro de interesses.
- Home nova com capas geradas, "% com você", relâmpagos com contagem regressiva e coleções.
- Filtros de vibe, preço, distância e comodidades.
- Reserva de lista, ingresso, mesa e camarote, com cupom, taxa, Pix e cartão de exemplo; ingresso com QR.
- Conversa entre cliente e casa, cupom enviado pelo painel, confirmação de reserva, entrada pelo QR, fidelidade e lotação ao vivo.

## 0.1.0 · 2026-11-29

- Primeira versão: mapa de rolês, agenda, alertas, salvos e um painel simples para o comércio.

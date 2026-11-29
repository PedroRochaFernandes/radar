<p align="center"><img src="assets/logo.svg" width="72" alt="RADAR"></p>

<h1 align="center">RADAR</h1>

<p align="center">O radar de rolês de São Paulo: onde ir, o que está rolando agora e avisos na hora certa.<br>Do outro lado, um painel para bares, casas e restaurantes se promoverem.</p>

---

**Status:** protótipo navegável, v0.3. Roda no navegador, sem backend. Todos os lugares, pessoas, avaliações e valores são fictícios. Nenhum pagamento acontece.

## O que o protótipo mostra

A tela tem dois celulares lado a lado, e o que um faz aparece no outro.

**App de quem sai**

- Cadastro pelo celular com código SMS simulado (código de teste: `4815`), entrada como visitante e escolha de interesses: vibes, bairros, orçamento e dias.
- Home personalizada com "% com você", destaque do que está rolando, promoções relâmpago com contagem regressiva, coleções e "Seus lugares agora", que mostra a lotação informada pela casa.
- Explorar com mapa ilustrativo, lista por dia, busca sem acento e filtros de vibe, preço, distância e comodidades.
- Página do rolê com avaliações, amigos que vão, cupom, cartão fidelidade e perguntas rápidas para a casa.
- Reserva de lista, ingresso, mesa ou camarote, com cupom, taxa de serviço e pagamento por Pix (QR e copia e cola de exemplo) ou cartão de exemplo. No fim sai um ingresso com QR.
- Conversas com as casas, alertas com limite diário e horário de silêncio, perfil com pontos e níveis.

**Painel do estabelecimento (Terraço Alto)**

- Lotação ao vivo, indicadores do dia, gráfico de visualizações e resposta a avaliações.
- Reservas para confirmar ou recusar e registro de entrada pelo QR.
- Conversas com os clientes, com respostas prontas e envio de cupom.
- Promoções pagas com créditos: destaque no mapa, aviso para seguidores e relâmpago.
- Agenda para publicar eventos, que aparecem na hora para quem sai.

## Como rodar

Precisa de [Node.js](https://nodejs.org) 22 ou mais novo. Não há dependências para instalar.

```bash
npm start        # abre um servidor em http://localhost:5173
npm test         # 39 testes de regras de negócio e de telas
npm run check    # sintaxe, imports e arquivos do index.html
```

O `index.html` usa módulos ES, então precisa ser servido por HTTP. Abrir o arquivo direto do disco não funciona.

Em telas com menos de 1260 px de largura aparece um celular por vez, com um botão para trocar entre "Quem sai" e "Comércio".

## Roteiro de demonstração

1. Crie a conta e escolha 3 vibes. A Home muda com elas.
2. Abra o **Rooftop House Session** e reserve um camarote, pagando com Pix.
3. No painel da casa, confirme a reserva e depois registre a entrada.
4. Pergunte "Tem mesa para 4?" e responda pelo painel, mandando um cupom.
5. Compre uma promoção relâmpago e veja o aviso chegar no outro celular.

Os atalhos ao lado dos celulares levam direto a cada parte. "Recomeçar" volta tudo ao estado inicial.

## Organização do código

```
index.html            página da demo (moldura dos dois celulares)
assets/               logo
src/
  core/               tempo simulado e formatação (sem DOM)
  data/               catálogo fictício e o banco em memória
  domain/             regras de negócio puras: eventos, reservas, conversas, números do produto
  state.js            estado da demo: banco, relógio e navegação dos dois celulares
  ui/                 ícones, peças visuais e telas (funções que devolvem HTML)
  app/                DOM, fluxos entre os celulares e ações de cada botão
  styles/             CSS por área
  main.js             liga os eventos do navegador às ações
tests/                testes com o runner nativo do Node
scripts/              servidor local e checagem
docs/                 escopo do produto e arquitetura
```

Os detalhes estão em [docs/arquitetura.md](docs/arquitetura.md).

## Regras de negócio

As regras ficam em `src/domain` e são cobertas por testes.

| Regra | Valor |
| --- | --- |
| Taxa de serviço sobre o valor pago antecipado | 8% |
| Cupom | desconta antes da taxa e vale só no lugar indicado (ou em qualquer um, se for do RADAR) |
| Mesa e camarote | cobram um sinal do grupo e ficam pendentes até a casa confirmar |
| Cancelamento | grátis até 2h antes; não é possível depois da entrada |
| Pontos | +30 por reserva, +50 por entrada, +20 por avaliação |
| Cartão fidelidade | drink por conta da casa na 5ª entrada |
| Avisos | até 3 por dia por pessoa; destaques pagos sempre marcados |
| Promoção relâmpago | dura 2 horas |
| QR do Pix | expira em 10 minutos |

Os valores são calculados em centavos para não acumular erro de arredondamento.

## Documentos

- [Escopo do produto](docs/escopo.md): visão, públicos, funcionalidades, modelo de negócio, MVP, roadmap, métricas e riscos.
- [Arquitetura do protótipo](docs/arquitetura.md): camadas, fluxo de uma ação e como adicionar telas.
- [Histórico de versões](CHANGELOG.md).

## Publicar o protótipo como site

O repositório é privado. No plano gratuito do GitHub, o GitHub Pages só publica repositórios públicos. Para ter um link do protótipo:

- deixe o repositório público e ative Pages em *Settings → Pages*, com a branch `main` e a pasta `/ (root)`; ou
- use um plano pago do GitHub; ou
- rode localmente com `npm start`.

## Próximos passos

- Validar preços e funcionalidades com 20 a 30 estabelecimentos dos bairros piloto.
- Backend real: API, PostgreSQL com PostGIS para busca por distância e notificações via Firebase Cloud Messaging.
- App nativo (React Native ou Flutter) e painel web.
- Pagamentos reais com um provedor que suporte Pix e cartão.
- Política de privacidade e consentimentos de localização e avisos, conforme a LGPD.
- Checar se a marca RADAR está disponível no INPI e nas lojas de apps.

---

Uso interno. Todos os direitos reservados.

# Arquitetura do protótipo

O protótipo é HTML, CSS e JavaScript puro, com módulos ES e nenhuma dependência. As telas são funções que devolvem HTML em texto. Uma ação muda o estado e redesenha o celular afetado.

## Camadas

```mermaid
flowchart TB
  MAIN["main.js<br/>eventos do navegador"] --> ACT["app/actions.js<br/>o que cada botão faz"]
  ACT --> FLOW["app/flows.js<br/>fluxos entre os dois celulares"]
  ACT --> DOM["app/dom.js<br/>render, avisos, toasts"]
  FLOW --> DOM
  DOM --> VIEWS["ui/views/*<br/>telas: estado → HTML"]
  VIEWS --> PIECES["ui/pieces.js, ui/icons.js"]
  VIEWS --> STATE["state.js<br/>banco, relógio, navegação"]
  FLOW --> STATE
  FLOW --> DOMAIN["domain/*<br/>regras puras"]
  STATE --> DOMAIN
  STATE --> DATA["data/*<br/>catálogo e banco em memória"]
  DOMAIN --> CORE["core/*<br/>tempo e formatação"]
```

As setas indicam quem importa quem. As regras de negócio (`domain`) e a base (`core`) não conhecem DOM nem estado global, por isso são testadas isoladamente. As telas (`ui/views`) também não tocam o DOM: leem o estado e devolvem texto, e são renderizadas nos testes.

| Pasta | Responsabilidade | Toca o DOM? | Testado em |
| --- | --- | --- | --- |
| `core` | Relógio simulado, horários, dinheiro, escape de HTML | Não | `core.test.js` |
| `data` | Catálogo fictício e `createDb()` | Não | `chat-and-seed.test.js` |
| `domain` | Status de evento, filtros, "% com você", orçamento de reserva, estados da reserva, respostas automáticas, números do produto | Não | `events`, `booking`, `chat-and-seed` |
| `state.js` | Banco atual, relógio, navegação dos celulares, atalhos de consulta | Não | indiretamente, em `views.test.js` |
| `ui` | Telas e peças visuais | Não | `views.test.js` |
| `app` | Render, avisos, fluxos e ações | Sim | no navegador |

## Tempo simulado

A demo é numa sexta-feira que começa às 21h40 e anda em tempo real. Horários de eventos ficam em minutos desde a meia-noite de sexta: `1320` é 22h, e valores acima de `1440` são a madrugada de sábado. Os testes usam `fixedClock()` para congelar o tempo.

## Dois celulares, um estado

`ctx.phones.u` é o celular de quem sai e `ctx.phones.b` é o do estabelecimento. Cada um guarda:

- `route`: tela fora das abas (boas-vindas, login, cadastro) ou `app`;
- `tab`: aba atual;
- `stack`: telas abertas por cima das abas (rolê, reserva, conversa, ingresso);
- campos de tela, como filtros, rascunho de mensagem e rolagem.

Os dois celulares leem o mesmo banco (`ctx.db`). Quando uma ação de um lado muda algo que o outro mostra, `flows.js` redesenha os dois e manda um aviso para o outro lado. Exemplo de reserva de camarote:

```mermaid
sequenceDiagram
  participant U as Quem sai
  participant F as flows.js
  participant DB as ctx.db
  participant B as Terraço Alto
  U->>F: pix-ok
  F->>DB: buildReservation() → status "pendente"
  F->>U: tela "Pedido enviado!"
  F->>B: aviso "Nova reserva" + badge em Reservas
  B->>F: r-ok
  F->>DB: canTransition(pendente → confirmada)
  F->>U: aviso "Terraço Alto confirmou seu camarote"
  Note over U: QR liberado no ingresso
```

Quando o painel da casa não está visível (telas estreitas mostram um celular por vez), as casas respondem mensagens e confirmam reservas sozinhas depois de alguns segundos, para a demo não travar.

## Render

`dom.render(p)` troca o HTML da tela do celular e preserva rolagem, foco e posição do cursor. Assim uma mensagem que chega do outro lado não atrapalha quem está digitando. A busca do Explorar usa `refreshMap()` para atualizar só o mapa e a lista.

Contagens regressivas usam `data-cd` com o instante final em segundos. `dom.tick()` atualiza esses textos a cada segundo sem redesenhar telas.

## Convenções de marcação

| Atributo | Para quê | Onde é tratado |
| --- | --- | --- |
| `data-a="nome"` | Botão que dispara a ação `nome` | `ACTIONS` em `app/actions.js` |
| `data-f="nome"` | Formulário enviado | `FORMS` |
| `data-ch="nome"` | Campo que reage a `change` (rádios, selects, interruptores) | `CHANGES` |
| `id="u-..."` / `id="b-..."` | Campos digitáveis do celular de quem sai / da casa | `handleInput()` |
| `data-sk="chave"` | Área rolável cuja rolagem deve ser preservada | `render()` |

Todo texto que vem de pessoas (nome, mensagem, recado) passa por `esc()` antes de entrar no HTML. Há um teste para isso.

## Como adicionar uma tela

1. Crie a função em `src/ui/views/`, recebendo o celular `p` (e o item da pilha, se for tela empilhada) e devolvendo HTML.
2. Registre em `src/ui/views/index.js`: rota, aba ou tipo de pilha.
3. Abra a tela com `nav(p, { t: 'tipo', ... })` numa ação em `app/actions.js`.
4. Acrescente a tela ao `tests/views.test.js`.

## Como adicionar uma regra de negócio

Escreva a regra como função pura em `src/domain/`, recebendo tudo por parâmetro, e teste em `tests/`. Números que podem mudar (taxas, limites, pontos) ficam em `src/domain/rules.js` ou no topo do módulo.

## Limitações conhecidas

- Não há persistência: recarregar a página volta tudo ao início.
- O mapa é um desenho ilustrativo, sem coordenadas reais.
- Login, SMS, Pix, cartão e push são simulados.
- O protótipo pressupõe uma única pessoa usando o app e uma única casa logada no painel.

# Histórico de versões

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

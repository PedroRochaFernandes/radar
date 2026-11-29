# RADAR: escopo do projeto

RADAR é um app que mapeia os rolês de São Paulo: onde ir, o que rola hoje e alertas no momento certo. Do outro lado, oferece um painel para bares, casas e restaurantes se promoverem.

## Visão e proposta de valor

O RADAR responde em segundos a pergunta "pra onde eu vou hoje?" em São Paulo. Também dá ao comércio um canal direto com quem está decidindo onde sair.

**O problema.** A programação de SP está espalhada em Instagram, sites de ingresso, grupos de WhatsApp e boca a boca. Quem quer sair perde tempo e acaba nos mesmos lugares. Quem tem um bar ou uma casa pequena depende do algoritmo das redes sociais para ser visto.

**A solução.** Um mapa vivo da cidade com os lugares de rolê, a programação de cada um e alertas personalizados. Do outro lado, um painel em que o estabelecimento cadastra sua agenda e compra destaque.

**Diferenciais**

- Foco no agora: "rolando hoje", "começa em 1 hora", "perto de mim".
- Curadoria local por bairro e por vibe: samba, eletrônica, boteco, LGBTQIA+, rolê de graça.
- Alertas que chegam antes do evento, não depois.
- Entrada barata para o pequeno comércio, sem depender de anúncio em rede social.

## Públicos

Os dois lados se alimentam: quanto mais gente procura rolê, mais o comércio quer estar no RADAR, e vice-versa.

| Persona | Quem é | O que quer | Como o RADAR resolve |
| --- | --- | --- | --- |
| Rolezeiro decidido | 20 a 35 anos, sai toda semana | Novidade, não repetir lugar | Mapa "rolando hoje", filtros por vibe, alertas de estreia |
| Rolezeiro de última hora | Decide na sexta às 21h | Algo perto, agora | "Perto de mim" e "começa em até 2h" |
| Turista ou recém-chegado | Não conhece os bairros | Saber onde é seguro e bom | Guias por bairro, selo de curadoria |
| Grupo de amigos | 3 a 8 pessoas combinando | Decidir junto | Lista compartilhada e votação rápida |
| Dono de bar ou casa pequena | Agenda semanal, pouco orçamento | Encher a casa em dia fraco | Agenda grátis e destaque barato por horário |
| Casa de show ou produtora | Eventos com ingresso | Vender ingresso, lotar | Destaque, link de venda, alertas para quem segue |
| Restaurante ou café | Movimento estável | Ser descoberto no bairro | Perfil completo, promoções de horário |

## Funcionalidades para quem quer sair

O centro do app é o mapa: abrir o RADAR e ver, em até 3 toques, um lugar para ir agora.

1. **Mapa do radar**: lugares no mapa com cor por categoria e pulso em quem tem evento agora; camadas "agora", "hoje" e "fim de semana"; agrupamento por bairro.
2. **Programação**: lista em ordem de horário com preço, atração e distância; filtros "começa em até 2h", "de graça" e "aberto até tarde".
3. **Filtros e busca**: vibe, faixa de preço, bairro, distância, acessibilidade, pet friendly, LGBTQIA+ friendly; busca por lugar, artista ou festa.
4. **Perfil do lugar**: fotos, endereço, horário, cardápio, agenda futura, como chegar, selo "verificado".
5. **Social leve**: seguir lugares, artistas e festas; salvar e compartilhar; "Vou" com contagem pública.
6. **Sinal ao vivo** (fase 2): lotação e fila informadas pela casa e por usuários; avaliações curtas depois do rolê.

## Mecanismos de aviso

O aviso é o que traz a pessoa de volta. Cada alerta precisa ser relevante, chegar no horário certo e respeitar um limite diário para não virar spam.

| Gatilho | Exemplo | Canal | Quando dispara |
| --- | --- | --- | --- |
| Lugar ou artista seguido anuncia evento | "O Bar X confirmou samba sábado" | Push | Na publicação |
| Lembrete de evento marcado com "Vou" | "Começa em 2h, a 1,8 km" | Push | 2h antes (configurável) |
| Alerta por região e vibe | "Samba de graça hoje em Pinheiros" | Push | Horário escolhido (ex.: 18h) |
| Perto de mim agora | "3 rolês começando perto de você" | Push com localização (opt-in) | Sexta e sábado à noite |
| Resumo da semana | "Seu fim de semana no RADAR" | E-mail ou WhatsApp | Quinta à tarde |
| Promoção relâmpago de comércio | "Chopp em dobro até 21h no Bar Y" | Push patrocinado | Janela comprada pela casa |
| Ingresso acabando ou virada de lote | "Últimos ingressos" | Push | Informado pela produtora |

**Regras de controle**

- Até 3 pushes por dia e 1 patrocinado por dia por pessoa.
- Horário de silêncio configurável (padrão: 1h às 10h).
- Cada tipo de alerta liga e desliga separadamente.
- Conteúdo patrocinado sempre identificado como "Destaque".
- Consentimento explícito para localização e WhatsApp (LGPD).

## Funcionalidades para o comércio

O estabelecimento entra de graça com perfil e agenda. Paga para aparecer mais e para mandar alertas.

1. **Cadastro e verificação**: reivindicar um perfil existente ou criar um novo (CNPJ ou MEI, validação por telefone ou Instagram); vários usuários por casa.
2. **Gestão do perfil**: fotos, horários, cardápio, faixa de preço, vibes e acessibilidade.
3. **Agenda**: eventos únicos ou recorrentes, link de ingresso externo ou lista na porta, importação de agenda.
4. **Promoção**: destaque no mapa por bairro e horário, push patrocinado, promoção relâmpago, cupom para medir quem veio pelo RADAR.
5. **Métricas**: visualizações, cliques em "como chegar", "Vou", seguidores, cupons usados; comparação com a média do bairro.
6. **Pagamento**: plano mensal e créditos avulsos por Pix e cartão, com nota fiscal automática.

## Fontes de dados e curadoria

O RADAR só funciona se a programação estiver certa. O plano é começar com curadoria manual em poucos bairros e passar para o próprio comércio alimentando os dados.

| Fonte | O que traz | Papel |
| --- | --- | --- |
| Curadoria interna | Lugares e eventos dos bairros piloto | Base inicial (fases 0 e 1) |
| Estabelecimentos no painel | Agenda oficial e promoções | Fonte principal a partir da fase 2 |
| Parcerias com plataformas de ingresso | Eventos com ingresso, preço, lote | Volume de eventos maiores |
| Agendas públicas (Prefeitura, SESC, centros culturais) | Eventos gratuitos e culturais | Cobertura de rolê de graça |
| Base de lugares (Google Places ou OpenStreetMap) | Endereço, coordenadas, horário | Esqueleto do mapa |
| Usuários | Sugestões, lotação, correções | Atualização rápida, com moderação |

**Qualidade:** evento sem confirmação em 7 dias perde destaque; denúncias de "fechou" ou "não rolou" passam por moderação; dados de redes sociais só com autorização e dentro dos termos de cada plataforma.

## Modelo de negócio

O app é grátis para quem sai. A receita vem do comércio, em modelo freemium. Os valores são hipóteses a validar com 20 a 30 estabelecimentos antes do lançamento.

| Plano | Preço (hipótese) | Inclui |
| --- | --- | --- |
| Grátis | R$ 0 | Perfil verificado, agenda ilimitada, métricas básicas |
| Radar Pro | R$ 99 a 149/mês | Destaque semanal no bairro, 4 pushes para seguidores por mês, cupons, métricas completas |
| Radar Max | R$ 299 a 499/mês | Destaque diário, pushes por raio e vibe, vários usuários, relatório mensal |
| Créditos avulsos | a partir de R$ 20 | Destaque por janela de horário ou push relâmpago |

**Outras receitas (fase 3 em diante):** taxa de serviço sobre reservas pagas (8% no protótipo), comissão por ingresso vendido via parceiros, patrocínio de marcas em listas temáticas e pacote para redes com várias unidades.

## MVP

O MVP cobre 5 bairros piloto (Pinheiros, Vila Madalena, Centro, Baixo Augusta e Barra Funda), com cerca de 300 lugares curados. Ele precisa provar duas coisas: que as pessoas voltam pelo alerta e que o comércio mantém a agenda sozinho.

| Área | Entra no MVP | Fica para depois |
| --- | --- | --- |
| Mapa e agenda | Mapa, "hoje" e "fim de semana", filtros por vibe, preço e bairro | Lotação informada por usuários |
| Perfil do lugar | Fotos, horário, agenda, como chegar | Cardápio integrado |
| Social | Seguir, salvar, "Vou", compartilhar | Listas em grupo, votação, feed de amigos |
| Avisos | Push de seguidos, lembrete de "Vou", alerta por bairro e vibe | WhatsApp, "perto de mim" por geolocalização |
| Comércio | Reivindicar perfil, agenda única e recorrente, métricas básicas | Importação de agenda, vários usuários |
| Reservas | Lista e ingresso com Pix, confirmação de mesa pela casa | Camarote com consumação, divisão de pagamento |
| Monetização | Destaque pago no bairro (venda assistida, Pix) | Planos self-service, push patrocinado |
| Plataforma | App iOS e Android, painel web | Site público com SEO por bairro e evento |

## Arquitetura do produto

```mermaid
flowchart TB
  subgraph Front["Front-ends"]
    APP["App RADAR<br/>iOS e Android"]
    PAINEL["Painel do comércio<br/>web"]
    ADMIN["Curadoria e admin<br/>web"]
  end
  subgraph API["Backend RADAR · API única"]
    LUG["Lugares e eventos"]
    SOC["Usuários e social"]
    ALE["Motor de alertas"]
    BUS["Busca e mapa"]
    PRO["Promoções e cobrança"]
    MET["Métricas"]
  end
  subgraph EXT["Dados e integrações"]
    DB[("PostgreSQL + PostGIS")]
    PUSH["Push e mensagens<br/>Firebase, e-mail"]
    MAPS["Mapas e lugares<br/>Google Places ou OSM"]
    PARC["Parceiros<br/>ingressos e pagamentos"]
  end
  APP --> API
  PAINEL --> API
  ADMIN --> API
  API --> DB
  API --> PUSH
  API --> MAPS
  API --> PARC
```

App, painel e curadoria falam com uma única API. O motor de alertas é a peça central: cruza seguidores, região, vibe e horário, respeitando os limites diários.

## Roadmap

Da descoberta ao lançamento aberto em SP são cerca de 7 meses. Cada fase só começa quando a anterior bate sua meta.

```mermaid
flowchart LR
  F0["Fase 0 · 4 semanas<br/>Descoberta<br/>entrevistas, curadoria de 5 bairros, protótipo"]
  F1["Fase 1 · 12 semanas<br/>MVP<br/>app e painel, 300 lugares, beta fechado"]
  F2["Fase 2 · 3 meses<br/>Lançamento SP<br/>app aberto, destaque e push pagos, mais bairros"]
  F3["Fase 3 · contínuo<br/>Escala<br/>SP inteira, lotação ao vivo, outras capitais"]
  F0 -->|"20 estabelecimentos querem entrar"| F1
  F1 -->|"retenção na semana 4 ≥ 20%"| F2
  F2 -->|"50 estabelecimentos pagantes"| F3
```

O protótipo deste repositório pertence à fase 0.

## Métricas de sucesso

A métrica principal são os **rolês iniciados por semana**: cliques em "como chegar" ou "Vou" seguidos de entrada pelo QR ou uso de cupom.

| Métrica | Meta no fim do piloto (hipótese) |
| --- | --- |
| Usuários ativos por semana | 10 mil |
| Retenção na semana 4 | ≥ 25% |
| Abertura de push | ≥ 8% |
| Estabelecimentos com agenda atualizada nos últimos 14 dias | ≥ 60% dos verificados |
| Estabelecimentos pagantes | 50 |
| Eventos errados ou desatualizados reportados | < 3% |

## Riscos

| Risco | Mitigação |
| --- | --- |
| Programação desatualizada derruba a confiança | Curadoria nos bairros piloto, expiração automática, denúncia com 1 toque |
| Ovo e galinha (sem usuário, o comércio não entra) | Começar grátis para o comércio e com conteúdo curado; concentrar em poucos bairros |
| Excesso de push leva à desinstalação | Limites diários, preferências por tipo, medir desligamentos por tipo |
| Destaque pago parece anúncio enganoso | Rótulo "Destaque" sempre visível; destaque não esconde resultados orgânicos |
| LGPD e localização | Opt-in claro, localização sem histórico, política de privacidade |
| Concorrência de Instagram e apps de ingresso | Foco no "agora" e no pequeno comércio, que essas plataformas atendem mal |

## Perguntas em aberto

- [ ] A marca "RADAR" está disponível no INPI e nas lojas de apps?
- [ ] Lançar só o app ou app e site com SEO desde o início?
- [ ] Preços dos planos: validar com 20 a 30 estabelecimentos.
- [ ] Quais plataformas de ingresso abrem API ou acordo de dados?
- [ ] Tamanho e perfil do time inicial (mobile, backend, curadoria, vendas).
- [ ] Orçamento e prazo disponíveis para o MVP.

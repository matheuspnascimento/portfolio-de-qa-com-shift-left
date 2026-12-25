# 03 — Estratégia de testes

## O que shift-left significa aqui
Shift-left é antecipar atividades de qualidade no ciclo, não só "automatizar cedo". Neste projeto:

1. **Requisitos testáveis primeiro.** Os critérios (`CAxx.y`) resolvem ambiguidades antes do código. Exemplo: "bloqueia na 3ª falha" não diz qual status a 3ª tentativa recebe; CA02.3 diz.
2. **Contratos antes da implementação.** `openapi.yaml` e os `data-testid` foram definidos antes da aplicação, o que permitiu escrever as suítes de API, Cypress e Playwright em paralelo a ela.
3. **Testar na camada mais baixa capaz de detectar a falha.** Um erro de arredondamento deve quebrar um teste unitário em milissegundos, não um E2E.
4. **Pipeline em camadas.** Lint e unitários bloqueiam API e UI, que bloqueiam E2E.

## O que cada camada testa

| Camada | Ferramenta | Responsabilidade | Não testa |
|---|---|---|---|
| Unitária | Vitest | Regras puras: limites, tabelas de decisão, transições | HTTP, tela |
| Contrato | Vitest + supertest + ajv | Respostas aderentes ao OpenAPI | Jornadas |
| API | Java + RestAssured | Regras observáveis por HTTP, autorização, efeitos colaterais, concorrência | Tela |
| UI isolada | Cypress | Estados difíceis de provocar com servidor real: carregando, 5xx, queda de rede | Integração real |
| E2E | Playwright | Jornadas críticas integradas, multiusuário, acessibilidade, XSS | Cada variação de regra |

### Por que Cypress **e** Playwright?
Num produto real, manter as duas ferramentas costuma ser custo desnecessário; o normal é escolher uma. Aqui ambas existem para demonstrar domínio, com papéis distintos para não duplicar cobertura. Playwright ficou com o E2E por suportar nativamente vários contextos de navegador no mesmo teste (disputa de estoque entre dois usuários) e WebKit.

## Técnicas de projeto de teste

| Técnica | Onde |
|---|---|
| Partição de equivalência | Cadastro (CA01.x), cupons (CA05.x) |
| Valor-limite | Nome 2/3/60/61; quantidade 0/1/10/11; frete 19999/20000; cupom 9999/10000 |
| Tabela de decisão | Cupom × validade × subtotal |
| Transição de estados | Pedido (CA08.1): transições válidas e inválidas |
| Teste de mutação | Mede se os testes unitários detectam defeitos, não só se executam linhas |

## Riscos e prioridade

| Risco | Impacto | Resposta |
|---|---|---|
| Cobrar valor errado | Alto | Unitários com limites + API + conferência na tela |
| Vender sem estoque | Alto | Concorrência na API + dois navegadores no E2E |
| Ver pedido de outro usuário | Alto | API + E2E |
| Stub do Cypress divergir da API | Médio | Fixtures validadas contra o OpenAPI + um smoke sem stub |
| Testes intermitentes | Médio | Massa própria por teste, sem espera fixa, trace na nova tentativa |

## Regressão
- **PR:** estática, unitários, mutação, API completa, Cypress completo e E2E `@smoke`.
- **main:** o mesmo, com E2E completo em Chromium desktop e mobile.
- **Noturna:** E2E completo também em Firefox e WebKit.

Os testes ignoram ordem e não compartilham dados: cada um cria usuário e produto próprios.

## Fora do escopo
Carga, segurança aprofundada (pentest), persistência em banco e gateway de pagamento real. O armazenamento é em memória, então a atomicidade testada vale para um único processo Node; com banco e várias instâncias, exigiria transação e novos testes.

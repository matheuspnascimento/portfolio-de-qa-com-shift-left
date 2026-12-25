# Portfólio de QA com shift-left

[![CI](https://github.com/matheuspnascimento/portfolio-de-qa-com-shift-left/actions/workflows/ci.yml/badge.svg)](https://github.com/matheuspnascimento/portfolio-de-qa-com-shift-left/actions/workflows/ci.yml)

Fluxo completo de qualidade sobre a **LojaQA**, uma loja virtual fictícia com frontend e API: dos requisitos testáveis à pipeline, com testes unitários, de contrato, de API, de interface e ponta a ponta.

![Catálogo da LojaQA](docs/img/catalogo.png)

## Suítes

| Camada | Ferramenta | Pasta | Testes |
|---|---|---|---|
| Unitários e contrato OpenAPI | Vitest, supertest, ajv | `app/test` | 220 |
| Mutação das regras de negócio | Stryker | `app` | mínimo exigido: 80% |
| API | Java 21, RestAssured, JUnit 5 | `tests/api-restassured` | 135 |
| Interface com API simulada | Cypress | `tests/cypress-ui` | 55 |
| Ponta a ponta e acessibilidade | Playwright (JavaScript), axe | `tests/playwright-e2e` | 33 por navegador |

## Shift-left na prática

1. [Requisitos](docs/01-requisitos.md) com critérios de aceite numerados, escritos antes do código.
2. [Contrato de API](app/openapi.yaml) e [contrato de interface](docs/02-contrato-ui.md), também antes do código. As suítes de API, Cypress e Playwright foram escritas a partir deles, em paralelo à aplicação.
3. [Estratégia de testes](docs/03-estrategia-de-testes.md): o que cada camada testa, o que não testa e por quê.
4. [Matriz de rastreabilidade](docs/04-matriz-rastreabilidade.md) gerada dos títulos dos testes. A pipeline falha se um critério ficar sem teste.

### Defeitos encontrados pelos testes

| Teste | Defeito | Correção |
|---|---|---|
| Playwright + axe `[CA09.1]` | O nome acessível do botão de compra não correspondia ao texto visível (WCAG 2.5.3) | `aria-label` passou a começar pelo texto visível |
| Cypress `[CA03.2]`, `[CA03.3]` | A tela de catálogo fazia duas requisições idênticas a `GET /products` | As categorias passaram a vir da própria listagem |
| Playwright + axe `[CA09.1]`, intermitente | Ao ser reabilitado, o botão passava 150 ms com contraste insuficiente por causa de uma transição de cor | Transição de cor removida; teste repetido 8 vezes para confirmar |

Em todos os casos a correção foi no produto, sem afrouxar o teste.

## Relatório de testes

[`docs/relatorio-de-testes.html`](docs/relatorio-de-testes.html) explica como cada etapa foi feita e traz métricas, mapa de cobertura por critério, defeitos e a lista de testes. O GitHub mostra só o código do HTML: baixe o arquivo e abra no navegador. Para gerar de novo, rode as suítes e depois `npm run report`.

## Como executar

Requisitos: Node 22+, Java 21 e Maven 3.9+.

```bash
npm run setup                 # dependências
npm start                     # aplicação em http://localhost:3000

npx --prefix tests/playwright-e2e playwright install chromium   # só na primeira vez
npm run test:regression       # lint, unitários, API, Cypress e Playwright
npm run test:smoke            # conjunto crítico de API e E2E
npm run test:mutation
npm run matrix                # atualiza a matriz de rastreabilidade
```

Cada suíte também roda sozinha: `test:unit`, `test:api`, `test:cypress` e `test:e2e`. O servidor de teste sobe e desce automaticamente.

## Pipeline

```
estática + rastreabilidade ─┬─▶ API ─────┬─▶ E2E ─▶ portão de qualidade
unitários + contrato ───────┴─▶ Cypress ─┘
          └─▶ mutação
```

- **Pull request:** tudo, com o E2E reduzido a `@smoke`.
- **Push na `main`:** tudo, com a regressão E2E em Chromium desktop e mobile.
- **Noturna (dias úteis):** E2E em Chromium, Chrome mobile, Firefox e WebKit.

## Agentes

O projeto foi construído com apoio de agentes de IA no Claude Code. As definições estão em [`.claude/agents`](.claude/agents): um orquestrador escolhe a camada e delega a autores especializados (unitário, API, Cypress e Playwright) e a um executor que só roda e relata.

```bash
claude --agent qa-orquestrador
```

## Limites conhecidos

- Os dados ficam em memória: reiniciar o servidor apaga tudo.
- O pagamento é simulado, e as credenciais nos testes são fictícias, da instância local descartável.
- Carga e testes de invasão estão fora do escopo.

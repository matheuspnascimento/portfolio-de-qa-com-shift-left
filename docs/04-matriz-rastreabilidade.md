# 04 — Matriz de rastreabilidade

> Gerada por `npm run matrix`. Não edite à mão; a pipeline falha se estiver desatualizada.
> Indica que existe teste **associado** ao critério, não que ele passou. O resultado está nos relatórios da pipeline.

Critérios com teste: **39 de 39**

| ID | Critério | Unitário/contrato | API (RestAssured) | UI (Cypress) | E2E (Playwright) |
|---|---|---|---|---|---|
| CA01.1 | `name` (após trim) tem de 3 a 60 caracteres | `validation.test.js` | `CadastroTest.java` | `autenticacao.cy.js` | — |
| CA01.2 | `email` tem formato válido, é normalizado (trim + minúsculas) e é único; duplicado → `409 EMAIL_TAKEN` | `api.test.js`<br>`validation.test.js` | `CadastroTest.java` | `autenticacao.cy.js` | `autenticacao.spec.js` |
| CA01.3 | `password` tem de 8 a 64 caracteres, com ao menos uma letra e um dígito | `validation.test.js` | `CadastroTest.java` | — | — |
| CA01.4 | Dados inválidos → `400 VALIDATION_ERROR` com `details[]` contendo **todos** os campos com erro | `account-lock.test.js`<br>`api.test.js`<br>`validation.test.js` | `CadastroTest.java` | `autenticacao.cy.js` | `autenticacao.spec.js` |
| CA01.5 | A senha nunca aparece em nenhuma resposta (nem o hash) | `api.test.js` | `CadastroTest.java` | — | — |
| CA02.1 | Credenciais corretas → `200` com token | `api.test.js`<br>`validation.test.js` | `AutenticacaoTest.java` | `autenticacao.cy.js` | `autenticacao.spec.js` |
| CA02.2 | E-mail inexistente e senha errada retornam a **mesma** resposta `401 INVALID_CREDENTIALS` | `api.test.js` | `AutenticacaoTest.java` | — | `autenticacao.spec.js` |
| CA02.3 | A 3ª falha consecutiva bloqueia a conta. As três falhas respondem 401; a partir da 4ª tentativa → `423 ACCOUNT_LOCKED`, mesmo com a senha correta | `account-lock.test.js`<br>`api.test.js` | `AutenticacaoTest.java` | — | `autenticacao.spec.js` |
| CA02.4 | Login bem-sucedido antes da 3ª falha zera o contador | `account-lock.test.js`<br>`api.test.js` | `AutenticacaoTest.java` | — | — |
| CA02.5 | Rotas protegidas sem token ou com token inválido → `401 UNAUTHENTICATED` | `api.test.js` | `AutenticacaoTest.java` | `autenticacao.cy.js`<br>`catalogo.cy.js` | `autenticacao.spec.js` |
| CA02.6 | Após logout o token deixa de valer | `api.test.js` | `AutenticacaoTest.java` | `autenticacao.cy.js` | `autenticacao.spec.js` |
| CA03.1 | A listagem é pública | `api.test.js`<br>`validation.test.js` | `CatalogoTest.java` | `catalogo.cy.js` | — |
| CA03.2 | `q` filtra por nome, sem diferenciar maiúsculas nem acentos | `api.test.js`<br>`validation.test.js` | `CatalogoTest.java` | `catalogo.cy.js` | `catalogo.spec.js` |
| CA03.3 | `category` filtra por igualdade exata; `q` e `category` se combinam com E | `validation.test.js` | `CatalogoTest.java` | `catalogo.cy.js` | — |
| CA03.4 | Nenhum resultado → `200` com lista vazia; a tela mostra estado vazio | `api.test.js` | `CatalogoTest.java` | `catalogo.cy.js` | `catalogo.spec.js` |
| CA03.5 | Produto inexistente → `404 PRODUCT_NOT_FOUND` | `api.test.js` | `CatalogoTest.java` | — | — |
| CA04.1 | Quantidade por item: inteiro de 1 a 10; fora disso → `400 VALIDATION_ERROR` | `api.test.js`<br>`cart-order.test.js` | `CarrinhoTest.java` | `carrinho.cy.js`<br>`catalogo.cy.js` | — |
| CA04.2 | Adicionar produto já presente **soma** as quantidades; se a soma passar de 10 → `400 VALIDATION_ERROR` e o carrinho não muda | `api.test.js`<br>`cart-order.test.js` | `CarrinhoTest.java` | — | `carrinho.spec.js` |
| CA04.3 | Quantidade acima do estoque → `409 INSUFFICIENT_STOCK` e o carrinho não muda. A regra 1–10 é avaliada antes do estoque | `api.test.js`<br>`cart-order.test.js`<br>`validation.test.js` | `CarrinhoTest.java` | `catalogo.cy.js` | `catalogo.spec.js` |
| CA04.4 | O carrinho é individual por usuário | `api.test.js` | `CarrinhoTest.java` | `carrinho.cy.js` | — |
| CA04.5 | Alterar ou remover item que não está no carrinho → `404 ITEM_NOT_FOUND` | `api.test.js`<br>`cart-order.test.js` | `CarrinhoTest.java` | `carrinho.cy.js` | — |
| CA05.1 | Código sem distinção de maiúsculas, com trim; desconhecido → `404 COUPON_NOT_FOUND` | `coupons-money.test.js` | `CupomFreteTest.java` | `carrinho.cy.js` | `carrinho.spec.js` |
| CA05.2 | Expirado → `422 COUPON_EXPIRED` | `api.test.js`<br>`coupons-money.test.js` | `CupomFreteTest.java` | — | — |
| CA05.3 | Subtotal abaixo do mínimo ao aplicar → `422 COUPON_MIN_NOT_REACHED` | `api.test.js`<br>`coupons-money.test.js` | `CupomFreteTest.java` | — | — |
| CA05.4 | Só um cupom por carrinho; aplicar outro substitui | `api.test.js` | `CupomFreteTest.java` | `carrinho.cy.js` | `carrinho.spec.js` |
| CA05.5 | Se o subtotal cair abaixo do mínimo depois de aplicado, o cupom sai automaticamente do carrinho | `api.test.js`<br>`cart-order.test.js`<br>`coupons-money.test.js` | `CupomFreteTest.java` | — | `carrinho.spec.js` |
| CA06.1 | `subtotal − desconto ≥ 20000` → frete 0; caso contrário, 2000 | `cart-order.test.js`<br>`coupons-money.test.js` | `CupomFreteTest.java` | `carrinho.cy.js` | `carrinho.spec.js` |
| CA06.2 | `total = subtotal − desconto + frete` | `cart-order.test.js`<br>`coupons-money.test.js`<br>`format.test.js` | `CupomFreteTest.java` | `carrinho.cy.js` | — |
| CA06.3 | Carrinho vazio → todos os valores são 0 | `cart-order.test.js`<br>`coupons-money.test.js` | `CupomFreteTest.java` | `carrinho.cy.js` | — |
| CA07.1 | Finalizar cria pedido `CREATED` com cópia de itens e valores, baixa o estoque e esvazia o carrinho (inclusive o cupom) | `api.test.js`<br>`cart-order.test.js` | `PedidoTest.java` | `carrinho.cy.js`<br>`jornada-real.cy.js`<br>`pedidos.cy.js` | `jornada.spec.js` |
| CA07.2 | Carrinho vazio → `422 EMPTY_CART` | `api.test.js`<br>`cart-order.test.js` | `PedidoTest.java` | — | — |
| CA07.3 | Se o estoque deixou de ser suficiente → `409 INSUFFICIENT_STOCK`; nada é alterado (atomicidade) | `api.test.js`<br>`cart-order.test.js` | `PedidoTest.java` | `carrinho.cy.js` | `pedidos.spec.js` |
| CA07.4 | Pedido de outro usuário ou inexistente → `404 ORDER_NOT_FOUND` (não revela existência) | `api.test.js` | `CicloDeVidaTest.java`<br>`PedidoTest.java` | — | `pedidos.spec.js` |
| CA08.1 | Qualquer transição fora do diagrama → `409 INVALID_TRANSITION` | `api.test.js`<br>`cart-order.test.js`<br>`format.test.js` | `CicloDeVidaTest.java` | `pedidos.cy.js` | — |
| CA08.2 | Cancelar devolve os itens ao estoque | `api.test.js` | `CicloDeVidaTest.java` | — | `pedidos.spec.js` |
| CA08.3 | `pay` e `cancel`: dono do pedido. `ship`: somente administrador; usuário comum → `403 FORBIDDEN` | `api.test.js`<br>`cart-order.test.js` | `CicloDeVidaTest.java` | `pedidos.cy.js` | `pedidos.spec.js` |
| CA09.1 | Nenhuma violação de acessibilidade WCAG 2.1 A/AA de impacto *serious* ou *critical* (axe) nas telas | — | — | — | `acessibilidade.spec.js` |
| CA09.2 | Falha da API (5xx ou rede) mostra mensagem amigável; a tela não quebra | `api.test.js` | — | `carrinho.cy.js`<br>`catalogo.cy.js`<br>`pedidos.cy.js` | — |
| CA09.3 | Conteúdo dinâmico é escapado (sem XSS) | `api.test.js` | — | `catalogo.cy.js` | `seguranca.spec.js` |

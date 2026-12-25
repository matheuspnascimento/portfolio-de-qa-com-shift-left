# 02 — Contrato de testabilidade da interface

Seletores combinados **antes** da implementação: o time de testes automatiza sem esperar a tela ficar pronta.
Todo seletor é um atributo `data-testid`. SPA com rotas por hash.

| Rota | Elementos |
|---|---|
| global | `nav-products`, `nav-cart`, `cart-count` (soma das quantidades), `nav-orders`, `nav-login` (só deslogado), `user-name` e `logout` (só logado), `toast` (sucesso, `role=status`), `error-message` (erro, `role=alert`; removido do DOM ou oculto quando não há erro) |
| `#/register` | `register-name`, `register-email`, `register-password`, `register-submit`, `field-error-name`, `field-error-email`, `field-error-password` |
| `#/login` | `login-email`, `login-password`, `login-submit`, `go-register` |
| `#/products` (padrão) | `search-input`, `category-select` (opção vazia = todas), `search-submit`, `loading`, `empty-state`, `product-card` (com `data-product-id`), e dentro do card: `product-name`, `product-price`, `product-stock`, `add-to-cart` (desabilitado se estoque 0) |
| `#/cart` | `cart-empty`, `cart-item` (com `data-product-id`), dentro: `item-name`, `item-quantity` (input number; salva no `change`), `item-total`, `item-remove`; `coupon-input`, `coupon-apply`, `coupon-applied` (código), `coupon-remove`; `subtotal`, `discount`, `shipping`, `total`; `checkout` |
| `#/orders` | `orders-empty`, `order-row` (com `data-order-id`), dentro: `order-status`, `order-total`, `order-pay` (só CREATED), `order-cancel` (só CREATED ou PAID) |

Comportamentos:
- Cadastro com sucesso autentica e vai para `#/products`. Login também.
- Rota protegida (`#/cart`, `#/orders`) ou "adicionar" sem login → `#/login`.
- Finalizar com sucesso → `#/orders`, com toast `Pedido realizado com sucesso`.
- Adicionar ao carrinho → toast `Produto adicionado ao carrinho`.
- `order-status` exibe: `Criado`, `Pago`, `Enviado`, `Cancelado`.
- `error-message` exibe `error.message` da API; em 5xx ou falha de rede exibe `Não foi possível concluir a operação. Tente novamente.`
- Os formulários usam `novalidate`; quem valida é a API, e a tela distribui `details[]` nos `field-error-*`.
- `#/login` com bloqueio mostra a mensagem do 423.
- O token fica em `sessionStorage` na chave `lojaqa.token`; o nome em `lojaqa.userName`. Um 401 em rota protegida limpa ambos e leva a `#/login`.
- Todo campo tem `<label>` associado. Idioma da página: `pt-BR`.

## Esclarecimentos
Ambiguidades que os testes, escritos em paralelo à aplicação, revelaram. Decisões:
- As opções de `category-select` vêm das categorias distintas dos produtos devolvidos por `GET /products`.
- `subtotal`, `shipping` e `total` contêm só o valor (`R$ 20,00`), sem rótulo. `discount` pode ter um sinal de menos antes.
- `cart-count` mostra `0` com o carrinho vazio.
- `error-message` é limpo ao mudar de rota.
- `#/cart` e `#/orders` recarregam os dados ao entrar na rota.
- O nome acessível de um botão começa pelo texto visível (WCAG 2.5.3).

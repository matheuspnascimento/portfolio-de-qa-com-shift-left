import emptyCart from '../../fixtures/cart-empty.json';
import fullCart from '../../fixtures/cart.json';
import couponCart from '../../fixtures/cart-coupon.json';
import smallCart from '../../fixtures/cart-small.json';
import orders from '../../fixtures/orders.json';
import session from '../../fixtures/session.json';
import errors from '../../fixtures/errors.json';
import { api, GENERIC_ERROR, blockUnstubbedApi, stubError, stubGet, stubMutation, stubStateful } from '../../support/api.js';
import { expectError, expectHash, expectHidden } from '../../support/asserts.js';

const item = (id) => cy.get(`[data-testid="cart-item"][data-product-id="${id}"]`);

const expectAmounts = (amounts) => {
  Object.entries(amounts).forEach(([testId, text]) => {
    cy.getByTestId(testId).should('contain.text', text);
  });
};

const openCart = (initial) => {
  const state = stubStateful('/cart', initial, 'getCart');
  cy.loginByStorage('/#/cart');
  cy.wait('@getCart');
  return state;
};

describe('Carrinho (API simulada)', () => {
  beforeEach(() => blockUnstubbedApi());

  it('[CA06.3] mostra o carrinho vazio', () => {
    openCart(emptyCart);

    cy.getByTestId('cart-empty').should('be.visible');
    cy.getByTestId('cart-item').should('not.exist');
  });

  it('[CA06.2] exibe itens e totais em formato pt-BR', () => {
    openCart(fullCart);

    cy.getByTestId('cart-item').should('have.length', 2);
    item('p1').within(() => {
      cy.getByTestId('item-name').should('contain.text', 'Notebook Pro');
      cy.getByTestId('item-quantity').should('have.value', '2');
      cy.getByTestId('item-total').should('contain.text', 'R$ 2.469,12');
    });
    expectAmounts({
      subtotal: 'R$ 2.528,82',
      discount: 'R$ 0,00',
      shipping: 'R$ 0,00',
      total: 'R$ 2.528,82',
    });
  });

  it('[CA06.1] exibe o frete de R$ 20,00 abaixo do limite', () => {
    openCart(smallCart);

    expectAmounts({ subtotal: 'R$ 19,90', shipping: 'R$ 20,00', total: 'R$ 39,90' });
  });

  it('[CA04.4] mostra no contador a soma das quantidades do usuário autenticado', () => {
    openCart(fullCart);

    cy.getByTestId('cart-count').should('have.text', '5');
    cy.get('@getCart').its('request.headers.authorization').should('eq', `Bearer ${session.token}`);
  });

  it('[CA04.1] salva a quantidade no change, como número', () => {
    const cart = openCart(smallCart);
    const next = {
      ...smallCart,
      items: [{ ...smallCart.items[0], quantity: 3, totalCents: 5970 }],
      subtotalCents: 5970,
      totalCents: 7970,
    };
    stubMutation('PUT', '/cart/items/p2', { state: cart, next }, 'updateItem');

    item('p2').find('[data-testid="item-quantity"]').clear();
    item('p2').find('[data-testid="item-quantity"]').type('3');
    item('p2').find('[data-testid="item-quantity"]').blur();

    cy.wait('@updateItem').its('request.body').should('deep.equal', { quantity: 3 });
    item('p2').find('[data-testid="item-total"]').should('contain.text', 'R$ 59,70');
    cy.getByTestId('cart-count').should('have.text', '3');
  });

  [
    { id: 'CA04.1', value: '11', error: errors.quantityLimit },
    { id: 'CA04.3', value: '9', error: errors.insufficientStock },
  ].forEach(({ id, value, error }) => {
    it(`[${id}] mostra o erro ${error.statusCode} ao alterar a quantidade para ${value}`, () => {
      openCart(smallCart);
      stubError('PUT', '/cart/items/p2', error, 'updateItem');

      item('p2').find('[data-testid="item-quantity"]').clear();
      item('p2').find('[data-testid="item-quantity"]').type(value);
      item('p2').find('[data-testid="item-quantity"]').blur();

      cy.wait('@updateItem');
      expectError(error.body.error.message);
    });
  });

  it('[CA04.5] remove o item e mostra o carrinho vazio', () => {
    const cart = openCart(smallCart);
    stubMutation('DELETE', '/cart/items/p2', { state: cart, next: emptyCart }, 'removeItem');

    item('p2').find('[data-testid="item-remove"]').click();

    cy.wait('@removeItem');
    cy.getByTestId('cart-empty').should('be.visible');
    cy.getByTestId('cart-item').should('not.exist');
  });

  it('[CA05.1] aplica o cupom enviando o código e atualiza os totais', () => {
    const cart = openCart(fullCart);
    stubMutation('POST', '/cart/coupon', { state: cart, next: couponCart }, 'applyCoupon');

    cy.getByTestId('coupon-input').type('QA10');
    cy.getByTestId('coupon-apply').click();

    cy.wait('@applyCoupon').its('request.body').should('deep.equal', { code: 'QA10' });
    cy.getByTestId('coupon-applied').should('contain.text', 'QA10');
    expectAmounts({ discount: 'R$ 252,88', total: 'R$ 2.275,94' });
  });

  it('[CA05.4] remove o cupom aplicado e restaura os totais', () => {
    const cart = openCart(couponCart);
    stubMutation('DELETE', '/cart/coupon', { state: cart, next: fullCart }, 'removeCoupon');

    cy.getByTestId('coupon-remove').click();

    cy.wait('@removeCoupon');
    expectHidden('coupon-applied');
    expectAmounts({ discount: 'R$ 0,00', total: 'R$ 2.528,82' });
  });

  [
    { id: 'CA05.1', code: 'NAOEXISTE', error: errors.couponNotFound },
    { id: 'CA05.2', code: 'NATAL2020', error: errors.couponExpired },
    { id: 'CA05.3', code: 'QA10', error: errors.couponMinimum },
  ].forEach(({ id, code, error }) => {
    it(`[${id}] mostra o erro ${error.statusCode} do cupom ${code}`, () => {
      openCart(smallCart);
      stubError('POST', '/cart/coupon', error, 'applyCoupon');

      cy.getByTestId('coupon-input').type(code);
      cy.getByTestId('coupon-apply').click();

      cy.wait('@applyCoupon');
      expectError(error.body.error.message);
      expectHidden('coupon-applied');
    });
  });

  it('[CA07.1] finaliza o pedido, vai para a lista e mostra o toast', () => {
    const cart = openCart(fullCart);
    stubGet('/orders', [orders[0]], 'getOrders');
    stubMutation('POST', '/orders', { state: cart, next: emptyCart, statusCode: 201, body: orders[0] }, 'checkout');

    cy.getByTestId('checkout').click();

    cy.wait('@checkout').its('request.headers.authorization').should('eq', `Bearer ${session.token}`);
    expectHash('#/orders');
    cy.getByTestId('toast').should('contain.text', 'Pedido realizado com sucesso');
    cy.getByTestId('order-row').should('have.length', 1);
  });

  it('[CA07.3] mostra o 409 ao finalizar sem estoque e mantém os itens', () => {
    openCart(fullCart);
    stubError('POST', '/orders', errors.insufficientStock, 'checkout');

    cy.getByTestId('checkout').click();

    cy.wait('@checkout');
    expectError(errors.insufficientStock.body.error.message);
    expectHash('#/cart');
    cy.getByTestId('cart-item').should('have.length', 2);
  });

  [
    { kind: 'erro 500', response: errors.internal },
    { kind: 'falha de rede', response: { forceNetworkError: true } },
  ].forEach(({ kind, response }) => {
    it(`[CA09.2] mostra mensagem amigável ao abrir o carrinho com ${kind}`, () => {
      cy.intercept(api('GET', '/cart'), response).as('getCart');

      cy.loginByStorage('/#/cart');

      cy.wait('@getCart');
      expectError(GENERIC_ERROR);
      cy.getByTestId('nav-products').should('be.visible');
    });

    it(`[CA09.2] mantém o carrinho na tela quando finalizar dá ${kind}`, () => {
      openCart(fullCart);
      cy.intercept(api('POST', '/orders'), response).as('checkout');

      cy.getByTestId('checkout').click();

      cy.wait('@checkout');
      expectError(GENERIC_ERROR);
      cy.getByTestId('cart-item').should('have.length', 2);
    });
  });
});

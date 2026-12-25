import emptyCart from '../../fixtures/cart-empty.json';
import orders from '../../fixtures/orders.json';
import session from '../../fixtures/session.json';
import errors from '../../fixtures/errors.json';
import { api, GENERIC_ERROR, blockUnstubbedApi, stubError, stubGet, stubMutation, stubStateful } from '../../support/api.js';
import { expectError, expectHidden } from '../../support/asserts.js';

const row = (id) => cy.get(`[data-testid="order-row"][data-order-id="${id}"]`);
const byStatus = (status) => orders.find((order) => order.status === status);

const matrix = [
  { id: 'CA08.1', status: 'CREATED', label: 'Criado', total: 'R$ 2.528,82', visible: ['order-pay', 'order-cancel'], hidden: [] },
  { id: 'CA08.3', status: 'PAID', label: 'Pago', total: 'R$ 39,90', visible: ['order-cancel'], hidden: ['order-pay'] },
  { id: 'CA08.1', status: 'SHIPPED', label: 'Enviado', total: 'R$ 1.234,56', visible: [], hidden: ['order-pay', 'order-cancel'] },
  { id: 'CA08.1', status: 'CANCELLED', label: 'Cancelado', total: 'R$ 59,80', visible: [], hidden: ['order-pay', 'order-cancel'] },
];

describe('Pedidos (API simulada)', () => {
  beforeEach(() => {
    blockUnstubbedApi();
    stubGet('/cart', emptyCart, 'getCart');
  });

  it('[CA07.1] mostra o estado vazio sem pedidos', () => {
    stubGet('/orders', [], 'getOrders');

    cy.loginByStorage('/#/orders');

    cy.wait('@getOrders').its('request.headers.authorization').should('eq', `Bearer ${session.token}`);
    cy.getByTestId('orders-empty').should('be.visible');
    cy.getByTestId('order-row').should('not.exist');
  });

  matrix.forEach(({ id, status, label, total, visible, hidden }) => {
    it(`[${id}] pedido ${status} exibe "${label}" e apenas as ações permitidas`, () => {
      const order = byStatus(status);
      stubGet('/orders', orders, 'getOrders');

      cy.loginByStorage('/#/orders');

      row(order.id).within(() => {
        cy.getByTestId('order-status').should('have.text', label);
        cy.getByTestId('order-total').should('contain.text', total);
        visible.forEach((testId) => cy.getByTestId(testId).should('be.visible'));
        hidden.forEach((testId) => expectHidden(testId));
      });
    });
  });

  [
    { action: 'pay', button: 'order-pay', status: 'PAID', label: 'Pago' },
    { action: 'cancel', button: 'order-cancel', status: 'CANCELLED', label: 'Cancelado' },
  ].forEach(({ action, button, status, label }) => {
    it(`[CA08.3] ${action} chama a rota da ação com o token e atualiza o status`, () => {
      const created = byStatus('CREATED');
      const updated = { ...created, status };
      const list = stubStateful('/orders', [created], 'getOrders');
      stubMutation('POST', `/orders/${created.id}/${action}`, { state: list, next: [updated], body: updated }, 'action');
      cy.loginByStorage('/#/orders');

      row(created.id).find(`[data-testid="${button}"]`).click();

      cy.wait('@action').its('request.headers.authorization').should('eq', `Bearer ${session.token}`);
      row(created.id).find('[data-testid="order-status"]').should('have.text', label);
    });
  });

  it('[CA08.1] mostra a mensagem do 409 para transição inválida', () => {
    stubGet('/orders', [byStatus('CREATED')], 'getOrders');
    stubError('POST', '/orders/o1/pay', errors.invalidTransition, 'pay');
    cy.loginByStorage('/#/orders');

    row('o1').find('[data-testid="order-pay"]').click();

    cy.wait('@pay');
    expectError(errors.invalidTransition.body.error.message);
  });

  [
    { kind: 'erro 500', response: errors.internal },
    { kind: 'falha de rede', response: { forceNetworkError: true } },
  ].forEach(({ kind, response }) => {
    it(`[CA09.2] mostra mensagem amigável na lista de pedidos com ${kind}`, () => {
      cy.intercept(api('GET', '/orders'), response).as('getOrders');

      cy.loginByStorage('/#/orders');

      cy.wait('@getOrders');
      expectError(GENERIC_ERROR);
      cy.getByTestId('nav-products').should('be.visible');
    });
  });
});

// Sem stubs: detecta divergência entre os stubs dos specs isolados e a API real.
// Requer a aplicação no ar com ENABLE_TEST_SUPPORT=true.
describe('Smoke contra a API real', () => {
  it('[CA07.1] cadastra, encontra um produto e adiciona ao carrinho', () => {
    const run = `${Date.now()}-${Cypress._.random(1e6)}`;
    const productName = `Smoke Cypress ${run}`;

    cy.request('POST', '/api/test-support/products', { name: productName, priceCents: 123456, stock: 3 })
      .its('status')
      .should('eq', 201);

    cy.visit('/#/register');
    cy.getByTestId('register-name').type('Smoke Cypress');
    cy.getByTestId('register-email').type(`smoke-${run}@example.com`);
    cy.getByTestId('register-password').type('senha1234');
    cy.getByTestId('register-submit').click();
    cy.location('hash').should('eq', '#/products');

    cy.getByTestId('search-input').type(productName);
    cy.getByTestId('search-submit').click();
    cy.getByTestId('product-card').should('have.length', 1).and('contain.text', productName);
    cy.getByTestId('add-to-cart').click();

    cy.getByTestId('toast').should('contain.text', 'Produto adicionado ao carrinho');
    cy.getByTestId('cart-count').should('have.text', '1');
    cy.getByTestId('nav-cart').click();
    cy.getByTestId('item-name').should('contain.text', productName);
    cy.getByTestId('total').should('contain.text', 'R$ 1.234,56');
  });
});

import products from '../../fixtures/products.json';
import xssProducts from '../../fixtures/products-xss.json';
import emptyCart from '../../fixtures/cart-empty.json';
import smallCart from '../../fixtures/cart-small.json';
import session from '../../fixtures/session.json';
import errors from '../../fixtures/errors.json';
import { api, blockUnstubbedApi, stubError, stubGet, stubMutation, stubStateful } from '../../support/api.js';
import { expectError, expectHash, expectHidden } from '../../support/asserts.js';

const card = (id) => cy.get(`[data-testid="product-card"][data-product-id="${id}"]`);

describe('Catálogo (API simulada)', () => {
  beforeEach(() => {
    blockUnstubbedApi();
    stubGet('/cart', emptyCart, 'getCart');
  });

  it('[CA03.1] mostra o indicador de carregamento até a resposta chegar', () => {
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    cy.intercept(api('GET', '/products'), async (req) => {
      await gate;
      req.reply({ statusCode: 200, body: products });
    }).as('getProducts');

    cy.visit('/#/products');

    cy.getByTestId('loading').should('be.visible');
    cy.getByTestId('product-card').should('not.exist');
    cy.then(() => release());
    cy.wait('@getProducts');
    cy.getByTestId('product-card').should('have.length', products.length);
    expectHidden('loading');
  });

  it('[CA03.1] lista os produtos sem exigir login, com preço em formato pt-BR', () => {
    stubGet('/products', products, 'getProducts');

    cy.visit('/#/products');

    cy.getByTestId('product-card').should('have.length', products.length);
    card('p1').within(() => {
      cy.getByTestId('product-name').should('contain.text', 'Notebook Pro');
      cy.getByTestId('product-price').should('contain.text', 'R$ 1.234,56');
      cy.getByTestId('product-stock').should('contain.text', '5');
    });
  });

  it('[CA04.3] desabilita "adicionar" para produto sem estoque', () => {
    stubGet('/products', products, 'getProducts');

    cy.visit('/#/products');

    card('p3').find('[data-testid="add-to-cart"]').should('be.disabled');
    card('p1').find('[data-testid="add-to-cart"]').should('be.enabled');
  });

  it('[CA03.4] mostra estado vazio quando a lista vem vazia', () => {
    stubGet('/products', [], 'getProducts');

    cy.visit('/#/products');

    cy.wait('@getProducts');
    cy.getByTestId('empty-state').should('be.visible');
    cy.getByTestId('product-card').should('not.exist');
    expectHidden('error-message');
  });

  it('[CA03.2] envia o termo digitado no parâmetro q, codificado', () => {
    stubGet('/products', products, 'getProducts');
    cy.visit('/#/products');
    cy.wait('@getProducts');

    cy.getByTestId('search-input').type('café & cia');
    cy.getByTestId('search-submit').click();

    cy.wait('@getProducts').then(({ request }) => {
      const params = new URL(request.url).searchParams;
      expect(params.get('q')).to.eq('café & cia');
      expect(params.get('category') ?? '').to.eq('');
    });
  });

  it('[CA03.3] combina q e category na mesma busca', () => {
    stubGet('/products', products, 'getProducts');
    cy.visit('/#/products');
    cy.wait('@getProducts');

    // O contrato não define de onde vêm as categorias: usa a primeira opção não vazia.
    cy.getByTestId('category-select')
      .find('option')
      .eq(1)
      .invoke('val')
      .then((category) => {
        cy.getByTestId('search-input').type('note');
        cy.getByTestId('category-select').select(category);
        cy.getByTestId('search-submit').click();

        cy.wait('@getProducts').then(({ request }) => {
          const params = new URL(request.url).searchParams;
          expect(params.get('q')).to.eq('note');
          expect(params.get('category')).to.eq(category);
        });
      });
  });

  [
    { kind: 'erro 500', response: errors.internal },
    { kind: 'falha de rede', response: { forceNetworkError: true } },
  ].forEach(({ kind, response }) => {
    it(`[CA09.2] mostra mensagem amigável na listagem com ${kind}`, () => {
      cy.intercept(api('GET', '/products'), response).as('getProducts');

      cy.visit('/#/products');

      cy.wait('@getProducts');
      expectError('Não foi possível concluir a operação. Tente novamente.');
      cy.getByTestId('error-message').should('not.contain.text', errors.internal.body.error.message);
      cy.getByTestId('search-input').should('be.visible');
      expectHidden('loading');
    });
  });

  it('[CA09.3] exibe nome de produto com HTML como texto, sem executar', () => {
    stubGet('/products', xssProducts, 'getProducts');

    cy.visit('/#/products');

    cy.getByTestId('product-name').should('have.text', xssProducts[0].name);
    cy.getByTestId('product-name').find('img').should('not.exist');
    cy.window().its('__xss').should('be.undefined');
  });

  it('[CA02.5] leva ao login quem tenta adicionar sem sessão', () => {
    stubGet('/products', products, 'getProducts');
    cy.visit('/#/products');

    card('p1').find('[data-testid="add-to-cart"]').click();

    expectHash('#/login');
  });

  it('[CA04.1] adiciona uma unidade com o token, mostra toast e atualiza o contador', () => {
    stubGet('/products', products, 'getProducts');
    const cart = stubStateful('/cart', emptyCart, 'getCartState');
    stubMutation('POST', '/cart/items', { state: cart, next: smallCart }, 'addItem');
    cy.loginByStorage('/#/products');

    card('p2').find('[data-testid="add-to-cart"]').click();

    cy.wait('@addItem').then(({ request }) => {
      expect(request.body).to.deep.equal({ productId: 'p2', quantity: 1 });
      expect(request.headers.authorization).to.eq(`Bearer ${session.token}`);
    });
    cy.getByTestId('toast').should('be.visible').and('contain.text', 'Produto adicionado ao carrinho');
    cy.getByTestId('cart-count').should('have.text', '1');
  });

  [
    { id: 'CA04.3', error: errors.insufficientStock, shown: errors.insufficientStock.body.error.message },
    { id: 'CA04.2', error: errors.quantityLimit, shown: errors.quantityLimit.body.error.message },
    { id: 'CA09.2', error: errors.internal, shown: 'Não foi possível concluir a operação. Tente novamente.' },
  ].forEach(({ id, error, shown }) => {
    it(`[${id}] mostra o erro ${error.statusCode} ao adicionar e mantém o contador`, () => {
      stubGet('/products', products, 'getProducts');
      stubGet('/cart', smallCart, 'getCartSmall');
      stubError('POST', '/cart/items', error, 'addItem');
      cy.loginByStorage('/#/products');
      cy.getByTestId('cart-count').should('have.text', '1');

      card('p2').find('[data-testid="add-to-cart"]').click();

      cy.wait('@addItem');
      expectError(shown);
      cy.getByTestId('cart-count').should('have.text', '1');
    });
  });
});

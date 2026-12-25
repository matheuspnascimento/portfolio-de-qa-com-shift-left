import errors from '../../fixtures/errors.json';
import session from '../../fixtures/session.json';
import emptyCart from '../../fixtures/cart-empty.json';
import products from '../../fixtures/products.json';
import { api, blockUnstubbedApi, stubError, stubGet } from '../../support/api.js';
import { expectError, expectHash, expectHidden, expectLoggedOut } from '../../support/asserts.js';

const fillRegister = ({ name, email, password }) => {
  cy.getByTestId('register-name').type(name);
  cy.getByTestId('register-email').type(email);
  cy.getByTestId('register-password').type(password);
  cy.getByTestId('register-submit').click();
};

const fillLogin = (email, password) => {
  cy.getByTestId('login-email').type(email);
  cy.getByTestId('login-password').type(password);
  cy.getByTestId('login-submit').click();
};

const expectLoggedIn = () => {
  expectHash('#/products');
  cy.getByTestId('user-name').should('contain.text', session.user.name);
  cy.window().its('sessionStorage').invoke('getItem', 'lojaqa.token').should('eq', session.token);
};

describe('Cadastro (API simulada)', () => {
  const newUser = { name: 'Maria Teste', email: 'maria@example.com', password: 'senha1234' };

  beforeEach(() => {
    blockUnstubbedApi();
    stubGet('/products', products, 'getProducts');
    stubGet('/cart', emptyCart, 'getCart');
    cy.visit('/#/register');
  });

  it('[CA01.1] envia os dados digitados e autentica o usuário criado', () => {
    cy.intercept(api('POST', '/users'), { statusCode: 201, body: session }).as('register');

    fillRegister(newUser);

    cy.wait('@register').its('request.body').should('deep.equal', newUser);
    expectLoggedIn();
  });

  it('[CA01.4] distribui cada item de details[] no erro do respectivo campo', () => {
    stubError('POST', '/users', errors.validation, 'register');

    fillRegister({ name: 'ab', email: 'invalido', password: '123' });

    cy.wait('@register');
    errors.validation.body.error.details.forEach(({ field, message }) => {
      cy.getByTestId(`field-error-${field}`).should('be.visible').and('contain.text', message);
    });
    expectHash('#/register');
  });

  it('[CA01.2] mostra a mensagem do 409 para e-mail já cadastrado', () => {
    stubError('POST', '/users', errors.emailTaken, 'register');

    fillRegister(newUser);

    cy.wait('@register');
    expectError(errors.emailTaken.body.error.message);
    expectHash('#/register');
  });
});

describe('Login e sessão (API simulada)', () => {
  beforeEach(() => {
    blockUnstubbedApi();
    stubGet('/products', products, 'getProducts');
    stubGet('/cart', emptyCart, 'getCart');
  });

  it('[CA02.1] envia as credenciais e autentica', () => {
    cy.intercept(api('POST', '/auth/login'), { statusCode: 200, body: session }).as('login');
    cy.visit('/#/login');

    fillLogin('maria@example.com', 'senha1234');

    cy.wait('@login')
      .its('request.body')
      .should('deep.equal', { email: 'maria@example.com', password: 'senha1234' });
    expectLoggedIn();
    expectHidden('nav-login');
  });

  [
    { id: 'CA02.2', status: 401, error: errors.invalidCredentials },
    { id: 'CA02.3', status: 423, error: errors.accountLocked },
  ].forEach(({ id, status, error }) => {
    it(`[${id}] mostra a mensagem do ${status} e permanece no login`, () => {
      stubError('POST', '/auth/login', error, 'login');
      cy.visit('/#/login');

      fillLogin('maria@example.com', 'senha1234');

      cy.wait('@login');
      expectError(error.body.error.message);
      expectHash('#/login');
      expectLoggedOut();
    });
  });

  ['#/cart', '#/orders'].forEach((route) => {
    it(`[CA02.5] redireciona ${route} para o login quando não há sessão`, () => {
      cy.visit(`/${route}`);

      expectHash('#/login');
      cy.getByTestId('login-submit').should('be.visible');
    });
  });

  [
    { route: '#/cart', path: '/cart' },
    { route: '#/orders', path: '/orders' },
  ].forEach(({ route, path }) => {
    it(`[CA02.5] limpa a sessão e vai para o login quando ${route} recebe 401`, () => {
      stubError('GET', path, errors.unauthenticated, 'unauthorized');

      cy.loginByStorage(`/${route}`);

      cy.wait('@unauthorized');
      expectHash('#/login');
      expectLoggedOut();
      cy.getByTestId('nav-login').should('be.visible');
    });
  });

  it('[CA02.6] revoga o token na API e limpa a sessão ao sair', () => {
    cy.intercept(api('POST', '/auth/logout'), { statusCode: 204 }).as('logout');
    cy.loginByStorage('/#/products');

    cy.getByTestId('logout').click();

    cy.wait('@logout').its('request.headers.authorization').should('eq', `Bearer ${session.token}`);
    expectLoggedOut();
    cy.getByTestId('nav-login').should('be.visible');
  });
});

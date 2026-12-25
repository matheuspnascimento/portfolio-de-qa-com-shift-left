import session from '../fixtures/session.json';

Cypress.Commands.add('getByTestId', (testId, options) => cy.get(`[data-testid="${testId}"]`, options));

// Visita a rota já autenticado, gravando as chaves definidas no contrato de UI antes de a SPA iniciar.
Cypress.Commands.add('loginByStorage', (path = '/#/products') => {
  cy.visit(path, {
    onBeforeLoad(win) {
      win.sessionStorage.setItem('lojaqa.token', session.token);
      win.sessionStorage.setItem('lojaqa.userName', session.user.name);
    },
  });
});

// O contrato permite remover do DOM ou ocultar: ambos satisfazem.
export const expectHidden = (testId) => cy.get(`[data-testid="${testId}"]:visible`).should('not.exist');

export const expectError = (message) =>
  cy.getByTestId('error-message').should('be.visible').and('contain.text', message);

export const expectHash = (hash) => cy.location('hash').should('eq', hash);

export const expectLoggedOut = () => {
  cy.window().should((win) => {
    expect(win.sessionStorage.getItem('lojaqa.token')).to.be.null;
    expect(win.sessionStorage.getItem('lojaqa.userName')).to.be.null;
  });
};

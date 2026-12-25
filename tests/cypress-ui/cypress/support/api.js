// Stubs da API. Em cy.intercept, o último registrado tem prioridade.

export const GENERIC_ERROR = 'Não foi possível concluir a operação. Tente novamente.';

// Texto em string no matcher casa por substring ("/api/cart" pegaria "/api/cart/items"); por isso regex ancorada.
export const api = (method, path) => ({ method, pathname: new RegExp(`^/api${path}$`) });

// Qualquer chamada sem stub específico é barrada: os specs isolados nunca chegam à API real.
export function blockUnstubbedApi() {
  cy.intercept(
    { pathname: /^\/api\// },
    { statusCode: 501, body: { error: { code: 'NOT_STUBBED', message: 'Rota sem stub neste teste' } } },
  );
}

export function stubGet(path, body, alias) {
  cy.intercept(api('GET', path), { statusCode: 200, body }).as(alias);
}

// Estado mutável: funciona se a UI usa a resposta da mutação ou se refaz o GET em seguida.
export function stubStateful(path, initial, alias) {
  const state = { body: initial };
  cy.intercept(api('GET', path), (req) => req.reply({ statusCode: 200, body: state.body })).as(alias);
  return state;
}

export function stubMutation(method, path, { state, next, statusCode = 200, body = next }, alias) {
  cy.intercept(api(method, path), (req) => {
    if (state) state.body = next;
    req.reply({ statusCode, body });
  }).as(alias);
}

export function stubError(method, path, { statusCode, body }, alias) {
  cy.intercept(api(method, path), { statusCode, body }).as(alias);
}

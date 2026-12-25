import { api } from '../api.js';
import { image } from '../art.js';
import { saveSession } from '../session.js';
import { el, field } from '../ui.js';

async function authenticate(ctx, path, payload) {
  saveSession(await api('POST', path, payload));
  await ctx.refreshCart();
  ctx.go('#/products');
}

const authLayout = (title, lead, form, footer) =>
  el(
    'div',
    { class: 'container auth' },
    el('div', { class: 'auth-art' }, image('sacola', 'auth-bag'), image('fone', 'auth-phone'), image('livro-testes', 'auth-book')),
    el('div', { class: 'auth-form' }, el('h1', { text: title }), el('p', { class: 'lead', text: lead }), form, footer),
  );

export function registerView(ctx) {
  const fields = {
    name: field({ id: 'name', label: 'Nome', testid: 'register-name', errorTestid: 'field-error-name', autocomplete: 'name' }),
    email: field({ id: 'email', label: 'E-mail', type: 'email', testid: 'register-email', errorTestid: 'field-error-email', autocomplete: 'email' }),
    password: field({ id: 'password', label: 'Senha', type: 'password', testid: 'register-password', errorTestid: 'field-error-password', autocomplete: 'new-password', hint: 'De 8 a 64 caracteres, com letra e número.' }),
  };

  const showFieldErrors = (details) => {
    for (const [name, { input, error }] of Object.entries(fields)) {
      const message = details.find((detail) => detail.field === name)?.message ?? '';
      error.textContent = message;
      error.hidden = message === '';
      input.setAttribute('aria-invalid', String(message !== ''));
    }
  };

  const submit = el('button', { type: 'submit', testid: 'register-submit', text: 'Criar conta' });
  const onsubmit = (event) => {
    event.preventDefault();
    showFieldErrors([]);
    const payload = Object.fromEntries(Object.entries(fields).map(([name, { input }]) => [name, input.value]));
    ctx.run(async () => {
      try {
        await authenticate(ctx, '/users', payload);
      } catch (error) {
        showFieldErrors(error.details ?? []);
        throw error;
      }
    }, submit);
  };

  ctx.view.append(
    authLayout(
      'Criar conta',
      'Leva menos de um minuto, e você já sai comprando.',
      el('form', { class: 'stack', novalidate: true, onsubmit }, fields.name.node, fields.email.node, fields.password.node, submit),
      el('p', { class: 'switch' }, 'Já tem cadastro? ', el('a', { href: '#/login', text: 'Entrar' })),
    ),
  );
}

export function loginView(ctx) {
  const email = field({ id: 'email', label: 'E-mail', type: 'email', testid: 'login-email', autocomplete: 'email' });
  const password = field({ id: 'password', label: 'Senha', type: 'password', testid: 'login-password', autocomplete: 'current-password' });
  const submit = el('button', { type: 'submit', testid: 'login-submit', text: 'Entrar' });
  const onsubmit = (event) => {
    event.preventDefault();
    const payload = { email: email.input.value, password: password.input.value };
    ctx.run(() => authenticate(ctx, '/auth/login', payload), submit);
  };

  ctx.view.append(
    authLayout(
      'Entrar',
      'Acesse seu carrinho e acompanhe seus pedidos.',
      el('form', { class: 'stack', novalidate: true, onsubmit }, email.node, password.node, submit),
      el('p', { class: 'switch' }, 'Primeira vez aqui? ', el('a', { href: '#/register', testid: 'go-register', text: 'Criar uma conta' })),
    ),
  );
}

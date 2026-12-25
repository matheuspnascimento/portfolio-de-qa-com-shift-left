import { test, expect, signIn } from '../fixtures/test.js';
import { newUserData, uid } from '../utils/data.js';

test(
  '[CA02.1] login com credenciais corretas leva ao catálogo',
  { tag: ['@smoke', '@regression'] },
  async ({ page, app, user }) => {
    await app.goto('login');
    await app.login.signIn(user.email, user.password);

    await expect(page).toHaveURL(/#\/products$/);
    await expect(app.userName).toContainText(user.name);
    await expect(app.logout).toBeVisible();
    await expect(app.navLogin).toBeHidden();
  },
);

test(
  '[CA02.2] e-mail inexistente e senha errada exibem a mesma mensagem',
  { tag: ['@regression'] },
  async ({ app, user }) => {
    await app.goto('login');
    expect(await app.login.attempt(user.email, 'Errada1234')).toBe(401);
    await expect(app.error).toBeVisible();
    const wrongPassword = await app.error.innerText();

    await app.goto('products');
    await app.goto('login');
    await expect(app.error).toBeHidden();
    expect(await app.login.attempt(newUserData().email, 'Errada1234')).toBe(401);
    await expect(app.error).toHaveText(wrongPassword);
  },
);

test(
  '[CA02.3] a conta bloqueia após a terceira falha, mesmo com a senha correta',
  { tag: ['@regression'] },
  async ({ page, app, api, user }) => {
    await app.goto('login');
    for (let i = 0; i < 3; i += 1) {
      expect(await app.login.attempt(user.email, 'Errada1234')).toBe(401);
    }
    expect(await app.login.attempt(user.email, user.password)).toBe(423);

    const locked = await api.send('POST', 'auth/login', {
      data: { email: user.email, password: user.password },
    });
    const { error } = await locked.json();
    expect(error.code).toBe('ACCOUNT_LOCKED');
    await expect(app.error).toHaveText(error.message);
    await expect(page).toHaveURL(/#\/login$/);
    await expect(app.logout).toBeHidden();
  },
);

test(
  '[CA02.6] logout encerra a sessão na tela e revoga o token',
  { tag: ['@smoke', '@regression'] },
  async ({ page, loggedApp: app, api }) => {
    await app.goto('products');
    await expect(app.logout).toBeVisible();
    const token = await app.sessionItem('lojaqa.token');

    await app.logout.click();
    await expect(app.navLogin).toBeVisible();
    await expect(app.userName).toBeHidden();

    await app.goto('cart');
    await expect(page).toHaveURL(/#\/login$/);
    expect(await app.sessionItem('lojaqa.token')).toBeNull();
    const response = await api.send('GET', 'cart', { token });
    expect(response.status()).toBe(401);
  },
);

test(
  '[CA02.5] token inválido em rota protegida limpa a sessão e pede login',
  { tag: ['@regression'] },
  async ({ page, app }) => {
    await signIn(page, { token: `invalido-${uid().repeat(4)}`, name: 'Sessão Expirada' });
    await app.goto('orders');

    await expect(page).toHaveURL(/#\/login$/);
    await expect(app.navLogin).toBeVisible();
    expect(await app.sessionItem('lojaqa.token')).toBeNull();
    expect(await app.sessionItem('lojaqa.userName')).toBeNull();
  },
);

for (const route of ['cart', 'orders']) {
  test(
    `[CA02.5] rota protegida #/${route} sem login redireciona para o login`,
    { tag: ['@regression'] },
    async ({ page, app }) => {
      await app.goto(route);
      await expect(page).toHaveURL(/#\/login$/);
      await expect(app.login.submit).toBeVisible();
    },
  );
}

test(
  '[CA02.5] adicionar ao carrinho sem login redireciona para o login',
  { tag: ['@regression'] },
  async ({ page, app, createProduct }) => {
    const product = await createProduct();
    await app.goto('products');
    await app.products.search(product.name);
    await app.products.card(product).add.click();
    await expect(page).toHaveURL(/#\/login$/);
  },
);

test(
  '[CA01.4] cadastro inválido mostra o erro de todos os campos',
  { tag: ['@regression'] },
  async ({ page, app }) => {
    await app.goto('register');
    await app.register.submit.click();

    await expect(app.register.nameError).toHaveText(/\S/);
    await expect(app.register.emailError).toHaveText(/\S/);
    await expect(app.register.passwordError).toHaveText(/\S/);
    await expect(page).toHaveURL(/#\/register$/);
  },
);

test(
  '[CA01.2] cadastro com e-mail já usado é recusado',
  { tag: ['@regression'] },
  async ({ page, app, user }) => {
    await app.goto('register');
    await app.register.signUp({ ...newUserData(), email: ` ${user.email.toUpperCase()} ` });

    await expect(app.error).toHaveText(/\S/);
    await expect(page).toHaveURL(/#\/register$/);
    await expect(app.logout).toBeHidden();
  },
);

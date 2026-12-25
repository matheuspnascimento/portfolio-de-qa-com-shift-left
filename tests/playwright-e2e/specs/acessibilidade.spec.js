import { test, expect } from '../fixtures/test.js';
import { uid } from '../utils/data.js';

const tags = { tag: ['@regression'] };

async function tabUntilFocused(page, browserName, locator) {
  // No WebKit, Tab só percorre links e botões com Option pressionado.
  const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  for (let i = 0; i < 30; i += 1) {
    await page.keyboard.press(tabKey);
    if (await locator.evaluate((el) => el === el.ownerDocument.activeElement)) break;
  }
  await expect(locator).toBeFocused();
}

test('[CA09.1] acessibilidade: cadastro, com e sem erros', tags, async ({ app, checkA11y }) => {
  await app.goto('register');
  await expect(app.register.submit).toBeVisible();
  await checkA11y('cadastro');

  await app.register.submit.click();
  await expect(app.register.nameError).toHaveText(/\S/);
  await checkA11y('cadastro com erros');
});

test('[CA09.1] acessibilidade: login, com e sem erro', tags, async ({ app, checkA11y }) => {
  await app.goto('login');
  await expect(app.login.submit).toBeVisible();
  await checkA11y('login');

  await app.login.signIn(`ninguem.${uid()}@lojaqa.test`, 'Errada1234');
  await expect(app.error).toBeVisible();
  await checkA11y('login com erro');
});

test(
  '[CA09.1] acessibilidade: catálogo e estado vazio',
  tags,
  async ({ app, createProduct, checkA11y }) => {
    const product = await createProduct();
    await app.goto('products');
    await app.products.search(product.name);
    await expect(app.products.card(product).root).toBeVisible();
    await checkA11y('catálogo');

    await app.products.search(`inexistente-${uid()}`);
    await expect(app.products.emptyState).toBeVisible();
    await checkA11y('catálogo vazio');
  },
);

test(
  '[CA09.1] acessibilidade: carrinho vazio e com cupom',
  tags,
  async ({ loggedApp: app, api, user, createProduct, checkA11y }) => {
    await app.goto('cart');
    await expect(app.cart.empty).toBeVisible();
    await checkA11y('carrinho vazio');

    await api.addToCart(user, await createProduct({ priceCents: 15000 }));
    await app.navProducts.click();
    await app.navCart.click();
    await app.cart.applyCoupon('QA10');
    await expect(app.cart.couponApplied).toBeVisible();
    await checkA11y('carrinho com cupom');
  },
);

test(
  '[CA09.1] acessibilidade: pedidos vazio e com pedido',
  tags,
  async ({ loggedApp: app, api, user, createProduct, checkA11y }) => {
    await app.goto('orders');
    await expect(app.orders.empty).toBeVisible();
    await checkA11y('pedidos vazio');

    await api.addToCart(user, await createProduct());
    const order = await api.createOrder(user);
    await app.navProducts.click();
    await app.navOrders.click();
    await expect(app.orders.row(order.id).root).toBeVisible();
    await checkA11y('pedidos');
  },
);

test(
  '[CA09.1] login usando apenas o teclado',
  tags,
  async ({ page, app, user, browserName }) => {
    await app.goto('login');
    await expect(app.login.email).toBeVisible();
    await tabUntilFocused(page, browserName, app.login.email);
    await page.keyboard.type(user.email);
    await tabUntilFocused(page, browserName, app.login.password);
    await page.keyboard.type(user.password);
    await tabUntilFocused(page, browserName, app.login.submit);
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/#\/products$/);
    await expect(app.userName).toContainText(user.name);
  },
);

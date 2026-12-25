import { test, expect, signIn } from '../fixtures/test.js';
import { App } from '../pages/app.js';
import { numberInText } from '../utils/data.js';

test(
  '[CA07.3] disputa de estoque entre dois usuários: só o primeiro finaliza',
  { tag: ['@regression'] },
  async ({ browser, api, createProduct }) => {
    const product = await createProduct({ stock: 2 });
    const buyers = [];
    for (let i = 0; i < 2; i += 1) {
      const user = await api.createUser();
      await api.addToCart(user, product, 2);
      const context = await browser.newContext();
      const page = await context.newPage();
      await signIn(page, user);
      buyers.push({ user, context, app: new App(page) });
    }
    const [first, second] = buyers;

    try {
      // Os dois veem o carrinho válido antes de qualquer finalização.
      for (const { app } of buyers) {
        await app.goto('cart');
        await expect(app.cart.item(product).quantity).toHaveValue('2');
      }

      await first.app.cart.checkout.click();
      await expect(first.app.toast).toHaveText('Pedido realizado com sucesso');

      await second.app.cart.checkout.click();
      await expect(second.app.error).toHaveText(/\S/);
      await expect(second.app.page).toHaveURL(/#\/cart$/);
      await expect(second.app.cart.item(product).quantity).toHaveValue('2');

      expect(await api.listOrders(second.user)).toEqual([]);
      expect((await api.getCart(second.user)).items).toHaveLength(1);
      expect((await api.getProduct(product.id)).stock).toBe(0);
    } finally {
      await Promise.all(buyers.map(({ context }) => context.close()));
    }
  },
);

test(
  '[CA08.2] cancelar o pedido devolve os itens ao estoque',
  { tag: ['@regression'] },
  async ({ loggedApp: app, api, user, createProduct }) => {
    const product = await createProduct({ stock: 5 });
    await api.addToCart(user, product, 3);
    const order = await api.createOrder(user);

    await app.goto('products');
    await app.products.search(product.name);
    await expect(app.products.card(product).stock).toContainText(numberInText(2));

    await app.navOrders.click();
    const row = app.orders.row(order.id);
    await row.cancel.click();
    await expect(row.status).toHaveText('Cancelado');
    await expect(row.cancel).toBeHidden();
    await expect(row.pay).toBeHidden();

    await app.navProducts.click();
    await app.products.search(product.name);
    await expect(app.products.card(product).stock).toContainText(numberInText(5));
  },
);

test(
  '[CA08.3] pedido enviado pelo administrador aparece como Enviado e sem cancelamento',
  { tag: ['@regression'] },
  async ({ loggedApp: app, api, user, createProduct }) => {
    await api.addToCart(user, await createProduct());
    const order = await api.createOrder(user);
    await api.payOrder(user, order);
    await api.shipOrder(order);

    await app.goto('orders');
    const row = app.orders.row(order.id);
    await expect(row.status).toHaveText('Enviado');
    await expect(row.cancel).toBeHidden();
    await expect(row.pay).toBeHidden();
  },
);

test(
  '[CA07.4] um usuário não vê nem acessa o pedido de outro',
  { tag: ['@regression'] },
  async ({ loggedApp: app, api, createProduct }) => {
    const owner = await api.createUser();
    await api.addToCart(owner, await createProduct());
    const order = await api.createOrder(owner);

    // `loggedApp` é o intruso (fixture `user`).
    await app.goto('orders');
    await expect(app.orders.empty).toBeVisible();
    await expect(app.orders.row(order.id).root).toHaveCount(0);

    const token = await app.sessionItem('lojaqa.token');
    const response = await api.send('GET', `orders/${order.id}`, { token });
    expect(response.status()).toBe(404);
    expect((await response.json()).error.code).toBe('ORDER_NOT_FOUND');
  },
);

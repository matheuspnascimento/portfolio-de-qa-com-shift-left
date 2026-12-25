import { test, expect } from '../fixtures/test.js';
import { brl } from '../utils/data.js';

async function expectTotals(cart, { subtotal, discount, shipping, total }) {
  await expect(cart.subtotal).toHaveText(brl(subtotal));
  await expect(cart.discount).toContainText(brl(discount));
  await expect(cart.shipping).toHaveText(brl(shipping));
  await expect(cart.total).toHaveText(brl(total));
}

test(
  '[CA06.1] totais na tela e frete grátis a partir de R$ 200,00',
  { tag: ['@smoke', '@regression'] },
  async ({ loggedApp: app, api, user, createProduct }) => {
    const product = await createProduct({ priceCents: 10000 });
    await api.addToCart(user, product, 1);
    await app.goto('cart');
    await expectTotals(app.cart, { subtotal: 10000, discount: 0, shipping: 2000, total: 12000 });

    await app.cart.setQuantity(product, 2);
    await expect(app.cart.item(product).total).toContainText(brl(20000));
    await expect(app.cartCount).toHaveText('2');
    await expectTotals(app.cart, { subtotal: 20000, discount: 0, shipping: 0, total: 20000 });

    // O limite do frete grátis considera o valor já com desconto.
    await app.cart.applyCoupon('QA10');
    await expectTotals(app.cart, { subtotal: 20000, discount: 2000, shipping: 2000, total: 20000 });
  },
);

test(
  '[CA05.1] cupom aceita minúsculas e espaços e arredonda o desconto para baixo',
  { tag: ['@regression'] },
  async ({ loggedApp: app, api, user, createProduct }) => {
    await api.addToCart(user, await createProduct({ priceCents: 10099 }));
    await app.goto('cart');
    await app.cart.applyCoupon('  qa10 ');

    await expect(app.cart.couponApplied).toContainText('QA10');
    await expectTotals(app.cart, { subtotal: 10099, discount: 1009, shipping: 2000, total: 11090 });
  },
);

test(
  '[CA05.4] aplicar outro cupom substitui o anterior',
  { tag: ['@regression'] },
  async ({ loggedApp: app, api, user, createProduct }) => {
    await api.addToCart(user, await createProduct({ priceCents: 12000 }));
    await app.goto('cart');
    await app.cart.applyCoupon('QA10');
    await expect(app.cart.couponApplied).toContainText('QA10');

    await app.cart.applyCoupon('FRETEZERO');
    await expect(app.cart.couponApplied).toContainText('FRETEZERO');
    await expectTotals(app.cart, { subtotal: 12000, discount: 0, shipping: 0, total: 12000 });
  },
);

for (const [criterion, code, reason] of [
  ['CA05.1', 'NAOEXISTE', 'desconhecido'],
  ['CA05.2', 'NATAL2020', 'expirado'],
  ['CA05.3', 'QA10', 'abaixo do mínimo'],
]) {
  test(
    `[${criterion}] cupom ${reason} é recusado com mensagem`,
    { tag: ['@regression'] },
    async ({ loggedApp: app, api, user, createProduct }) => {
      await api.addToCart(user, await createProduct({ priceCents: 5000 }));
      await app.goto('cart');
      await app.cart.applyCoupon(code);

      await expect(app.error).toHaveText(/\S/);
      await expect(app.cart.couponApplied).toBeHidden();
      await expectTotals(app.cart, { subtotal: 5000, discount: 0, shipping: 2000, total: 7000 });
    },
  );
}

test(
  '[CA05.5] o cupom sai sozinho quando o subtotal cai abaixo do mínimo',
  { tag: ['@regression'] },
  async ({ loggedApp: app, api, user, createProduct }) => {
    const main = await createProduct({ priceCents: 9000 });
    const extra = await createProduct({ priceCents: 2000 });
    await api.addToCart(user, main);
    await api.addToCart(user, extra);
    await app.goto('cart');
    await app.cart.applyCoupon('QA10');
    await expectTotals(app.cart, { subtotal: 11000, discount: 1100, shipping: 2000, total: 11900 });

    await app.cart.item(extra).remove.click();

    await expect(app.cart.item(extra).root).toHaveCount(0);
    await expect(app.cart.couponApplied).toBeHidden();
    await expectTotals(app.cart, { subtotal: 9000, discount: 0, shipping: 2000, total: 11000 });
  },
);

test(
  '[CA04.2] soma acima de 10 unidades é recusada e o carrinho não muda',
  { tag: ['@regression'] },
  async ({ loggedApp: app, api, user, createProduct }) => {
    const product = await createProduct({ stock: 30 });
    await api.addToCart(user, product, 10);
    await app.goto('products');
    await app.products.search(product.name);
    await app.products.card(product).add.click();

    await expect(app.error).toHaveText(/\S/);
    await app.navCart.click();
    await expect(app.cart.item(product).quantity).toHaveValue('10');
  },
);

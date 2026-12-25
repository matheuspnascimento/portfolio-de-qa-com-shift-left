import { test, expect } from '../fixtures/test.js';
import { brl, newUserData, uid } from '../utils/data.js';

test(
  '[CA07.1] jornada completa: cadastro, busca, carrinho, cupom, finalização e pagamento',
  { tag: ['@smoke', '@regression'] },
  async ({ page, app, createProduct }) => {
    const product = await createProduct({ name: `Cafeteira ${uid()}`, priceCents: 15000, stock: 5 });
    const person = newUserData();

    await test.step('cadastro autentica e leva ao catálogo', async () => {
      await app.goto('register');
      await app.register.signUp(person);
      await expect(page).toHaveURL(/#\/products$/);
      await expect(app.userName).toContainText(person.name);
    });

    await test.step('busca e adiciona ao carrinho', async () => {
      await app.products.search(product.name);
      const card = app.products.card(product);
      await expect(card.name).toHaveText(product.name);
      await expect(card.price).toHaveText(brl(15000));
      await card.add.click();
      await expect(app.toast).toHaveText('Produto adicionado ao carrinho');
      await expect(app.cartCount).toHaveText('1');
    });

    await test.step('aplica cupom e finaliza', async () => {
      await app.navCart.click();
      await app.cart.applyCoupon('QA10');
      await expect(app.cart.couponApplied).toContainText('QA10');
      await expect(app.cart.discount).toContainText(brl(1500));
      await expect(app.cart.shipping).toHaveText(brl(2000));
      await expect(app.cart.total).toHaveText(brl(15500));
      await app.cart.checkout.click();
      await expect(page).toHaveURL(/#\/orders$/);
      await expect(app.toast).toHaveText('Pedido realizado com sucesso');
    });

    await test.step('paga o pedido', async () => {
      const order = app.orders.row();
      await expect(order.root).toHaveCount(1);
      await expect(order.status).toHaveText('Criado');
      await expect(order.total).toHaveText(brl(15500));
      await order.pay.click();
      await expect(order.status).toHaveText('Pago');
      await expect(order.pay).toBeHidden();
      await expect(order.cancel).toBeVisible();
    });

    await test.step('carrinho e cupom foram esvaziados', async () => {
      await app.navCart.click();
      await expect(app.cart.empty).toBeVisible();
      await expect(app.cart.couponApplied).toBeHidden();
    });
  },
);

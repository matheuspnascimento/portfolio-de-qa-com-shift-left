import { test, expect } from '../fixtures/test.js';
import { uid } from '../utils/data.js';

test(
  '[CA09.3] nome de produto com HTML é exibido como texto, sem executar script',
  { tag: ['@regression'] },
  async ({ page, loggedApp: app, createProduct }) => {
    const id = uid();
    const name = `<img src=x onerror="window.__xss=1;alert(1)"> ${id}`;
    const product = await createProduct({ name });
    const dialogs = [];
    page.on('dialog', async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.dismiss();
    });

    const expectInert = async (root) => {
      await expect(root.locator('img[src="x"]')).toHaveCount(0);
      expect(await page.evaluate(() => window.__xss)).toBeUndefined();
      expect(dialogs).toEqual([]);
    };

    await app.goto('products');
    await app.products.search(id);
    const card = app.products.card(product);
    await expect(card.name).toHaveText(name);
    await expectInert(card.root);

    await card.add.click();
    await expect(app.cartCount).toHaveText('1');
    await app.navCart.click();
    const item = app.cart.item(product);
    await expect(item.name).toHaveText(name);
    await expectInert(item.root);

    await app.cart.checkout.click();
    await expect(app.orders.row().root).toHaveCount(1);
    await expectInert(app.orders.row().root);
  },
);

import { test, expect } from '../fixtures/test.js';
import { brl, numberInText, uid } from '../utils/data.js';

test(
  '[CA03.2] a busca ignora maiúsculas e acentos',
  { tag: ['@regression'] },
  async ({ app, createProduct }) => {
    const id = uid();
    const product = await createProduct({ name: `Câmera Ótica ${id}`, priceCents: 123456, stock: 7 });
    await app.goto('products');
    await app.products.search(`CAMERA OTICA ${id}`);

    const card = app.products.card(product);
    await expect(app.products.cards).toHaveCount(1);
    await expect(card.name).toHaveText(product.name);
    await expect(card.price).toHaveText(brl(123456));
    // Regex não normaliza espaços: exige o espaço comum após "R$".
    await expect(card.price).toHaveText(/R\$ 1\.234,56/);
    await expect(card.stock).toContainText(numberInText(7));
  },
);

test(
  '[CA03.4] busca sem resultado mostra o estado vazio',
  { tag: ['@regression'] },
  async ({ app }) => {
    await app.goto('products');
    await app.products.search(`inexistente-${uid()}`);

    await expect(app.products.emptyState).toBeVisible();
    await expect(app.products.cards).toHaveCount(0);
  },
);

test(
  '[CA04.3] produto sem estoque tem o botão de adicionar desabilitado',
  { tag: ['@regression'] },
  async ({ loggedApp: app, createProduct }) => {
    const product = await createProduct({ stock: 0 });
    await app.goto('products');
    await app.products.search(product.name);

    await expect(app.products.card(product).add).toBeDisabled();
  },
);

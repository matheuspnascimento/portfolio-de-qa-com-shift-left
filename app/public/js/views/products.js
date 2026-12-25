import { api } from '../api.js';
import { emptyPanel, icon, image, productArt } from '../art.js';
import { formatMoney } from '../format.js';
import { getToken } from '../session.js';
import { el, showToast } from '../ui.js';

const CATEGORY_LABELS = { eletronicos: 'Eletrônicos', casa: 'Casa', livros: 'Livros' };

function productCard(ctx, product) {
  const soldOut = product.stock === 0;
  const label = soldOut ? 'Esgotado' : 'Adicionar';
  const button = el('button', {
    type: 'button',
    testid: 'add-to-cart',
    disabled: soldOut,
    'aria-label': `${label}: ${product.name}`,
    onclick: () => {
      if (!getToken()) return ctx.go('#/login');
      ctx.run(async () => {
        const cart = await api('POST', '/cart/items', { productId: product.id, quantity: 1 });
        ctx.setCartCount(cart);
        showToast('Produto adicionado ao carrinho');
      }, button);
    },
  }, !soldOut && icon('plus'), label);
  return el(
    'li',
    { class: soldOut ? 'product sold-out' : 'product', testid: 'product-card', 'data-product-id': product.id },
    productArt(product.id, { category: product.category }),
    el(
      'div',
      { class: 'product-body' },
      el('p', { class: 'product-category', text: CATEGORY_LABELS[product.category] ?? product.category }),
      el('h2', { testid: 'product-name', text: product.name }),
      el('p', { class: 'stock', testid: 'product-stock', text: soldOut ? 'Sem estoque' : `Em estoque: ${product.stock}` }),
      el('div', { class: 'product-buy' }, el('span', { class: 'price', testid: 'product-price', text: formatMoney(product.priceCents) }), button),
    ),
  );
}

const hero = () =>
  el(
    'section',
    { class: 'hero' },
    el(
      'div',
      { class: 'container hero-inner' },
      el(
        'div',
        { class: 'hero-text' },
        el('h1', { text: 'Boas escolhas para a mesa, a casa e a estante' }),
        el(
          'ul',
          { class: 'perks' },
          el('li', {}, icon('truck'), 'Frete grátis a partir de R$ 200'),
          el('li', {}, icon('tag'), 'QA10: 10% off a partir de R$ 100'),
        ),
      ),
      el(
        'div',
        { class: 'hero-art' },
        image('luminaria', 'hero-lamp'),
        image('cafeteira', 'hero-coffee'),
        image('livro-automacao', 'hero-book'),
        image('fone', 'hero-phone'),
      ),
    ),
  );

const skeleton = () =>
  el(
    'div',
    {},
    el('p', { class: 'loading', testid: 'loading', text: 'Carregando produtos…' }),
    el('div', { class: 'grid', 'aria-hidden': 'true' }, ...Array.from({ length: 4 }, () => el('div', { class: 'skeleton' }))),
  );

export function productsView(ctx) {
  const search = el('input', { id: 'search', type: 'search', testid: 'search-input' });
  const category = el('select', { id: 'category', testid: 'category-select' }, el('option', { value: '', text: 'Todas' }));
  const results = el('div', { 'aria-live': 'polite' });
  let latest = 0;

  // Usa a listagem sem filtro, que já contém todas as categorias, em vez de repetir a requisição.
  const fillCategories = (products) => {
    if (category.options.length > 1) return;
    const names = [...new Set(products.map((product) => product.category))].sort();
    category.append(...names.map((name) => el('option', { value: name, text: CATEGORY_LABELS[name] ?? name })));
  };

  const load = async () => {
    const request = ++latest;
    results.replaceChildren(skeleton());
    const query = new URLSearchParams();
    if (search.value) query.set('q', search.value);
    if (category.value) query.set('category', category.value);
    let products;
    try {
      products = await api('GET', `/products${query.size ? `?${query}` : ''}`);
    } catch (error) {
      if (request === latest) results.replaceChildren();
      throw error;
    }
    if (query.size === 0) fillCategories(products);
    if (request !== latest) return;
    results.replaceChildren(
      products.length === 0
        ? emptyPanel('lupa', 'empty-state', 'Nenhum produto encontrado.', 'Tente outro nome ou escolha todas as categorias.')
        : el('ul', { class: 'grid' }, ...products.map((product) => productCard(ctx, product))),
    );
  };

  const onsubmit = (event) => {
    event.preventDefault();
    ctx.run(load);
  };

  ctx.view.append(
    hero(),
    el(
      'div',
      { class: 'container' },
      el(
        'form',
        { class: 'filters', role: 'search', novalidate: true, onsubmit },
        el('div', { class: 'field grow' }, el('label', { for: 'search', text: 'Buscar por nome' }), search),
        el('div', { class: 'field' }, el('label', { for: 'category', text: 'Categoria' }), category),
        el('button', { type: 'submit', testid: 'search-submit' }, icon('search'), 'Buscar'),
      ),
      results,
    ),
  );
  ctx.run(load);
}

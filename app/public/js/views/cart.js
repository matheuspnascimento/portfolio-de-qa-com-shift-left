import { api } from '../api.js';
import { emptyPanel, icon, productArt } from '../art.js';
import { formatMoney } from '../format.js';
import { el, showToast } from '../ui.js';

const FREE_SHIPPING_FROM = 20000;

export function cartView(ctx) {
  const content = el('div');
  ctx.view.append(el('div', { class: 'container page' }, el('h1', { text: 'Carrinho' }), content));

  // Toda alteração devolve o carrinho atualizado; em caso de erro, a tela volta ao estado anterior.
  let current;
  const change = (request, control) => {
    const focused = document.activeElement?.dataset.focusKey;
    // A lista é recriada; devolve o foco ao mesmo controle para quem navega pelo teclado.
    const update = (cart) => {
      render(cart);
      const target = [...content.querySelectorAll('[data-focus-key]')].find((node) => node.dataset.focusKey === focused);
      target?.focus();
    };
    return ctx.run(async () => {
      try {
        update(await request());
      } catch (error) {
        update(current);
        throw error;
      }
    }, control);
  };

  const itemRow = (item) => {
    const inputId = `quantity-${item.productId}`;
    const path = `/cart/items/${encodeURIComponent(item.productId)}`;
    const quantity = el('input', {
      id: inputId,
      type: 'number',
      min: 1,
      max: 10,
      value: item.quantity,
      testid: 'item-quantity',
      'data-focus-key': inputId,
      onchange: () => change(() => api('PUT', path, { quantity: quantity.valueAsNumber })),
    });
    const step = (delta, iconName, label) =>
      el(
        'button',
        {
          type: 'button',
          class: 'step',
          'data-focus-key': `${inputId}${delta}`,
          'aria-label': `${label} a quantidade de ${item.name}`,
          disabled: item.quantity + delta < 1 || item.quantity + delta > 10,
          onclick: () => change(() => api('PUT', path, { quantity: item.quantity + delta })),
        },
        icon(iconName),
      );
    const remove = el('button', {
      type: 'button',
      class: 'quiet',
      testid: 'item-remove',
      'aria-label': `Remover ${item.name}`,
      text: 'Remover',
      onclick: () => change(() => api('DELETE', path), remove),
    });
    return el(
      'li',
      { class: 'panel cart-item', testid: 'cart-item', 'data-product-id': item.productId },
      productArt(item.productId, { className: 'thumb' }),
      el(
        'div',
        { class: 'cart-item-info' },
        el('h2', { testid: 'item-name', text: item.name }),
        el('p', { class: 'muted', text: `${formatMoney(item.unitPriceCents)} cada` }),
      ),
      el(
        'div',
        { class: 'quantity' },
        el('label', { class: 'visually-hidden', for: inputId, text: `Quantidade de ${item.name}` }),
        step(-1, 'minus', 'Diminuir'),
        quantity,
        step(1, 'plus', 'Aumentar'),
      ),
      el('span', { class: 'amount', testid: 'item-total', text: formatMoney(item.totalCents) }),
      remove,
    );
  };

  const shippingHint = (cart) => {
    if (cart.shippingCents === 0) return el('p', { class: 'ship-hint free' }, icon('truck'), 'Este pedido tem frete grátis.');
    const reached = cart.subtotalCents - cart.discountCents;
    return el(
      'div',
      {},
      el('p', { class: 'ship-hint' }, icon('truck'), `Faltam ${formatMoney(FREE_SHIPPING_FROM - reached)} para o frete grátis.`),
      el('progress', { max: FREE_SHIPPING_FROM, value: reached, 'aria-label': 'Progresso para o frete grátis' }),
    );
  };

  const couponArea = (cart) => {
    const input = el('input', { id: 'coupon', testid: 'coupon-input', autocomplete: 'off' });
    const apply = el('button', { type: 'submit', class: 'secondary', testid: 'coupon-apply', text: 'Aplicar' });
    const onsubmit = (event) => {
      event.preventDefault();
      change(() => api('POST', '/cart/coupon', { code: input.value }), apply);
    };
    const form = el(
      'form',
      { class: 'coupon', novalidate: true, onsubmit },
      el('div', { class: 'field' }, el('label', { for: 'coupon', text: 'Cupom de desconto' }), input),
      apply,
    );
    if (!cart.coupon) return el('div', {}, form);
    const remove = el('button', {
      type: 'button',
      class: 'quiet',
      testid: 'coupon-remove',
      'aria-label': 'Remover cupom',
      text: 'Remover',
      onclick: () => change(() => api('DELETE', '/cart/coupon'), remove),
    });
    const applied = el('p', { class: 'coupon-chip' }, icon('tag'), el('strong', { testid: 'coupon-applied', text: cart.coupon }), remove);
    return el('div', {}, form, applied);
  };

  const totals = (cart) =>
    el(
      'dl',
      { class: 'totals' },
      ...[
        ['Subtotal', 'subtotal', cart.subtotalCents],
        ['Desconto', 'discount', cart.discountCents],
        ['Frete', 'shipping', cart.shippingCents],
        ['Total', 'total', cart.totalCents],
      ].flatMap(([label, testid, cents]) => {
        const className = testid === 'total' ? 'grand-total' : undefined;
        const sign = testid === 'discount' && cents > 0 ? '- ' : '';
        return [
          el('dt', { class: className, text: label }),
          el('dd', { class: className, testid, text: `${sign}${formatMoney(cents)}` }),
        ];
      }),
    );

  function render(cart) {
    current = cart;
    ctx.setCartCount(cart);
    if (cart.items.length === 0) {
      content.replaceChildren(
        emptyPanel('sacola', 'cart-empty', 'Seu carrinho está vazio.', 'Que tal dar uma olhada no catálogo?', {
          href: '#/products',
          text: 'Ver produtos',
        }),
      );
      return;
    }
    const checkout = el('button', {
      type: 'button',
      testid: 'checkout',
      text: 'Finalizar pedido',
      onclick: () =>
        ctx.run(async () => {
          await api('POST', '/orders');
          ctx.setCartCount({ items: [] });
          showToast('Pedido realizado com sucesso');
          ctx.go('#/orders');
        }, checkout),
    });
    content.replaceChildren(
      el(
        'div',
        { class: 'cart-layout' },
        el('ul', { class: 'list' }, ...cart.items.map(itemRow)),
        el(
          'section',
          { class: 'panel summary', 'aria-labelledby': 'summary-title' },
          el('h2', { id: 'summary-title', text: 'Resumo do pedido' }),
          shippingHint(cart),
          couponArea(cart),
          totals(cart),
          checkout,
        ),
      ),
    );
  }

  ctx.run(async () => render(await api('GET', '/cart')));
}

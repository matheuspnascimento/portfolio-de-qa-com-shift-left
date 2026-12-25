import { api } from '../api.js';
import { emptyPanel, icon, productArt } from '../art.js';
import { STATUS_LABELS, formatMoney } from '../format.js';
import { el } from '../ui.js';

const STEPS = ['Pedido feito', 'Pagamento', 'Envio'];
const STEPS_DONE = { CREATED: 1, PAID: 2, SHIPPED: 3 };
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

/** Reforço visual do status, que já está escrito em texto ao lado. */
const progress = (status) =>
  STEPS_DONE[status] &&
  el(
    'ol',
    { class: 'steps', 'aria-hidden': 'true' },
    ...STEPS.map((step, index) => {
      const done = index < STEPS_DONE[status];
      return el('li', { class: done ? 'done' : '' }, el('span', { class: 'dot' }, done && icon('check')), step);
    }),
  );

export function ordersView(ctx) {
  const content = el('div');
  ctx.view.append(el('div', { class: 'container page' }, el('h1', { text: 'Meus pedidos' }), content));

  const load = async () => render(await api('GET', '/orders'));

  const actionButton = (order, action, label, testid, className) => {
    const button = el('button', {
      type: 'button',
      class: className,
      testid,
      'aria-label': `${label} pedido ${order.id}`,
      text: label,
      onclick: () =>
        ctx.run(async () => {
          try {
            await api('POST', `/orders/${encodeURIComponent(order.id)}/${action}`);
          } catch (error) {
            await load();
            throw error;
          }
          await load();
        }, button),
    });
    return button;
  };

  const orderRow = (order) =>
    el(
      'li',
      { class: 'panel order', testid: 'order-row', 'data-order-id': order.id },
      el(
        'div',
        { class: 'order-head' },
        el(
          'div',
          {},
          el('h2', { text: `Pedido ${order.id}` }),
          el('p', { class: 'muted', text: dateFormat.format(new Date(order.createdAt)) }),
        ),
        el('span', { class: `status status-${order.status.toLowerCase()}`, testid: 'order-status', text: STATUS_LABELS[order.status] }),
      ),
      progress(order.status),
      el(
        'ul',
        { class: 'order-items' },
        ...order.items.map((item) =>
          el('li', {}, productArt(item.productId, { className: 'thumb' }), el('span', { text: `${item.quantity} × ${item.name}` })),
        ),
      ),
      el(
        'div',
        { class: 'order-foot' },
        el('p', {}, 'Total ', el('strong', { class: 'amount', testid: 'order-total', text: formatMoney(order.totalCents) })),
        el(
          'div',
          { class: 'actions' },
          (order.status === 'CREATED' || order.status === 'PAID') &&
            actionButton(order, 'cancel', 'Cancelar', 'order-cancel', 'quiet'),
          order.status === 'CREATED' && actionButton(order, 'pay', 'Pagar', 'order-pay'),
        ),
      ),
    );

  function render(orders) {
    content.replaceChildren(
      orders.length === 0
        ? emptyPanel('caixa', 'orders-empty', 'Você ainda não tem pedidos.', 'Quando você comprar algo, o pedido aparece aqui.', {
            href: '#/products',
            text: 'Ver produtos',
          })
        : el('ul', { class: 'list' }, ...orders.map(orderRow)),
    );
  }

  ctx.run(load);
}

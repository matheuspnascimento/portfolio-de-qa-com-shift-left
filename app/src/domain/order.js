import { DomainError } from './errors.js';
import { assertStock, priceCart } from './cart.js';

export const STATUS = Object.freeze({
  CREATED: 'CREATED',
  PAID: 'PAID',
  SHIPPED: 'SHIPPED',
  CANCELLED: 'CANCELLED',
});

const TRANSITIONS = Object.freeze({
  pay: Object.freeze({ CREATED: STATUS.PAID }),
  ship: Object.freeze({ PAID: STATUS.SHIPPED }),
  cancel: Object.freeze({ CREATED: STATUS.CANCELLED, PAID: STATUS.CANCELLED }),
});

export const ACTIONS = Object.freeze(Object.keys(TRANSITIONS));

export function nextStatus(status, action) {
  const next = TRANSITIONS[action]?.[status];
  if (!next) {
    throw new DomainError(409, 'INVALID_TRANSITION', 'Essa operação não é permitida para a situação atual do pedido.');
  }
  return next;
}

/** RN07: valida tudo antes de devolver o pedido; quem chama só então altera o estado. */
export function createOrder({ id, cart, findProduct, now }) {
  if (cart.items.length === 0) {
    throw new DomainError(422, 'EMPTY_CART', 'O carrinho está vazio.');
  }
  for (const { productId, quantity } of cart.items) assertStock(findProduct(productId), quantity);
  return { id, status: STATUS.CREATED, ...priceCart(cart, findProduct, now), createdAt: now.toISOString() };
}

/** CA08.3: `ship` é do administrador; `pay` e `cancel`, do dono (sem revelar existência). */
export function assertCanAct(action, { user, order, ownerId }) {
  if (action === 'ship' && user.role !== 'admin') {
    throw new DomainError(403, 'FORBIDDEN', 'Você não tem permissão para esta operação.');
  }
  if (!order || (action !== 'ship' && ownerId !== user.id)) throw orderNotFound();
}

export const orderNotFound = () => new DomainError(404, 'ORDER_NOT_FOUND', 'Pedido não encontrado.');

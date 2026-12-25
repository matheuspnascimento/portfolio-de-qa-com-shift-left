import { describe, expect, it } from 'vitest';
import { addItem, emptyCart, priceCart, removeItem, setItemQuantity } from '../../src/domain/cart.js';
import { ACTIONS, STATUS, assertCanAct, createOrder, nextStatus } from '../../src/domain/order.js';

const NOW = new Date('2026-03-15T12:00:00Z');
const catalog = {
  a: { id: 'a', name: 'Produto A', priceCents: 5000, stock: 100 },
  b: { id: 'b', name: 'Produto B', priceCents: 3000, stock: 4 },
};
const find = (id) => catalog[id];
const cartWith = (items, coupon = null) => ({
  items: Object.entries(items).map(([productId, quantity]) => ({ productId, quantity })),
  coupon,
});
const quantities = (cart) => Object.fromEntries(cart.items.map((item) => [item.productId, item.quantity]));

const thrown = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('deveria ter lançado');
};
const RANGE_MESSAGE = 'A quantidade deve ser um número inteiro de 1 a 10.';
const invalidQuantity = {
  status: 400,
  code: 'VALIDATION_ERROR',
  message: RANGE_MESSAGE,
  details: [{ field: 'quantity', message: RANGE_MESSAGE }],
};

describe('carrinho', () => {
  it.each([1, 2, 9, 10])('[CA04.1] quantidade %i é aceita', (quantity) => {
    expect(quantities(addItem(emptyCart(), catalog.a, quantity))).toEqual({ a: quantity });
  });

  it.each([0, -1, 11, 1.5, '2', undefined, null, NaN])('[CA04.1] quantidade %s é rejeitada', (quantity) => {
    expect(thrown(() => addItem(emptyCart(), catalog.a, quantity))).toMatchObject(invalidQuantity);
    expect(thrown(() => setItemQuantity(cartWith({ a: 1 }), 'a', quantity, find))).toMatchObject(invalidQuantity);
  });

  it('[CA04.1] não aceita quantidade inválida mesmo que a soma fique válida', () => {
    expect(thrown(() => addItem(cartWith({ a: 5 }), catalog.a, -1))).toMatchObject(invalidQuantity);
  });

  it('[CA04.2] soma as quantidades sem alterar os outros itens nem o carrinho original', () => {
    const cart = cartWith({ a: 4, b: 1 }, 'FRETEZERO');
    const updated = addItem(cart, catalog.a, 6);
    expect(quantities(updated)).toEqual({ a: 10, b: 1 });
    expect(updated.coupon).toBe('FRETEZERO');
    expect(quantities(cart)).toEqual({ a: 4, b: 1 });
  });

  it('[CA04.2] soma acima de 10 é rejeitada', () => {
    expect(thrown(() => addItem(cartWith({ a: 5 }), catalog.a, 6))).toMatchObject(invalidQuantity);
  });

  it('[CA04.3] quantidade igual ao estoque é aceita', () => {
    expect(quantities(addItem(emptyCart(), catalog.b, 4))).toEqual({ b: 4 });
    expect(quantities(setItemQuantity(cartWith({ b: 1 }), 'b', 4, find))).toEqual({ b: 4 });
  });

  it.each([
    ['ao adicionar', () => addItem(emptyCart(), catalog.b, 5)],
    ['ao somar', () => addItem(cartWith({ b: 3 }), catalog.b, 2)],
    ['ao alterar', () => setItemQuantity(cartWith({ b: 1 }), 'b', 5, find)],
  ])('[CA04.3] acima do estoque %s', (_, act) => {
    expect(thrown(act)).toMatchObject({
      status: 409,
      code: 'INSUFFICIENT_STOCK',
      message: 'Estoque insuficiente para Produto B.',
    });
  });

  it('[CA04.3] a regra de 1 a 10 é avaliada antes do estoque', () => {
    expect(thrown(() => addItem(cartWith({ b: 4 }), catalog.b, 7))).toMatchObject(invalidQuantity);
  });

  it('[CA04.5] altera e remove apenas o item pedido', () => {
    const cart = cartWith({ a: 1, b: 2 });
    expect(quantities(setItemQuantity(cart, 'a', 3, find))).toEqual({ a: 3, b: 2 });
    expect(quantities(removeItem(cart, 'a'))).toEqual({ b: 2 });
  });

  it.each([
    ['alterar', () => setItemQuantity(cartWith({ a: 1 }), 'b', 1, find)],
    ['remover', () => removeItem(cartWith({ a: 1 }), 'b')],
  ])('[CA04.5] %s item ausente', (_, act) => {
    expect(thrown(act)).toMatchObject({
      status: 404,
      code: 'ITEM_NOT_FOUND',
      message: 'Este item não está no carrinho.',
    });
  });
});

describe('totais', () => {
  it('[CA06.3] carrinho vazio tem todos os valores zerados', () => {
    expect(priceCart(emptyCart(), find, NOW)).toEqual({
      items: [],
      coupon: null,
      subtotalCents: 0,
      discountCents: 0,
      shippingCents: 0,
      totalCents: 0,
    });
  });

  it('[CA06.2] total = subtotal - desconto + frete, com as linhas detalhadas', () => {
    expect(priceCart(cartWith({ a: 2, b: 1 }, 'QA10'), find, NOW)).toEqual({
      items: [
        { productId: 'a', name: 'Produto A', unitPriceCents: 5000, quantity: 2, totalCents: 10000 },
        { productId: 'b', name: 'Produto B', unitPriceCents: 3000, quantity: 1, totalCents: 3000 },
      ],
      coupon: 'QA10',
      subtotalCents: 13000,
      discountCents: 1300,
      shippingCents: 2000,
      totalCents: 13700,
    });
  });

  it('[CA05.5] cupom abaixo do mínimo sai da visão do carrinho', () => {
    expect(priceCart(cartWith({ a: 1 }, 'QA10'), find, NOW)).toMatchObject({ coupon: null, discountCents: 0 });
  });

  it('[CA06.1] FRETEZERO zera o frete do carrinho', () => {
    expect(priceCart(cartWith({ a: 1 }, 'FRETEZERO'), find, NOW)).toMatchObject({ shippingCents: 0, totalCents: 5000 });
  });
});

describe('pedido', () => {
  it('[CA07.1] cria pedido CREATED com cópia de itens e valores', () => {
    const order = createOrder({ id: 'o-1', cart: cartWith({ a: 2 }), findProduct: find, now: NOW });
    expect(order).toMatchObject({
      id: 'o-1',
      status: 'CREATED',
      totalCents: 12000,
      createdAt: '2026-03-15T12:00:00.000Z',
    });
    expect(order.items).toHaveLength(1);
  });

  it('[CA07.2] carrinho vazio não gera pedido', () => {
    const act = () => createOrder({ id: 'o-1', cart: emptyCart(), findProduct: find, now: NOW });
    expect(thrown(act)).toMatchObject({ status: 422, code: 'EMPTY_CART', message: 'O carrinho está vazio.' });
  });

  it('[CA07.3] um único item sem estoque impede o pedido', () => {
    const act = () => createOrder({ id: 'o-1', cart: cartWith({ a: 1, b: 5 }), findProduct: find, now: NOW });
    expect(thrown(act)).toMatchObject({ status: 409, code: 'INSUFFICIENT_STOCK' });
  });

  const allowed = {
    'CREATED pay': 'PAID',
    'CREATED cancel': 'CANCELLED',
    'PAID ship': 'SHIPPED',
    'PAID cancel': 'CANCELLED',
  };
  const table = Object.values(STATUS).flatMap((status) =>
    ['pay', 'ship', 'cancel'].map((action) => [status, action, allowed[`${status} ${action}`] ?? null]),
  );

  it.each(table)('[CA08.1] %s + %s => %s', (status, action, expected) => {
    if (expected) {
      expect(nextStatus(status, action)).toBe(expected);
      return;
    }
    expect(thrown(() => nextStatus(status, action))).toMatchObject({
      status: 409,
      code: 'INVALID_TRANSITION',
      message: 'Essa operação não é permitida para a situação atual do pedido.',
    });
  });

  it('[CA08.1] ação desconhecida é uma transição inválida', () => {
    expect(thrown(() => nextStatus('CREATED', 'refund'))).toMatchObject({ code: 'INVALID_TRANSITION' });
    expect([...ACTIONS].sort()).toEqual(['cancel', 'pay', 'ship']);
  });

  const owner = { id: 'u1', role: 'customer' };
  const other = { id: 'u2', role: 'customer' };
  const admin = { id: 'u3', role: 'admin' };
  const forbidden = { status: 403, code: 'FORBIDDEN', message: 'Você não tem permissão para esta operação.' };
  const hidden = { status: 404, code: 'ORDER_NOT_FOUND', message: 'Pedido não encontrado.' };

  it.each([
    ['pay', 'dono', owner, true, null],
    ['cancel', 'dono', owner, true, null],
    ['pay', 'outro usuário', other, true, hidden],
    ['cancel', 'administrador', admin, true, hidden],
    ['pay', 'dono sem pedido', owner, false, hidden],
    ['ship', 'dono', owner, true, forbidden],
    ['ship', 'usuário comum sem pedido', other, false, forbidden],
    ['ship', 'administrador', admin, true, null],
    ['ship', 'administrador sem pedido', admin, false, hidden],
  ])('[CA08.3] %s por %s', (action, _, user, exists, error) => {
    const act = () => assertCanAct(action, { user, order: exists ? {} : undefined, ownerId: exists ? 'u1' : undefined });
    if (error) expect(thrown(act)).toMatchObject(error);
    else expect(act).not.toThrow();
  });
});

import { DomainError, validationError } from './errors.js';
import { discountFor, grantsFreeShipping, retainCoupon } from './coupons.js';
import { lineTotal, shippingFor, sumTotals } from './money.js';

export const QUANTITY_MIN = 1;
export const QUANTITY_MAX = 10;

export const emptyCart = () => ({ items: [], coupon: null });

export function assertQuantity(quantity) {
  if (!Number.isInteger(quantity) || quantity < QUANTITY_MIN || quantity > QUANTITY_MAX) {
    const message = `A quantidade deve ser um número inteiro de ${QUANTITY_MIN} a ${QUANTITY_MAX}.`;
    throw validationError([{ field: 'quantity', message }], message);
  }
}

export function assertStock(product, quantity) {
  if (quantity > product.stock) {
    throw new DomainError(409, 'INSUFFICIENT_STOCK', `Estoque insuficiente para ${product.name}.`);
  }
}

const itemNotFound = () => new DomainError(404, 'ITEM_NOT_FOUND', 'Este item não está no carrinho.');

const findItem = (cart, productId) => cart.items.find((item) => item.productId === productId);

const replaceQuantity = (cart, productId, quantity) => ({
  ...cart,
  items: cart.items.map((item) => (item.productId === productId ? { productId, quantity } : item)),
});

/** CA04.2 e CA04.3: soma quantidades; a regra 1–10 vem antes do estoque. */
export function addItem(cart, product, quantity) {
  assertQuantity(quantity);
  const existing = findItem(cart, product.id);
  const total = (existing?.quantity ?? 0) + quantity;
  assertQuantity(total);
  assertStock(product, total);
  if (existing) return replaceQuantity(cart, product.id, total);
  return { ...cart, items: [...cart.items, { productId: product.id, quantity }] };
}

export function setItemQuantity(cart, productId, quantity, findProduct) {
  assertQuantity(quantity);
  if (!findItem(cart, productId)) throw itemNotFound();
  assertStock(findProduct(productId), quantity);
  return replaceQuantity(cart, productId, quantity);
}

export function removeItem(cart, productId) {
  if (!findItem(cart, productId)) throw itemNotFound();
  return { ...cart, items: cart.items.filter((item) => item.productId !== productId) };
}

export function buildLines(cart, findProduct) {
  return cart.items.map(({ productId, quantity }) => {
    const product = findProduct(productId);
    return {
      productId,
      name: product.name,
      unitPriceCents: product.priceCents,
      quantity,
      totalCents: lineTotal(product.priceCents, quantity),
    };
  });
}

/** Calcula a visão do carrinho (RN05 e RN06), descartando o cupom que deixou de valer. */
export function priceCart(cart, findProduct, now) {
  const items = buildLines(cart, findProduct);
  const subtotalCents = sumTotals(items);
  const coupon = retainCoupon(cart.coupon, subtotalCents, now);
  const discountCents = discountFor(coupon, subtotalCents);
  const shippingCents = shippingFor({
    subtotalCents,
    discountCents,
    itemCount: items.length,
    freeShipping: grantsFreeShipping(coupon),
  });
  const totalCents = subtotalCents - discountCents + shippingCents;
  return { items, coupon, subtotalCents, discountCents, shippingCents, totalCents };
}

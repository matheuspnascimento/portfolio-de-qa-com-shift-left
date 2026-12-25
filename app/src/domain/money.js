export const FREE_SHIPPING_THRESHOLD_CENTS = 20000;
export const SHIPPING_CENTS = 2000;

/** Percentual de um valor em centavos, arredondado para baixo. */
export const percentOf = (cents, percent) => Math.floor((cents * percent) / 100);

export const lineTotal = (unitPriceCents, quantity) => unitPriceCents * quantity;

export const sumTotals = (lines) => lines.reduce((sum, line) => sum + line.totalCents, 0);

export function shippingFor({ subtotalCents, discountCents, itemCount, freeShipping }) {
  if (itemCount === 0 || freeShipping) return 0;
  return subtotalCents - discountCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_CENTS;
}

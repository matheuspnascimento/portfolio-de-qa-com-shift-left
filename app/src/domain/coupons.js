import { DomainError, validationError } from './errors.js';
import { percentOf } from './money.js';

export const COUPONS = Object.freeze({
  QA10: Object.freeze({ code: 'QA10', percent: 10, freeShipping: false, minSubtotalCents: 10000, expiresAt: null }),
  FRETEZERO: Object.freeze({ code: 'FRETEZERO', percent: 0, freeShipping: true, minSubtotalCents: 0, expiresAt: null }),
  NATAL2020: Object.freeze({
    code: 'NATAL2020',
    percent: 20,
    freeShipping: false,
    minSubtotalCents: 0,
    expiresAt: '2020-12-31T23:59:59Z',
  }),
});

/** Válido até o instante de expiração, inclusive. */
export const isExpired = (coupon, now) =>
  coupon.expiresAt !== null && now.getTime() > Date.parse(coupon.expiresAt);

export const meetsMinimum = (coupon, subtotalCents) => subtotalCents >= coupon.minSubtotalCents;

export function findCoupon(code) {
  const key = code.trim().toUpperCase();
  return Object.hasOwn(COUPONS, key) ? COUPONS[key] : null;
}

/** Ordem das regras: existência, validade e só então o mínimo (CA05.1 a CA05.3). */
export function applyCoupon(code, subtotalCents, now) {
  if (typeof code !== 'string') {
    throw validationError([{ field: 'code', message: 'Informe o código do cupom.' }]);
  }
  const coupon = findCoupon(code);
  if (!coupon) throw new DomainError(404, 'COUPON_NOT_FOUND', 'Cupom não encontrado.');
  if (isExpired(coupon, now)) throw new DomainError(422, 'COUPON_EXPIRED', 'Este cupom está expirado.');
  if (!meetsMinimum(coupon, subtotalCents)) {
    throw new DomainError(422, 'COUPON_MIN_NOT_REACHED', 'O subtotal mínimo para este cupom não foi atingido.');
  }
  return coupon.code;
}

/** CA05.5: devolve o código se o cupom continua valendo, senão `null`. */
export function retainCoupon(code, subtotalCents, now) {
  if (code === null) return null;
  const coupon = COUPONS[code];
  return !isExpired(coupon, now) && meetsMinimum(coupon, subtotalCents) ? code : null;
}

export const discountFor = (code, subtotalCents) =>
  code === null ? 0 : percentOf(subtotalCents, COUPONS[code].percent);

export const grantsFreeShipping = (code) => code !== null && COUPONS[code].freeShipping;

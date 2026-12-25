import { describe, expect, it } from 'vitest';
import {
  applyCoupon,
  discountFor,
  findCoupon,
  grantsFreeShipping,
  retainCoupon,
} from '../../src/domain/coupons.js';
import { percentOf, shippingFor } from '../../src/domain/money.js';

const NOW = new Date('2026-03-15T12:00:00Z');
const BEFORE_EXPIRY = new Date('2020-12-31T23:59:59Z');
const AFTER_EXPIRY = new Date('2020-12-31T23:59:59.001Z');

const thrown = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('deveria ter lançado');
};

describe('cupons', () => {
  it.each(['QA10', 'qa10', '  Qa10  '])('[CA05.1] "%s" é reconhecido como QA10', (code) => {
    expect(applyCoupon(code, 10000, NOW)).toBe('QA10');
  });

  it.each(['XYZ', '', 'toString', '__proto__', 'QA 10'])('[CA05.1] código desconhecido "%s"', (code) => {
    expect(findCoupon(code)).toBeNull();
    expect(thrown(() => applyCoupon(code, 50000, NOW))).toMatchObject({
      status: 404,
      code: 'COUPON_NOT_FOUND',
      message: 'Cupom não encontrado.',
    });
  });

  it.each([undefined, null, 10, ['QA10']])('[CA05.1] código que não é texto (%j) é inválido', (code) => {
    expect(thrown(() => applyCoupon(code, 50000, NOW))).toMatchObject({
      status: 400,
      details: [{ field: 'code', message: 'Informe o código do cupom.' }],
    });
  });

  it('[CA05.2] NATAL2020 vale até o instante de expiração', () => {
    expect(applyCoupon('natal2020', 1, BEFORE_EXPIRY)).toBe('NATAL2020');
  });

  it('[CA05.2] NATAL2020 expira depois de 2020-12-31T23:59:59Z', () => {
    expect(thrown(() => applyCoupon('NATAL2020', 100, AFTER_EXPIRY))).toMatchObject({
      status: 422,
      code: 'COUPON_EXPIRED',
      message: 'Este cupom está expirado.',
    });
  });

  it.each([
    ['QA10', 9999],
    ['QA10', 0],
  ])('[CA05.3] %s com subtotal %i não atinge o mínimo', (code, subtotal) => {
    expect(thrown(() => applyCoupon(code, subtotal, NOW))).toMatchObject({
      status: 422,
      code: 'COUPON_MIN_NOT_REACHED',
      message: 'O subtotal mínimo para este cupom não foi atingido.',
    });
  });

  it.each([
    ['QA10', 10000],
    ['QA10', 10001],
    ['FRETEZERO', 0],
  ])('[CA05.3] %s com subtotal %i é aceito', (code, subtotal) => {
    expect(applyCoupon(code, subtotal, NOW)).toBe(code);
  });

  it.each([
    ['QA10', 10000, NOW, 'QA10'],
    ['QA10', 9999, NOW, null],
    ['FRETEZERO', 0, NOW, 'FRETEZERO'],
    ['NATAL2020', 500, BEFORE_EXPIRY, 'NATAL2020'],
    ['NATAL2020', 500, AFTER_EXPIRY, null],
    [null, 500, NOW, null],
  ])('[CA05.5] cupom %s com subtotal %i resulta em %s', (code, subtotal, now, expected) => {
    expect(retainCoupon(code, subtotal, now)).toBe(expected);
  });

  it.each([
    ['QA10', 10000, 1000, false],
    ['QA10', 10009, 1000, false],
    ['QA10', 10010, 1001, false],
    ['NATAL2020', 999, 199, false],
    ['FRETEZERO', 50000, 0, true],
    [null, 50000, 0, false],
  ])('[CA06.2] %s sobre %i: desconto %i, frete grátis %s', (code, subtotal, discount, free) => {
    expect(discountFor(code, subtotal)).toBe(discount);
    expect(grantsFreeShipping(code)).toBe(free);
  });
});

describe('frete', () => {
  it.each([
    [19999, 0, 2000],
    [20000, 0, 0],
    [20001, 0, 0],
    [22222, 2222, 0],
    [22221, 2222, 2000],
  ])('[CA06.1] subtotal %i e desconto %i: frete %i', (subtotalCents, discountCents, expected) => {
    expect(shippingFor({ subtotalCents, discountCents, itemCount: 1, freeShipping: false })).toBe(expected);
  });

  it('[CA06.1] FRETEZERO zera o frete', () => {
    expect(shippingFor({ subtotalCents: 1, discountCents: 0, itemCount: 1, freeShipping: true })).toBe(0);
  });

  it('[CA06.3] carrinho vazio não paga frete', () => {
    expect(shippingFor({ subtotalCents: 0, discountCents: 0, itemCount: 0, freeShipping: false })).toBe(0);
  });

  it('[CA06.2] percentual arredonda para baixo', () => {
    expect(percentOf(199, 10)).toBe(19);
  });
});

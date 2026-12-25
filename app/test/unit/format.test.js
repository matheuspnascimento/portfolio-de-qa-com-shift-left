import { describe, expect, it } from 'vitest';
import { STATUS_LABELS, formatMoney } from '../../public/js/format.js';

describe('formatação da interface', () => {
  it.each([
    [0, 'R$ 0,00'],
    [5, 'R$ 0,05'],
    [123456, 'R$ 1.234,56'],
    [100000000, 'R$ 1.000.000,00'],
  ])('[CA06.2] %i centavos é exibido como %s', (cents, text) => {
    expect(formatMoney(cents)).toBe(text);
  });

  it('[CA08.1] situações do pedido em português', () => {
    expect(STATUS_LABELS).toEqual({ CREATED: 'Criado', PAID: 'Pago', SHIPPED: 'Enviado', CANCELLED: 'Cancelado' });
  });
});

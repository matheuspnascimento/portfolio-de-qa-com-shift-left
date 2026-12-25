/** Centavos para `R$ 1.234,56`, com espaço comum (o Intl usaria espaço não separável). */
export function formatMoney(cents) {
  const reais = String(Math.trunc(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${reais},${String(cents % 100).padStart(2, '0')}`;
}

export const STATUS_LABELS = Object.freeze({
  CREATED: 'Criado',
  PAID: 'Pago',
  SHIPPED: 'Enviado',
  CANCELLED: 'Cancelado',
});

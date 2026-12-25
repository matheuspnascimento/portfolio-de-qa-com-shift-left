export class OrdersPage {
  constructor(page) {
    this.page = page;
    this.empty = page.getByTestId('orders-empty');
    this.rows = page.getByTestId('order-row');
  }

  row(orderId) {
    const root = orderId
      ? this.rows.and(this.page.locator(`[data-order-id="${orderId}"]`))
      : this.rows;
    return {
      root,
      status: root.getByTestId('order-status'),
      total: root.getByTestId('order-total'),
      pay: root.getByTestId('order-pay'),
      cancel: root.getByTestId('order-cancel'),
    };
  }
}

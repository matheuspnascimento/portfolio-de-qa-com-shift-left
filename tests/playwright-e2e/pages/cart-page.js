export class CartPage {
  constructor(page) {
    this.page = page;
    this.empty = page.getByTestId('cart-empty');
    this.items = page.getByTestId('cart-item');
    this.couponInput = page.getByTestId('coupon-input');
    this.couponApply = page.getByTestId('coupon-apply');
    this.couponApplied = page.getByTestId('coupon-applied');
    this.couponRemove = page.getByTestId('coupon-remove');
    this.subtotal = page.getByTestId('subtotal');
    this.discount = page.getByTestId('discount');
    this.shipping = page.getByTestId('shipping');
    this.total = page.getByTestId('total');
    this.checkout = page.getByTestId('checkout');
  }

  item(product) {
    const root = this.items.and(this.page.locator(`[data-product-id="${product.id}"]`));
    return {
      root,
      name: root.getByTestId('item-name'),
      quantity: root.getByTestId('item-quantity'),
      total: root.getByTestId('item-total'),
      remove: root.getByTestId('item-remove'),
    };
  }

  /** O carrinho salva a quantidade no evento `change`, disparado ao sair do campo. */
  async setQuantity(product, quantity) {
    const input = this.item(product).quantity;
    await input.fill(String(quantity));
    await input.blur();
  }

  async applyCoupon(code) {
    await this.couponInput.fill(code);
    await this.couponApply.click();
  }
}

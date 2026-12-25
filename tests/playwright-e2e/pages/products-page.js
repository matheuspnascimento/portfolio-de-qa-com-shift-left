export class ProductsPage {
  constructor(page) {
    this.page = page;
    this.searchInput = page.getByTestId('search-input');
    this.categorySelect = page.getByTestId('category-select');
    this.searchSubmit = page.getByTestId('search-submit');
    this.emptyState = page.getByTestId('empty-state');
    this.cards = page.getByTestId('product-card');
  }

  async search(term) {
    await this.searchInput.fill(term);
    await this.searchSubmit.click();
  }

  card(product) {
    const root = this.cards.and(this.page.locator(`[data-product-id="${product.id}"]`));
    return {
      root,
      name: root.getByTestId('product-name'),
      price: root.getByTestId('product-price'),
      stock: root.getByTestId('product-stock'),
      add: root.getByTestId('add-to-cart'),
    };
  }
}

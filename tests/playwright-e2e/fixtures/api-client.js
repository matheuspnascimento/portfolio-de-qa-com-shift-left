import { expect } from '@playwright/test';
import { ADMIN } from '../utils/env.js';
import { newUserData, uid } from '../utils/data.js';

/** Cliente da API usado apenas para preparar e conferir estado. */
export class ApiClient {
  constructor(request) {
    this.request = request;
  }

  send(method, path, { token, data } = {}) {
    return this.request.fetch(`api/${path}`, {
      method,
      data,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  }

  async #ok(method, path, options, status = 200) {
    const response = await this.send(method, path, options);
    expect(response.status(), `${method} /api/${path}: ${await response.text()}`).toBe(status);
    return response.json();
  }

  async createUser(overrides = {}) {
    const data = { ...newUserData(), ...overrides };
    const session = await this.#ok('POST', 'users', { data }, 201);
    return { ...data, token: session.token, id: session.user.id };
  }

  async createProduct({ name = `Produto ${uid()}`, priceCents = 5000, stock = 20, category } = {}) {
    const data = { name, priceCents, stock, ...(category && { category }) };
    return this.#ok('POST', 'test-support/products', { data }, 201);
  }

  getProduct(id) {
    return this.#ok('GET', `products/${id}`);
  }

  addToCart(user, product, quantity = 1) {
    return this.#ok('POST', 'cart/items', { token: user.token, data: { productId: product.id, quantity } });
  }

  getCart(user) {
    return this.#ok('GET', 'cart', { token: user.token });
  }

  createOrder(user) {
    return this.#ok('POST', 'orders', { token: user.token }, 201);
  }

  listOrders(user) {
    return this.#ok('GET', 'orders', { token: user.token });
  }

  payOrder(user, order) {
    return this.#ok('POST', `orders/${order.id}/pay`, { token: user.token });
  }

  async shipOrder(order) {
    const session = await this.#ok('POST', 'auth/login', { data: ADMIN });
    return this.#ok('POST', `orders/${order.id}/ship`, { token: session.token });
  }
}

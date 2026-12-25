import { createApp } from '../../src/app.js';
import { call } from './contract.js';

export const ADMIN = { email: 'admin@lojaqa.test', password: 'Admin1234' };
export const NOW = new Date('2026-03-15T12:00:00Z');

export function makeShop(options = {}) {
  const clock = { now: NOW };
  const app = createApp({ clock: () => clock.now, enableTestSupport: true, admin: ADMIN, ...options });
  let users = 0;

  const api = (method, template, opts) => call(app, method, template, opts);

  const register = async (name = 'Maria Silva') => {
    const email = `cliente${++users}@lojaqa.test`;
    const response = await api('post', '/users', { body: { name, email, password: 'senha1234' } });
    return { email, password: 'senha1234', token: response.body.token, user: response.body.user };
  };

  const login = (email, password) => api('post', '/auth/login', { body: { email, password } });

  const product = async (priceCents, stock = 1000) => {
    const body = { name: `Item ${priceCents}`, priceCents, stock };
    return (await api('post', '/test-support/products', { body })).body;
  };

  const add = (token, productId, quantity = 1) =>
    api('post', '/cart/items', { token, body: { productId, quantity } });

  const order = (token) => api('post', '/orders', { token });

  const act = (token, id, action) => api('post', '/orders/{id}/{action}', { token, params: { id, action } });

  return { app, clock, api, register, login, product, add, order, act };
}

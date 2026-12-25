import { CartPage } from './cart-page.js';
import { LoginPage } from './login-page.js';
import { OrdersPage } from './orders-page.js';
import { ProductsPage } from './products-page.js';
import { RegisterPage } from './register-page.js';

export class App {
  constructor(page) {
    this.page = page;
    this.login = new LoginPage(page);
    this.register = new RegisterPage(page);
    this.products = new ProductsPage(page);
    this.cart = new CartPage(page);
    this.orders = new OrdersPage(page);
    this.navProducts = page.getByTestId('nav-products');
    this.navCart = page.getByTestId('nav-cart');
    this.navOrders = page.getByTestId('nav-orders');
    this.navLogin = page.getByTestId('nav-login');
    this.cartCount = page.getByTestId('cart-count');
    this.userName = page.getByTestId('user-name');
    this.logout = page.getByTestId('logout');
    this.toast = page.getByTestId('toast');
    this.error = page.getByTestId('error-message');
  }

  goto(route = 'products') {
    return this.page.goto(`./#/${route}`);
  }

  sessionItem(key) {
    return this.page.evaluate((k) => window.sessionStorage.getItem(k), key);
  }
}

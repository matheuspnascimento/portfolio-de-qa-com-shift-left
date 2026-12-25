import { api, FRIENDLY_MESSAGE, ApiError } from './api.js';
import { clearSession, getToken, getUserName } from './session.js';
import { icon } from './art.js';
import { clearError, clearToast, el, showError } from './ui.js';
import { loginView, registerView } from './views/auth.js';
import { cartView } from './views/cart.js';
import { ordersView } from './views/orders.js';
import { productsView } from './views/products.js';

const ROUTES = {
  '#/products': { view: productsView, title: 'Produtos' },
  '#/register': { view: registerView, title: 'Criar conta' },
  '#/login': { view: loginView, title: 'Entrar' },
  '#/cart': { view: cartView, title: 'Carrinho', protected: true },
  '#/orders': { view: ordersView, title: 'Meus pedidos', protected: true },
};

const main = document.getElementById('conteudo');
let cartCount = 0;
let generation = 0;
// Destino de um redirecionamento da própria aplicação; o toast só sobrevive a esse tipo de navegação.
let redirect = null;

function go(hash) {
  if (location.hash === hash) return renderRoute();
  redirect = hash;
  location.hash = hash;
}

function setCartCount(cart) {
  cartCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  renderNav();
}

function navLink(hash, label, testid, iconName, ...extra) {
  const current = (ROUTES[location.hash] ? location.hash : '#/products') === hash;
  return el(
    'a',
    { href: hash, testid, class: 'nav-link', 'aria-current': current ? 'page' : null },
    icon(iconName),
    el('span', { class: 'nav-label', text: label }),
    ...extra,
  );
}

function renderNav() {
  const logged = Boolean(getToken());
  const count = el('span', { class: 'badge', testid: 'cart-count', text: String(cartCount) });
  document.getElementById('nav').replaceChildren(
    ...[
      navLink('#/products', 'Produtos', 'nav-products', 'store'),
      navLink('#/orders', 'Pedidos', 'nav-orders', 'orders'),
      navLink('#/cart', 'Carrinho', 'nav-cart', 'cart', count),
      !logged && navLink('#/login', 'Entrar', 'nav-login', 'user'),
      logged && el('span', { class: 'user' }, icon('user'), el('span', { testid: 'user-name', text: getUserName() })),
      logged && el('button', { type: 'button', class: 'quiet', testid: 'logout', text: 'Sair', onclick: logout }),
    ].filter(Boolean),
  );
}

function endSession() {
  clearSession();
  cartCount = 0;
  renderNav();
}

async function logout() {
  try {
    await api('POST', '/auth/logout');
  } catch (error) {
    if (error.status !== 401) return showError(error.message);
  }
  endSession();
  go('#/products');
}

async function refreshCart() {
  if (!getToken()) return;
  try {
    setCartCount(await api('GET', '/cart'));
  } catch (error) {
    if (error.status === 401) endSession();
    else showError(error.message);
  }
}

/** Executa uma ação de tela com tratamento de erro único; ignora telas já abandonadas. */
function runner(current) {
  return async (action, control) => {
    clearError();
    if (control) control.disabled = true;
    try {
      await action();
    } catch (error) {
      if (current !== generation) return;
      if (error.status === 401 && getToken()) {
        endSession();
        go('#/login');
      } else {
        showError(error instanceof ApiError ? error.message : FRIENDLY_MESSAGE);
      }
    } finally {
      if (control) control.disabled = false;
    }
  };
}

function renderRoute() {
  const hash = ROUTES[location.hash] ? location.hash : '#/products';
  const route = ROUTES[hash];
  if (route.protected && !getToken()) return go('#/login');
  const current = ++generation;
  clearError();
  renderNav();
  const view = el('div');
  main.replaceChildren(view);
  document.title = `${route.title} · LojaQA`;
  route.view({ view, go, setCartCount, refreshCart, run: runner(current) });
}

// O roteamento usa o hash, então o atalho de acessibilidade não pode alterá-lo.
document.getElementById('skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});

window.addEventListener('hashchange', () => {
  if (location.hash !== redirect) clearToast();
  redirect = null;
  renderRoute();
  const heading = main.querySelector('h1');
  heading?.setAttribute('tabindex', '-1');
  heading?.focus();
});

renderRoute();
refreshCart();

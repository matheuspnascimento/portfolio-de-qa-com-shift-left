import { fileURLToPath } from 'node:url';
import express from 'express';
import { assertNotLocked, registerAttempt } from './domain/account-lock.js';
import { addItem, emptyCart, priceCart, removeItem, setItemQuantity } from './domain/cart.js';
import { applyCoupon } from './domain/coupons.js';
import { DomainError } from './domain/errors.js';
import { ACTIONS, STATUS, assertCanAct, createOrder, nextStatus, orderNotFound } from './domain/order.js';
import { filterProducts, validateCredentials, validateNewProduct, validateNewUser } from './domain/validation.js';
import { createToken, hashPassword, hashPasswordSync, verifyPassword } from './security.js';
import { createStore } from './store.js';

const PUBLIC_DIR = fileURLToPath(new URL('../public', import.meta.url));

const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
};

const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });
const queryText = (value) => (typeof value === 'string' ? value : undefined);
const notFound = () => new DomainError(404, 'NOT_FOUND', 'Recurso não encontrado.');
const invalidCredentials = () => new DomainError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos.');
const emailTaken = () => new DomainError(409, 'EMAIL_TAKEN', 'Este e-mail já está cadastrado.');

function toErrorResponse(error) {
  if (error instanceof DomainError) {
    const { status, code, message, details } = error;
    return { status, body: { error: { code, message, ...(details && { details }) } } };
  }
  // Erros de leitura da requisição (JSON malformado, URL inválida, corpo grande demais).
  if (error.status >= 400 && error.status < 500) {
    return {
      status: error.status,
      body: { error: { code: 'VALIDATION_ERROR', message: 'A requisição enviada é inválida.' } },
    };
  }
  return {
    status: 500,
    body: { error: { code: 'INTERNAL_ERROR', message: 'Erro interno. Tente novamente mais tarde.' } },
  };
}

function createApiRouter({ store, clock, enableTestSupport }) {
  const api = express.Router();
  const json = express.json({ limit: '10kb' });
  // Gasta o mesmo tempo de verificação quando o e-mail não existe (CA02.2).
  const decoyPassword = hashPasswordSync(createToken());

  const authenticate = (req, res, next) => {
    const [scheme, token] = (req.get('authorization') ?? '').split(' ');
    const user = scheme === 'Bearer' ? store.findUserByToken(token) : undefined;
    if (!user) throw new DomainError(401, 'UNAUTHENTICATED', 'Faça login para continuar.');
    req.user = user;
    req.token = token;
    next();
  };

  const openSession = (user) => {
    const token = createToken();
    store.saveToken(token, user.id);
    return { token, user: publicUser(user) };
  };

  const requireProduct = (id) => {
    const product = store.findProduct(id);
    if (!product) throw new DomainError(404, 'PRODUCT_NOT_FOUND', 'Produto não encontrado.');
    return product;
  };

  // Recalcula e persiste, para que o cupom descartado não volte sozinho (CA05.5).
  const respondCart = (res, userId, cart) => {
    const view = priceCart(cart, store.findProduct, clock());
    store.saveCart(userId, { items: cart.items, coupon: view.coupon });
    res.json(view);
  };

  api.get('/health', (req, res) => res.json({ status: 'ok' }));

  api.post('/users', json, async (req, res) => {
    const { name, email, password } = validateNewUser(req.body);
    if (store.findUserByEmail(email)) throw emailTaken();
    const credentials = await hashPassword(password);
    // Nova checagem: outro cadastro pode ter terminado durante o hash.
    if (store.findUserByEmail(email)) throw emailTaken();
    const user = store.addUser({ name, email, role: 'customer', credentials });
    res.status(201).json(openSession(user));
  });

  api.post('/auth/login', json, async (req, res) => {
    const { email, password } = validateCredentials(req.body);
    const user = store.findUserByEmail(email);
    if (user) assertNotLocked(user.lock);
    const valid = await verifyPassword(password, user?.credentials ?? decoyPassword);
    if (!user) throw invalidCredentials();
    // Tentativas simultâneas: o bloqueio pode ter ocorrido durante o hash.
    assertNotLocked(user.lock);
    user.lock = registerAttempt(user.lock, valid);
    if (!valid) throw invalidCredentials();
    res.json(openSession(user));
  });

  api.post('/auth/logout', authenticate, (req, res) => {
    store.revokeToken(req.token);
    res.status(204).end();
  });

  api.get('/products', (req, res) => {
    const filters = { q: queryText(req.query.q), category: queryText(req.query.category) };
    res.json(filterProducts(store.listProducts(), filters));
  });

  api.get('/products/:id', (req, res) => res.json(requireProduct(req.params.id)));

  api.get('/cart', authenticate, (req, res) => respondCart(res, req.user.id, store.getCart(req.user.id)));

  api.post('/cart/items', authenticate, json, (req, res) => {
    const { productId, quantity } = req.body ?? {};
    if (typeof productId !== 'string') {
      const details = [{ field: 'productId', message: 'Informe o produto.' }];
      throw new DomainError(400, 'VALIDATION_ERROR', 'Informe o produto.', details);
    }
    const product = requireProduct(productId);
    respondCart(res, req.user.id, addItem(store.getCart(req.user.id), product, quantity));
  });

  api
    .route('/cart/items/:id')
    .put(authenticate, json, (req, res) => {
      const cart = store.getCart(req.user.id);
      const updated = setItemQuantity(cart, req.params.id, req.body?.quantity, store.findProduct);
      respondCart(res, req.user.id, updated);
    })
    .delete(authenticate, (req, res) => {
      respondCart(res, req.user.id, removeItem(store.getCart(req.user.id), req.params.id));
    });

  api
    .route('/cart/coupon')
    .post(authenticate, json, (req, res) => {
      const cart = store.getCart(req.user.id);
      const now = clock();
      const { subtotalCents } = priceCart(cart, store.findProduct, now);
      const coupon = applyCoupon(req.body?.code, subtotalCents, now);
      respondCart(res, req.user.id, { ...cart, coupon });
    })
    .delete(authenticate, (req, res) => {
      respondCart(res, req.user.id, { ...store.getCart(req.user.id), coupon: null });
    });

  api
    .route('/orders')
    .get(authenticate, (req, res) => res.json(store.listOrders(req.user.id)))
    // Sem `await` entre a validação e as alterações: a operação é atômica (CA07.3).
    .post(authenticate, (req, res) => {
      const cart = store.getCart(req.user.id);
      const order = createOrder({
        id: store.nextOrderId(),
        cart,
        findProduct: store.findProduct,
        now: clock(),
      });
      for (const { productId, quantity } of order.items) store.findProduct(productId).stock -= quantity;
      store.saveOrder(req.user.id, order);
      store.saveCart(req.user.id, emptyCart());
      res.status(201).json(order);
    });

  api.get('/orders/:id', authenticate, (req, res) => {
    const entry = store.findOrder(req.params.id);
    if (!entry || entry.ownerId !== req.user.id) throw orderNotFound();
    res.json(entry.order);
  });

  api.post('/orders/:id/:action', authenticate, (req, res) => {
    const { id, action } = req.params;
    if (!ACTIONS.includes(action)) throw notFound();
    const entry = store.findOrder(id);
    assertCanAct(action, { user: req.user, order: entry?.order, ownerId: entry?.ownerId });
    const { order } = entry;
    order.status = nextStatus(order.status, action);
    if (order.status === STATUS.CANCELLED) {
      for (const { productId, quantity } of order.items) store.findProduct(productId).stock += quantity;
    }
    res.json(order);
  });

  if (enableTestSupport) {
    api.post('/test-support/products', json, (req, res) => {
      res.status(201).json(store.addProduct(validateNewProduct(req.body)));
    });
  }

  api.use(() => {
    throw notFound();
  });

  return api;
}

/**
 * @param {object} [options]
 * @param {() => Date} [options.clock] relógio injetável
 * @param {boolean} [options.enableTestSupport] habilita /api/test-support
 * @param {{email: string, password: string}} [options.admin] administrador inicial
 */
export function createApp({ clock = () => new Date(), enableTestSupport = false, admin } = {}) {
  const store = createStore();
  if (admin) {
    store.addUser({
      name: 'Administrador',
      email: admin.email.trim().toLowerCase(),
      role: 'admin',
      credentials: hashPasswordSync(admin.password),
    });
  }

  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set(SECURITY_HEADERS);
    next();
  });
  app.use('/api', createApiRouter({ store, clock, enableTestSupport }));
  app.use(express.static(PUBLIC_DIR));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const { status, body } = toErrorResponse(error);
    if (status === 500) console.error(error);
    res.status(status).json(body);
  });
  return app;
}

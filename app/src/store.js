import { newLock } from './domain/account-lock.js';
import { emptyCart } from './domain/cart.js';

const SEED = [
  ['Fone de Ouvido Bluetooth', 'eletronicos', 15990],
  ['Mouse Óptico Sem Fio', 'eletronicos', 4990],
  ['Teclado Mecânico', 'eletronicos', 25000],
  ['Cafeteira Elétrica', 'casa', 18990],
  ['Luminária de Mesa', 'casa', 8990],
  ['Jogo de Panelas Antiaderentes', 'casa', 32990],
  ['Livro Testes de Software na Prática', 'livros', 7500],
  ['Livro Introdução à Automação', 'livros', 5000],
  ['Caderno de Anotações', 'livros', 1999],
  ['Câmera de Segurança (esgotada)', 'eletronicos', 21990, 0],
];

const sequence = (prefix) => {
  let last = 0;
  return () => `${prefix}-${String(++last).padStart(3, '0')}`;
};

/** Armazenamento em memória: tudo se perde ao reiniciar o processo. */
export function createStore() {
  const products = new Map();
  const users = new Map();
  const userIdsByEmail = new Map();
  const tokens = new Map();
  const carts = new Map();
  const orders = new Map();
  const nextProductId = sequence('p');
  const nextUserId = sequence('u');
  const nextOrderId = sequence('o');

  const addProduct = (data) => {
    const product = { id: nextProductId(), ...data };
    products.set(product.id, product);
    return product;
  };
  for (const [name, category, priceCents, stock = 1000] of SEED) {
    addProduct({ name, category, priceCents, stock });
  }

  return {
    addProduct,
    nextOrderId,
    listProducts: () => [...products.values()],
    findProduct: (id) => products.get(id),

    addUser(data) {
      const user = { id: nextUserId(), ...data, lock: newLock() };
      users.set(user.id, user);
      userIdsByEmail.set(user.email, user.id);
      return user;
    },
    findUserByEmail: (email) => users.get(userIdsByEmail.get(email)),

    saveToken: (token, userId) => tokens.set(token, userId),
    revokeToken: (token) => tokens.delete(token),
    findUserByToken: (token) => users.get(tokens.get(token)),

    getCart: (userId) => carts.get(userId) ?? emptyCart(),
    saveCart: (userId, cart) => carts.set(userId, cart),

    saveOrder: (ownerId, order) => orders.set(order.id, { ownerId, order }),
    findOrder: (id) => orders.get(id),
    listOrders: (ownerId) =>
      [...orders.values()]
        .filter((entry) => entry.ownerId === ownerId)
        .map((entry) => entry.order)
        .reverse(),
  };
}

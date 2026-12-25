import { validationError } from './errors.js';

export const NAME_MIN = 3;
export const NAME_MAX = 60;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 64;
export const EMAIL_MAX = 254;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

const asText = (value) => (typeof value === 'string' ? value : '');
const length = (text) => [...text].length;
const isBetween = (number, min, max) => number >= min && number <= max;

export const normalizeEmail = (email) => asText(email).trim().toLowerCase();

const fieldError = (field, message) => ({ field, message });

function assertNoErrors(details) {
  if (details.length > 0) throw validationError(details);
}

/** CA01: devolve os dados normalizados ou lança com TODOS os campos inválidos. */
export function validateNewUser(input) {
  const name = asText(input?.name).trim();
  const email = normalizeEmail(input?.email);
  const password = asText(input?.password);
  const details = [];

  if (!isBetween(length(name), NAME_MIN, NAME_MAX)) {
    details.push(fieldError('name', `O nome deve ter de ${NAME_MIN} a ${NAME_MAX} caracteres.`));
  }
  if (email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email)) {
    details.push(fieldError('email', 'Informe um e-mail válido.'));
  }
  if (
    !isBetween(length(password), PASSWORD_MIN, PASSWORD_MAX) ||
    !/\p{L}/u.test(password) ||
    !/\d/.test(password)
  ) {
    details.push(
      fieldError(
        'password',
        `A senha deve ter de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres, com ao menos uma letra e um dígito.`,
      ),
    );
  }
  assertNoErrors(details);
  return { name, email, password };
}

export function validateCredentials(input) {
  const email = normalizeEmail(input?.email);
  const password = asText(input?.password);
  const details = [];
  if (email === '') details.push(fieldError('email', 'Informe o e-mail.'));
  if (password === '') details.push(fieldError('password', 'Informe a senha.'));
  assertNoErrors(details);
  return { email, password };
}

/** Massa de dados do suporte a testes. */
export function validateNewProduct(input) {
  const name = asText(input?.name).trim();
  const category = input?.category === undefined ? 'teste' : asText(input.category).trim();
  const priceCents = input?.priceCents;
  const stock = input?.stock;
  const details = [];
  if (name === '') details.push(fieldError('name', 'Informe o nome.'));
  if (category === '') details.push(fieldError('category', 'Informe a categoria.'));
  if (!Number.isSafeInteger(priceCents) || priceCents < 1) {
    details.push(fieldError('priceCents', 'O preço deve ser um inteiro em centavos, a partir de 1.'));
  }
  if (!Number.isSafeInteger(stock) || stock < 0) {
    details.push(fieldError('stock', 'O estoque deve ser um inteiro, a partir de 0.'));
  }
  assertNoErrors(details);
  return { name, category, priceCents, stock };
}

export function normalizeSearch(text) {
  return asText(text)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

/** CA03.2 e CA03.3: `q` ignora caixa e acentos; `category` é igualdade exata. */
export function filterProducts(products, { q, category } = {}) {
  const term = normalizeSearch(q);
  return products.filter(
    (product) =>
      normalizeSearch(product.name).includes(term) && (!category || product.category === category),
  );
}

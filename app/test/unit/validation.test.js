import { describe, expect, it } from 'vitest';
import {
  filterProducts,
  normalizeEmail,
  normalizeSearch,
  validateCredentials,
  validateNewProduct,
  validateNewUser,
} from '../../src/domain/validation.js';

const valid = { name: 'Maria', email: 'maria@lojaqa.test', password: 'senha123' };

function fieldsWithError(fn) {
  try {
    fn();
  } catch (error) {
    expect(error).toMatchObject({ name: 'DomainError', status: 400, code: 'VALIDATION_ERROR' });
    expect(error.message).toBe('Dados inválidos. Verifique os campos.');
    for (const detail of error.details) expect(detail.message.length).toBeGreaterThan(5);
    return error.details.map((detail) => detail.field);
  }
  return [];
}

describe('cadastro', () => {
  it.each([
    [2, false],
    [3, true],
    [4, true],
    [59, true],
    [60, true],
    [61, false],
  ])('[CA01.1] nome com %i caracteres: válido = %s', (size, ok) => {
    const errors = fieldsWithError(() => validateNewUser({ ...valid, name: 'a'.repeat(size) }));
    expect(errors).toEqual(ok ? [] : ['name']);
  });

  it('[CA01.1] o nome é medido e devolvido após o trim', () => {
    expect(validateNewUser({ ...valid, name: '  Ana  ' }).name).toBe('Ana');
    expect(fieldsWithError(() => validateNewUser({ ...valid, name: '  ab  ' }))).toEqual(['name']);
  });

  it.each([
    'sem-arroba',
    'a@semponto',
    'a b@x.com',
    'a@@x.com',
    '@x.com',
    'a@.com',
    'a@x.',
    'a@x..com',
    'x a@y.com',
    'a@y.com b',
    'x@y@z.com',
    '',
  ])('[CA01.2] e-mail inválido "%s" é rejeitado', (email) => {
    expect(fieldsWithError(() => validateNewUser({ ...valid, email }))).toEqual(['email']);
  });

  it.each(['a@x.co', 'nome.sobrenome+tag@sub.dominio.com.br'])('[CA01.2] e-mail válido "%s" é aceito', (email) => {
    expect(validateNewUser({ ...valid, email }).email).toBe(email);
  });

  it.each([
    [254, []],
    [255, ['email']],
  ])('[CA01.2] e-mail com %i caracteres', (size, expected) => {
    const email = `${'a'.repeat(size - '@x.com'.length)}@x.com`;
    expect(fieldsWithError(() => validateNewUser({ ...valid, email }))).toEqual(expected);
  });

  it('[CA01.2] o e-mail é normalizado com trim e minúsculas', () => {
    expect(normalizeEmail('  Maria@LojaQA.Test ')).toBe('maria@lojaqa.test');
    expect(validateNewUser({ ...valid, email: ' A@X.COM ' }).email).toBe('a@x.com');
  });

  it.each([
    ['7 caracteres', 'abcde12', false],
    ['8 caracteres', 'abcdef12', true],
    ['64 caracteres', `${'a'.repeat(63)}1`, true],
    ['65 caracteres', `${'a'.repeat(64)}1`, false],
    ['sem dígito', 'abcdefgh', false],
    ['sem letra', '12345678', false],
    ['letra acentuada', 'ééééééé1', true],
  ])('[CA01.3] senha com %s: válida = %s', (_, password, ok) => {
    const errors = fieldsWithError(() => validateNewUser({ ...valid, password }));
    expect(errors).toEqual(ok ? [] : ['password']);
  });

  it.each([undefined, null, {}, { name: 123, email: [], password: true }])(
    '[CA01.4] entrada %j lista todos os campos com erro',
    (input) => {
      expect(fieldsWithError(() => validateNewUser(input))).toEqual(['name', 'email', 'password']);
    },
  );

  it('[CA01.4] os tipos errados não são convertidos em texto', () => {
    const input = { ...valid, password: ['abcdefg1'] };
    expect(fieldsWithError(() => validateNewUser(input))).toEqual(['password']);
  });
});

describe('credenciais e massa de teste', () => {
  it('[CA02.1] normaliza o e-mail do login', () => {
    expect(validateCredentials({ email: ' A@X.com ', password: ' x ' })).toEqual({ email: 'a@x.com', password: ' x ' });
  });

  it.each([
    [{}, ['email', 'password']],
    [undefined, ['email', 'password']],
    [{ email: 'a@x.com' }, ['password']],
    [{ password: 'x' }, ['email']],
  ])('[CA02.1] login incompleto %j é inválido', (input, expected) => {
    expect(fieldsWithError(() => validateCredentials(input))).toEqual(expected);
  });

  const product = { name: ' Caneca ', priceCents: 1, stock: 0 };

  it('[CA04.3] produto de teste aceita os limites e usa a categoria padrão', () => {
    expect(validateNewProduct(product)).toEqual({ name: 'Caneca', category: 'teste', priceCents: 1, stock: 0 });
    expect(validateNewProduct({ ...product, category: ' casa ' }).category).toBe('casa');
  });

  it.each([
    [{ name: '  ' }, ['name']],
    [{ category: '' }, ['category']],
    [{ category: 5 }, ['category']],
    [{ priceCents: 0 }, ['priceCents']],
    [{ priceCents: 1.5 }, ['priceCents']],
    [{ priceCents: '10' }, ['priceCents']],
    [{ stock: -1 }, ['stock']],
    [{ stock: 1.5 }, ['stock']],
  ])('[CA04.3] produto de teste inválido %j', (change, expected) => {
    expect(fieldsWithError(() => validateNewProduct({ ...product, ...change }))).toEqual(expected);
  });

  it('[CA04.3] produto de teste sem corpo lista os campos obrigatórios', () => {
    expect(fieldsWithError(() => validateNewProduct(undefined))).toEqual(['name', 'priceCents', 'stock']);
  });
});

describe('busca no catálogo', () => {
  const products = [
    { name: 'Cafeteira Elétrica', category: 'casa' },
    { name: 'Café em Grãos', category: 'mercado' },
    { name: 'Mouse', category: 'eletronicos' },
  ];
  const names = (filters) => filterProducts(products, filters).map((product) => product.name);

  it('[CA03.2] normaliza acentos e caixa', () => {
    expect(normalizeSearch('ÀÉÎÕÜÇ')).toBe('aeiouc');
    expect(normalizeSearch(undefined)).toBe('');
  });

  it.each([
    ['eletrica', ['Cafeteira Elétrica']],
    ['ELÉTRICA', ['Cafeteira Elétrica']],
    ['caf', ['Cafeteira Elétrica', 'Café em Grãos']],
  ])('[CA03.2] q="%s" filtra pelo nome', (q, expected) => {
    expect(names({ q })).toEqual(expected);
  });

  it.each([
    [{ category: 'casa' }, ['Cafeteira Elétrica']],
    [{ category: 'Casa' }, []],
    [{ category: 'cas' }, []],
    [{ q: 'caf', category: 'mercado' }, ['Café em Grãos']],
    [{ q: 'mouse', category: 'casa' }, []],
  ])('[CA03.3] filtros %j combinam com E', (filters, expected) => {
    expect(names(filters)).toEqual(expected);
  });

  it('[CA03.1] sem filtros devolve tudo', () => {
    expect(names()).toHaveLength(3);
    expect(names({ q: '', category: '' })).toHaveLength(3);
  });
});

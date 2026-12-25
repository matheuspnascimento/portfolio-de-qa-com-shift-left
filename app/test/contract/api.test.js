import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { assertSchema, errorSchema } from '../helpers/contract.js';
import { ADMIN, makeShop } from '../helpers/shop.js';

const code = (response) => response.body.error.code;

describe('contrato: cadastro e sessão', () => {
  it('[CA01.2] cadastra, normaliza o e-mail e recusa duplicado', async () => {
    const shop = makeShop();
    const body = { name: 'Maria', email: ' Maria@X.com ', password: 'senha1234' };
    const created = await shop.api('post', '/users', { body });
    expect(created.status).toBe(201);
    expect(created.body.user).toMatchObject({ email: 'maria@x.com', role: 'customer' });
    const again = await shop.api('post', '/users', { body: { ...body, email: 'MARIA@x.com' } });
    expect([again.status, code(again)]).toEqual([409, 'EMAIL_TAKEN']);
  });

  it('[CA01.2] cadastros simultâneos do mesmo e-mail geram uma só conta', async () => {
    const shop = makeShop();
    const body = { name: 'Maria', email: 'm@x.com', password: 'senha1234' };
    const responses = await Promise.all([shop.api('post', '/users', { body }), shop.api('post', '/users', { body })]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
  });

  it('[CA01.4] devolve todos os campos inválidos', async () => {
    const response = await makeShop().api('post', '/users', { body: {} });
    expect(response.status).toBe(400);
    expect(response.body.error.details.map((detail) => detail.field)).toEqual(['name', 'email', 'password']);
  });

  it('[CA01.5] a senha nunca aparece nas respostas', async () => {
    const shop = makeShop();
    const { email, password } = await shop.register();
    const response = await shop.login(email, password);
    expect(response.text).not.toContain(password);
    expect(response.text).not.toMatch(/hash|salt|password/i);
  });

  it('[CA02.1] credenciais corretas devolvem token utilizável', async () => {
    const shop = makeShop();
    const { email, password } = await shop.register();
    const response = await shop.login(` ${email.toUpperCase()} `, password);
    expect(response.status).toBe(200);
    expect((await shop.api('get', '/cart', { token: response.body.token })).status).toBe(200);
  });

  it('[CA02.1] login sem campos é inválido', async () => {
    const response = await makeShop().api('post', '/auth/login', { body: {} });
    expect([response.status, code(response)]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('[CA02.2] e-mail inexistente e senha errada têm a mesma resposta', async () => {
    const shop = makeShop();
    const { email } = await shop.register();
    const wrong = await shop.login(email, 'errada123');
    const unknown = await shop.login('ninguem@x.com', 'errada123');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(code(wrong)).toBe('INVALID_CREDENTIALS');
  });

  it('[CA02.3] bloqueia após três falhas, mesmo com a senha correta', async () => {
    const shop = makeShop();
    const { email, password } = await shop.register();
    for (let attempt = 1; attempt <= 3; attempt++) expect((await shop.login(email, 'errada123')).status).toBe(401);
    for (const attempt of [password, 'errada123']) {
      const response = await shop.login(email, attempt);
      expect([response.status, code(response)]).toEqual([423, 'ACCOUNT_LOCKED']);
    }
  });

  it('[CA02.3] tentativas simultâneas não ultrapassam o limite', async () => {
    const shop = makeShop();
    const { email } = await shop.register();
    const responses = await Promise.all(Array.from({ length: 6 }, () => shop.login(email, 'errada123')));
    expect(responses.map((response) => response.status).sort()).toEqual([401, 401, 401, 423, 423, 423]);
  });

  it('[CA02.4] sucesso zera o contador', async () => {
    const shop = makeShop();
    const { email, password } = await shop.register();
    const statuses = [];
    for (const attempt of ['x', 'x', password, 'x', 'x', password]) statuses.push((await shop.login(email, attempt)).status);
    expect(statuses).toEqual([401, 401, 200, 401, 401, 200]);
  });

  it.each([
    ['get', '/cart', {}],
    ['post', '/cart/items', {}],
    ['put', '/cart/items/{id}', { id: 'p-001' }],
    ['delete', '/cart/items/{id}', { id: 'p-001' }],
    ['post', '/cart/coupon', {}],
    ['delete', '/cart/coupon', {}],
    ['get', '/orders', {}],
    ['post', '/orders', {}],
    ['get', '/orders/{id}', { id: 'o-001' }],
    ['post', '/orders/{id}/{action}', { id: 'o-001', action: 'pay' }],
    ['post', '/auth/logout', {}],
  ])('[CA02.5] %s %s exige token válido', async (method, path, params) => {
    const shop = makeShop();
    for (const token of [undefined, 'invalido']) {
      const response = await shop.api(method, path, { params, token });
      expect([response.status, code(response)]).toEqual([401, 'UNAUTHENTICATED']);
    }
  });

  it('[CA02.6] após o logout o token deixa de valer', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    expect((await shop.api('post', '/auth/logout', { token })).status).toBe(204);
    expect((await shop.api('get', '/cart', { token })).status).toBe(401);
  });
});

describe('contrato: catálogo', () => {
  it('[CA03.1] listagem pública com a massa inicial', async () => {
    const response = await makeShop().api('get', '/products');
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(10);
    expect(response.body[0].id).toBe('p-001');
    expect(response.body.filter((product) => product.stock === 0)).toHaveLength(1);
  });

  it('[CA03.2] busca ignora acentos e caixa e combina com a categoria', async () => {
    const shop = makeShop();
    const found = await shop.api('get', '/products', { query: { q: 'ELETRICA', category: 'casa' } });
    expect(found.body.map((product) => product.name)).toEqual(['Cafeteira Elétrica']);
  });

  it('[CA03.4] nenhum resultado devolve lista vazia', async () => {
    const response = await makeShop().api('get', '/products', { query: { q: 'inexistente' } });
    expect([response.status, response.body]).toEqual([200, []]);
  });

  it('[CA03.5] consulta produto e responde 404 para inexistente', async () => {
    const shop = makeShop();
    expect((await shop.api('get', '/products/{id}', { params: { id: 'p-001' } })).status).toBe(200);
    const missing = await shop.api('get', '/products/{id}', { params: { id: 'p-999' } });
    expect([missing.status, code(missing)]).toEqual([404, 'PRODUCT_NOT_FOUND']);
  });
});

describe('contrato: carrinho e cupons', () => {
  it('[CA04.2] soma quantidades e mantém o carrinho quando a soma passa de 10', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    await shop.add(token, 'p-001', 6);
    expect((await shop.add(token, 'p-001', 4)).body.items[0].quantity).toBe(10);
    const over = await shop.add(token, 'p-001', 1);
    expect([over.status, code(over)]).toEqual([400, 'VALIDATION_ERROR']);
    expect((await shop.api('get', '/cart', { token })).body.items[0].quantity).toBe(10);
  });

  it('[CA04.3] estoque insuficiente não altera o carrinho', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    const scarce = await shop.product(100, 2);
    const response = await shop.add(token, scarce.id, 3);
    expect([response.status, code(response)]).toEqual([409, 'INSUFFICIENT_STOCK']);
    expect((await shop.api('get', '/cart', { token })).body.items).toEqual([]);
    await shop.add(token, scarce.id, 1);
    const put = await shop.api('put', '/cart/items/{id}', { token, params: { id: scarce.id }, body: { quantity: 3 } });
    expect(put.status).toBe(409);
  });

  it('[CA04.1] corpo ausente, produto ausente ou inexistente', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    const empty = await shop.api('post', '/cart/items', { token });
    expect([empty.status, empty.body.error.details[0].field]).toEqual([400, 'productId']);
    expect(code(await shop.add(token, 'p-999', 1))).toBe('PRODUCT_NOT_FOUND');
    const noQuantity = await shop.api('put', '/cart/items/{id}', { token, params: { id: 'p-001' } });
    expect(noQuantity.status).toBe(400);
  });

  it('[CA04.4] o carrinho é individual', async () => {
    const shop = makeShop();
    const [a, b] = [await shop.register(), await shop.register()];
    await shop.add(a.token, 'p-001');
    expect((await shop.api('get', '/cart', { token: b.token })).body.items).toEqual([]);
  });

  it('[CA04.5] altera, remove e responde 404 para item ausente', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    await shop.add(token, 'p-001');
    const params = { id: 'p-001' };
    const put = await shop.api('put', '/cart/items/{id}', { token, params, body: { quantity: 3 } });
    expect(put.body.items[0].quantity).toBe(3);
    expect((await shop.api('delete', '/cart/items/{id}', { token, params })).body.items).toEqual([]);
    const again = await shop.api('delete', '/cart/items/{id}', { token, params });
    expect([again.status, code(again)]).toEqual([404, 'ITEM_NOT_FOUND']);
    const missing = await shop.api('put', '/cart/items/{id}', { token, params, body: { quantity: 1 } });
    expect(code(missing)).toBe('ITEM_NOT_FOUND');
  });

  it('[CA05.4] aplica, substitui e remove o cupom', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    await shop.add(token, (await shop.product(15000)).id);
    const apply = (value) => shop.api('post', '/cart/coupon', { token, body: { code: value } });
    expect((await apply(' qa10 ')).body).toMatchObject({ coupon: 'QA10', discountCents: 1500, totalCents: 15500 });
    expect((await apply('FRETEZERO')).body).toMatchObject({ coupon: 'FRETEZERO', discountCents: 0, totalCents: 15000 });
    const removed = await shop.api('delete', '/cart/coupon', { token });
    expect(removed.body).toMatchObject({ coupon: null, shippingCents: 2000 });
  });

  it.each([
    ['XPTO', 404, 'COUPON_NOT_FOUND'],
    ['NATAL2020', 422, 'COUPON_EXPIRED'],
    ['QA10', 422, 'COUPON_MIN_NOT_REACHED'],
    [undefined, 400, 'VALIDATION_ERROR'],
  ])('[CA05.3] cupom %s responde %i %s e preserva o atual', async (value, status, expected) => {
    const shop = makeShop();
    const { token } = await shop.register();
    await shop.add(token, 'p-009');
    await shop.api('post', '/cart/coupon', { token, body: { code: 'FRETEZERO' } });
    const response = await shop.api('post', '/cart/coupon', { token, body: { code: value } });
    expect([response.status, code(response)]).toEqual([status, expected]);
    expect((await shop.api('get', '/cart', { token })).body.coupon).toBe('FRETEZERO');
  });

  it('[CA05.5] cupom sai quando o subtotal cai e não volta sozinho', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    const { id } = await shop.product(5000);
    await shop.add(token, id, 2);
    await shop.api('post', '/cart/coupon', { token, body: { code: 'QA10' } });
    const put = await shop.api('put', '/cart/items/{id}', { token, params: { id }, body: { quantity: 1 } });
    expect(put.body.coupon).toBeNull();
    expect((await shop.add(token, id, 1)).body.coupon).toBeNull();
  });

  it('[CA05.2] cupom aplicado que expira deixa de dar desconto', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    shop.clock.now = new Date('2020-12-01T00:00:00Z');
    await shop.add(token, 'p-001');
    const applied = await shop.api('post', '/cart/coupon', { token, body: { code: 'NATAL2020' } });
    expect(applied.body.discountCents).toBe(3198);
    shop.clock.now = new Date('2021-01-01T00:00:00Z');
    expect((await shop.api('get', '/cart', { token })).body).toMatchObject({ coupon: null, discountCents: 0 });
  });
});

describe('contrato: pedidos', () => {
  const buy = async (shop, token, productId = 'p-001', quantity = 1) => {
    await shop.add(token, productId, quantity);
    return shop.order(token);
  };
  const stockOf = async (shop, id) => (await shop.api('get', '/products/{id}', { params: { id } })).body.stock;

  it('[CA07.1] cria o pedido, baixa o estoque e esvazia carrinho e cupom', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    await shop.add(token, 'p-001', 2);
    await shop.api('post', '/cart/coupon', { token, body: { code: 'QA10' } });
    const response = await shop.order(token);
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ status: 'CREATED', coupon: 'QA10', createdAt: '2026-03-15T12:00:00.000Z' });
    expect(await stockOf(shop, 'p-001')).toBe(998);
    expect((await shop.api('get', '/cart', { token })).body).toMatchObject({ items: [], coupon: null, totalCents: 0 });
  });

  it('[CA07.2] carrinho vazio responde 422', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    const response = await shop.order(token);
    expect([response.status, code(response)]).toEqual([422, 'EMPTY_CART']);
  });

  it('[CA07.3] sem estoque suficiente nada é alterado', async () => {
    const shop = makeShop();
    const [a, b] = [await shop.register(), await shop.register()];
    const { id } = await shop.product(100, 3);
    await shop.add(a.token, 'p-001', 1);
    await shop.add(a.token, id, 2);
    await buy(shop, b.token, id, 2);
    const response = await shop.order(a.token);
    expect([response.status, code(response)]).toEqual([409, 'INSUFFICIENT_STOCK']);
    expect(await stockOf(shop, 'p-001')).toBe(1000);
    expect(await stockOf(shop, id)).toBe(1);
    expect((await shop.api('get', '/cart', { token: a.token })).body.items).toHaveLength(2);
    expect((await shop.api('get', '/orders', { token: a.token })).body).toEqual([]);
  });

  it('[CA07.4] lista do mais recente ao mais antigo e esconde pedidos alheios', async () => {
    const shop = makeShop();
    const [a, b] = [await shop.register(), await shop.register()];
    const first = (await buy(shop, a.token)).body;
    const second = (await buy(shop, a.token)).body;
    const list = await shop.api('get', '/orders', { token: a.token });
    expect(list.body.map((order) => order.id)).toEqual([second.id, first.id]);
    expect((await shop.api('get', '/orders', { token: b.token })).body).toEqual([]);
    expect((await shop.api('get', '/orders/{id}', { token: a.token, params: { id: first.id } })).status).toBe(200);
    for (const [token, id] of [[b.token, first.id], [a.token, 'o-999']]) {
      const response = await shop.api('get', '/orders/{id}', { token, params: { id } });
      expect([response.status, code(response)]).toEqual([404, 'ORDER_NOT_FOUND']);
    }
    expect(code(await shop.act(b.token, first.id, 'pay'))).toBe('ORDER_NOT_FOUND');
    expect(code(await shop.act(a.token, 'o-999', 'cancel'))).toBe('ORDER_NOT_FOUND');
  });

  it('[CA08.1] paga, envia e recusa transições fora do diagrama', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    const admin = (await shop.login(ADMIN.email, ADMIN.password)).body.token;
    const { id } = (await buy(shop, token)).body;
    expect(code(await shop.act(admin, id, 'ship'))).toBe('INVALID_TRANSITION');
    expect((await shop.act(token, id, 'pay')).body.status).toBe('PAID');
    expect((await shop.act(token, id, 'pay')).status).toBe(409);
    expect((await shop.act(admin, id, 'ship')).body.status).toBe('SHIPPED');
    expect((await shop.act(token, id, 'cancel')).status).toBe(409);
    expect(await stockOf(shop, 'p-001')).toBe(999);
  });

  it.each([false, true])('[CA08.2] cancelar devolve o estoque (pago = %s)', async (paid) => {
    const shop = makeShop();
    const { token } = await shop.register();
    const { id } = (await buy(shop, token, 'p-002', 3)).body;
    if (paid) await shop.act(token, id, 'pay');
    expect((await shop.act(token, id, 'cancel')).body.status).toBe('CANCELLED');
    expect(await stockOf(shop, 'p-002')).toBe(1000);
    expect((await shop.act(token, id, 'cancel')).status).toBe(409);
    expect(await stockOf(shop, 'p-002')).toBe(1000);
  });

  it('[CA08.3] somente o administrador envia', async () => {
    const shop = makeShop();
    const { token } = await shop.register();
    const { id } = (await buy(shop, token)).body;
    const response = await shop.act(token, id, 'ship');
    expect([response.status, code(response)]).toEqual([403, 'FORBIDDEN']);
    const unknownAction = await shop.act(token, id, 'refund');
    expect([unknownAction.status, code(unknownAction)]).toEqual([404, 'NOT_FOUND']);
  });

  it('[CA08.3] o administrador só tem permissão extra em ship', async () => {
    const shop = makeShop();
    const [owner, other] = [await shop.register(), await shop.register()];
    const admin = (await shop.login(ADMIN.email, ADMIN.password)).body.token;
    const { id } = (await buy(shop, owner.token)).body;
    for (const action of ['pay', 'cancel']) {
      const response = await shop.act(admin, id, action);
      expect([response.status, code(response)]).toEqual([404, 'ORDER_NOT_FOUND']);
    }
    for (const orderId of [id, 'o-999']) {
      expect(code(await shop.act(other.token, orderId, 'ship'))).toBe('FORBIDDEN');
    }
  });

  it('[CA08.3] sem senha de administrador nenhum admin é criado', async () => {
    const shop = makeShop({ admin: undefined });
    expect((await shop.login(ADMIN.email, ADMIN.password)).status).toBe(401);
  });
});

describe('contrato: infraestrutura e erros', () => {
  const expectError = (response, status, expected) => {
    expect(response.status).toBe(status);
    assertSchema(errorSchema, response.body);
    expect(code(response)).toBe(expected);
  };

  it('[CA09.2] health responde ok', async () => {
    expect((await makeShop().api('get', '/health')).body).toEqual({ status: 'ok' });
  });

  it('[CA01.4] JSON malformado responde 400 VALIDATION_ERROR', async () => {
    const response = await makeShop().api('post', '/users', { raw: '{"name":' });
    expectError(response, 400, 'VALIDATION_ERROR');
  });

  it('[CA01.4] corpo grande demais é recusado no formato de erro', async () => {
    const response = await request(createApp())
      .post('/api/users')
      .send({ name: 'a'.repeat(20000) });
    expectError(response, 413, 'VALIDATION_ERROR');
  });

  it('[CA09.2] rota de API desconhecida responde 404 NOT_FOUND', async () => {
    expectError(await request(createApp()).get('/api/nada'), 404, 'NOT_FOUND');
  });

  it('[CA09.2] suporte a testes desabilitado responde 404', async () => {
    const shop = makeShop({ enableTestSupport: false });
    const response = await shop.api('post', '/test-support/products', { body: { name: 'x', priceCents: 1, stock: 1 } });
    expectError(response, 404, 'NOT_FOUND');
  });

  it('[CA09.2] erro inesperado responde 500 sem vazar detalhes', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const clock = () => {
      throw new Error('segredo interno');
    };
    const shop = makeShop({ clock });
    const { token } = await shop.register();
    const response = await request(shop.app).get('/api/cart').set('Authorization', `Bearer ${token}`);
    expectError(response, 500, 'INTERNAL_ERROR');
    expect(response.text).not.toContain('segredo');
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it('[CA09.3] envia cabeçalhos de segurança e serve a SPA', async () => {
    const response = await request(createApp()).get('/');
    expect(response.status).toBe(200);
    expect(response.text).toContain('lang="pt-BR"');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
    expect(response.headers['content-security-policy']).not.toContain('unsafe');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});

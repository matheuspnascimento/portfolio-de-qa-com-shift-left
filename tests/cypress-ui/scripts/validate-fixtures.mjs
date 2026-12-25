// Impede que os stubs se afastem do contrato (app/openapi.yaml) e das regras de totais (RN06).
import { readFileSync, readdirSync } from 'node:fs';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { parse } from 'yaml';

const fixturesDir = new URL('../cypress/fixtures/', import.meta.url);
const openapi = parse(readFileSync(new URL('../../../app/openapi.yaml', import.meta.url), 'utf8'));

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
ajv.addSchema({ $id: 'openapi', components: openapi.components });

const ref = (name) => ({ $ref: `openapi#/components/schemas/${name}` });
const listOf = (name) => ({ type: 'array', items: ref(name) });

const schemas = {
  'products.json': listOf('Product'),
  'products-xss.json': listOf('Product'),
  'cart.json': ref('Cart'),
  'cart-empty.json': ref('Cart'),
  'cart-coupon.json': ref('Cart'),
  'cart-small.json': ref('Cart'),
  'orders.json': listOf('Order'),
  'session.json': ref('Session'),
  'errors.json': {
    type: 'object',
    additionalProperties: {
      type: 'object',
      required: ['statusCode', 'body'],
      properties: { statusCode: { type: 'integer', minimum: 400, maximum: 599 }, body: ref('Error') },
    },
  },
};

const totalsErrors = (value) => {
  const items = value.items ?? [];
  const subtotal = items.reduce((sum, i) => sum + i.totalCents, 0);
  const net = value.subtotalCents - value.discountCents;
  const freeShipping = items.length === 0 || net >= 20000 || value.coupon === 'FRETEZERO';
  return [
    items.some((i) => i.totalCents !== i.unitPriceCents * i.quantity) && 'totalCents de item incorreto',
    value.subtotalCents !== subtotal && 'subtotalCents incorreto',
    value.discountCents !== (value.coupon === 'QA10' ? Math.floor(subtotal / 10) : 0) && 'discountCents incorreto',
    value.shippingCents !== (freeShipping ? 0 : 2000) && 'shippingCents incorreto',
    value.totalCents !== net + value.shippingCents && 'totalCents incorreto',
  ].filter(Boolean);
};

const failures = [];
const files = readdirSync(fixturesDir).filter((f) => f.endsWith('.json'));

for (const file of Object.keys(schemas).filter((f) => !files.includes(f))) failures.push(`${file}: ausente`);

for (const file of files) {
  if (!schemas[file]) {
    failures.push(`${file}: sem schema mapeado em scripts/validate-fixtures.mjs`);
    continue;
  }
  const data = JSON.parse(readFileSync(new URL(file, fixturesDir), 'utf8'));
  if (!ajv.validate(schemas[file], data)) failures.push(`${file}: ${ajv.errorsText()}`);
  else if (/^(cart|orders)/.test(file)) {
    for (const value of [data].flat()) failures.push(...totalsErrors(value).map((m) => `${file}: ${m}`));
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log(`OK: ${files.length} fixtures aderentes ao openapi.yaml`);

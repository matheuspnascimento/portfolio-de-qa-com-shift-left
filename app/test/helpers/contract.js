import { readFileSync } from 'node:fs';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import request from 'supertest';
import { parse } from 'yaml';

const spec = parse(readFileSync(new URL('../../openapi.yaml', import.meta.url), 'utf8'));

function dereference(node) {
  if (Array.isArray(node)) return node.map(dereference);
  if (node === null || typeof node !== 'object') return node;
  if (node.$ref) {
    const target = node.$ref.slice(2).split('/').reduce((value, key) => value[key], spec);
    return dereference(target);
  }
  return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, dereference(value)]));
}

const paths = dereference(spec.paths);
// strict desligado por causa de palavras-chave do OpenAPI; `nullable` é tratado pelo próprio ajv.
const ajv = addFormats(new Ajv({ allErrors: true, strict: false }));

export const errorSchema = dereference(spec.components.schemas.Error);

export function assertSchema(schema, body) {
  if (!ajv.validate(schema, body)) {
    throw new Error(`Resposta fora do contrato: ${ajv.errorsText()} em ${JSON.stringify(body)}`);
  }
}

/** Faz a chamada e valida status e corpo contra a operação descrita no openapi.yaml. */
export async function call(app, method, template, { params = {}, token, body, raw, query } = {}) {
  const url = template.replace(/\{(\w+)\}/g, (_, name) => encodeURIComponent(params[name]));
  let pending = request(app)[method](`/api${url}`);
  if (token) pending = pending.set('Authorization', `Bearer ${token}`);
  if (query) pending = pending.query(query);
  if (raw !== undefined) pending = pending.set('Content-Type', 'application/json').send(raw);
  else if (body !== undefined) pending = pending.send(body);
  const response = await pending;

  const declared = paths[template]?.[method]?.responses[response.status];
  if (!declared) throw new Error(`Status ${response.status} não documentado para ${method.toUpperCase()} ${template}`);
  const schema = declared.content?.['application/json'].schema;
  if (schema) assertSchema(schema, response.body);
  else if (response.text !== '') throw new Error('Resposta deveria ser vazia');
  return response;
}

// Gera docs/04-matriz-rastreabilidade.md cruzando os critérios (CAxx.y) dos requisitos com os títulos dos testes.
// --check: não grava; falha se houver critério sem teste, ID inexistente nos requisitos ou matriz desatualizada.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(root, 'docs/04-matriz-rastreabilidade.md');
const suites = [
  ['Unitário/contrato', 'app/test', /\.js$/],
  ['API (RestAssured)', 'tests/api-restassured/src/test', /\.java$/],
  ['UI (Cypress)', 'tests/cypress-ui/cypress/e2e', /\.js$/],
  ['E2E (Playwright)', 'tests/playwright-e2e/specs', /\.js$/],
];

const requirements = readFileSync(join(root, 'docs/01-requisitos.md'), 'utf8');
const criteria = [...requirements.matchAll(/^\| (CA\d\d\.\d) \| (.+?) \|$/gm)].map(([, id, text]) => ({ id, text }));
const known = new Set(criteria.map((c) => c.id));
const covered = new Map(criteria.map((c) => [c.id, suites.map(() => new Set())]));
const unknown = [];

suites.forEach(([, dir, pattern], index) => {
  const base = join(root, dir);
  if (!existsSync(base)) return;
  for (const entry of readdirSync(base, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !pattern.test(entry.name)) continue;
    const file = join(entry.parentPath, entry.name);
    // Só conta IDs entre colchetes, o formato obrigatório de título: [CA01.1] ou [CA01.1][CA01.2]
    for (const [, id] of readFileSync(file, 'utf8').matchAll(/\[(CA\d\d\.\d)\]/g)) {
      if (known.has(id)) covered.get(id)[index].add(entry.name);
      else unknown.push(`${id} em ${relative(root, file)}`);
    }
  }
});

const missing = criteria.filter((c) => covered.get(c.id).every((files) => files.size === 0));
const rows = criteria.map(({ id, text }) => {
  const cells = covered.get(id).map((files) => [...files].sort().map((f) => `\`${f}\``).join('<br>') || '—');
  return `| ${id} | ${text} | ${cells.join(' | ')} |`;
});
const content = `# 04 — Matriz de rastreabilidade

> Gerada por \`npm run matrix\`. Não edite à mão; a pipeline falha se estiver desatualizada.
> Indica que existe teste **associado** ao critério, não que ele passou. O resultado está nos relatórios da pipeline.

Critérios com teste: **${criteria.length - missing.length} de ${criteria.length}**

| ID | Critério | ${suites.map(([name]) => name).join(' | ')} |
|---|---|${suites.map(() => '---|').join('')}
${rows.join('\n')}
`;

const problems = [
  ...missing.map((c) => `Critério sem teste: ${c.id}`),
  ...unknown.map((u) => `ID inexistente nos requisitos: ${u}`),
];
if (process.argv.includes('--check')) {
  if (!existsSync(output) || readFileSync(output, 'utf8') !== content) problems.push('Matriz desatualizada: rode npm run matrix');
} else {
  writeFileSync(output, content);
}
console.log(`${criteria.length - missing.length}/${criteria.length} critérios com teste associado`);
problems.forEach((p) => console.error(p));
process.exitCode = problems.length ? 1 : 0;

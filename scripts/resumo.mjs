// Soma os resultados de arquivos JUnit XML. No GitHub Actions também escreve no resumo do job.
// Uso: node scripts/resumo.mjs "<nome da suíte>" <arquivo ou diretório>
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [name, target] = process.argv.slice(2);
const files = !target || !existsSync(target) ? []
  : statSync(target).isDirectory() ? readdirSync(target).filter((f) => f.endsWith('.xml')).map((f) => join(target, f))
  : [target];

// Conta pelos <testcase>, e não pelos atributos de <testsuite>, que variam entre ferramentas.
const totals = { total: 0, falhas: 0, pulados: 0 };
for (const file of files) {
  for (const [testcase] of readFileSync(file, 'utf8').matchAll(/<testcase\b[^>]*?(?:\/>|>[\s\S]*?<\/testcase>)/g)) {
    totals.total += 1;
    if (/<(failure|error)\b/.test(testcase)) totals.falhas += 1;
    else if (/<skipped\b/.test(testcase)) totals.pulados += 1;
  }
}
const passed = totals.total - totals.falhas - totals.pulados;
const line = totals.total === 0
  ? `**${name}**: NÃO EXECUTADA (nenhum resultado encontrado)`
  : `**${name}**: ${totals.total} testes, ${passed} passaram, ${totals.falhas} falharam, ${totals.pulados} pulados`;
console.log(line.replaceAll('*', ''));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n\n`);

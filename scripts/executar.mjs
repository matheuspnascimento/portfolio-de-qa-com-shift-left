// Executa vários scripts npm em sequência, sem parar no primeiro erro, e resume o resultado.
// Sai com código 1 se qualquer etapa falhar.
import { spawnSync } from 'node:child_process';

const results = process.argv.slice(2).map((script) => {
  console.log(`\n━━━ ${script} ━━━`);
  const startedAt = Date.now();
  const { status } = spawnSync('npm', ['run', script], { stdio: 'inherit' });
  return { etapa: script, resultado: status === 0 ? 'OK' : 'FALHOU', segundos: Math.round((Date.now() - startedAt) / 100) / 10 };
});

console.log('\nResumo');
console.table(results);
process.exitCode = results.every((r) => r.resultado === 'OK') && results.length > 0 ? 0 : 1;

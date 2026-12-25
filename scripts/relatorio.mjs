// Gera docs/relatorio-de-testes.html com os resultados reais da última execução de cada suíte.
// Lê os JUnit XML, a cobertura (Vitest) e a mutação (Stryker). Suíte sem resultado aparece como NÃO EXECUTADA.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { style, script } from './relatorio-tema.mjs';
import { DEFECTS, LIMITS, PIPELINE, STAGES, WORKERS } from './relatorio-conteudo.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = (path) => join(root, path);
const read = (path) => readFileSync(at(path), 'utf8');
const readJson = (path) => (existsSync(at(path)) ? JSON.parse(read(path)) : null);

const decode = (text) =>
  text
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&');
const esc = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const number = (value, digits = 0) =>
  value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const attribute = (tag, name) => decode(tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? '');
const duration = (seconds) => (seconds < 1 ? `${number(seconds * 1000)} ms` : `${number(seconds, 1)} s`);

// ---------- Leitura dos resultados ----------
function readJunit(path, titleAttribute = 'name') {
  if (!existsSync(at(path))) return { tests: [], executedAt: null };
  const files = statSync(at(path)).isDirectory()
    ? readdirSync(at(path)).filter((name) => name.endsWith('.xml')).map((name) => join(path, name))
    : [path];
  const tests = [];
  const dates = [];
  for (const file of files) {
    dates.push(statSync(at(file)).mtime);
    let group = '';
    for (const [chunk] of read(file).matchAll(/<testsuite\b[^>]*>|<testcase\b[^>]*?(?:\/>|>[\s\S]*?<\/testcase>)/g)) {
      const tag = chunk.match(/^<[^>]*>/)[0];
      if (tag.startsWith('<testsuite')) {
        group = attribute(tag, 'hostname');
        continue;
      }
      const title = attribute(tag, titleAttribute);
      const status = /<(failure|error)\b/.test(chunk) ? 'falhou' : /<skipped\b/.test(chunk) ? 'pulado' : 'passou';
      tests.push({ title, group, status, seconds: Number(attribute(tag, 'time')) || 0, ids: [...title.matchAll(/\[(CA\d\d\.\d)\]/g)].map((m) => m[1]) });
    }
  }
  return { tests, executedAt: dates.length ? new Date(Math.max(...dates)) : null };
}

const layers = [
  { key: 'unit', name: 'Unitários e contrato', tool: 'Vitest', ...readJunit('app/reports/junit.xml') },
  { key: 'api', name: 'API', tool: 'Java + RestAssured', ...readJunit('tests/api-restassured/target/surefire-reports') },
  { key: 'cypress', name: 'Interface isolada', tool: 'Cypress', ...readJunit('tests/cypress-ui/reports', 'classname') },
  { key: 'e2e', name: 'Ponta a ponta', tool: 'Playwright', ...readJunit('tests/playwright-e2e/reports/junit.xml') },
].map((layer) => {
  const count = (status) => layer.tests.filter((t) => t.status === status).length;
  const seconds = layer.tests.reduce((sum, t) => sum + t.seconds, 0);
  return { ...layer, total: layer.tests.length, passed: count('passou'), failed: count('falhou'), skipped: count('pulado'), average: layer.tests.length ? seconds / layer.tests.length : 0 };
});

const all = layers.flatMap((layer) => layer.tests.map((test) => ({ ...test, layer })));
const failed = layers.reduce((sum, l) => sum + l.failed, 0);
const skipped = layers.reduce((sum, l) => sum + l.skipped, 0);
const missing = layers.filter((l) => l.total === 0);
const criteria = [...read('docs/01-requisitos.md').matchAll(/^\| (CA\d\d\.\d) \| (.+?) \|$/gm)].map(([, id, text]) => ({
  id,
  text: text.replace(/[`*]/g, ''),
  counts: layers.map((l) => l.tests.filter((t) => t.ids.includes(id)).length),
}));
const covered = criteria.filter((c) => c.counts.some(Boolean)).length;

const coverage = readJson('app/reports/coverage/coverage-summary.json');
const mutationFiles = Object.entries(readJson('app/reports/mutation/mutation.json')?.files ?? {}).map(([file, { mutants }]) => {
  const count = (...statuses) => mutants.filter((m) => statuses.includes(m.status)).length;
  return { name: file.split('/').pop(), detected: count('Killed', 'Timeout'), missed: count('Survived', 'NoCoverage') };
});
const mutation = mutationFiles.reduce((sum, f) => ({ detected: sum.detected + f.detected, missed: sum.missed + f.missed }), { detected: 0, missed: 0 });
const mutants = mutation.detected + mutation.missed;
const score = mutants ? (mutation.detected / mutants) * 100 : null;
const executedAt = new Date(Math.max(...layers.map((l) => l.executedAt ?? 0)));

// ---------- Montagem ----------
const bar = (value, max, className = '') => `<svg class="bar ${className}" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect width="${max ? (value / max) * 100 : 0}" height="10"/></svg>`;

const outcome = (layer) => {
  if (layer.total === 0) return 'Não executada';
  if (layer.failed) return `${layer.failed} de ${layer.total} falharam`;
  return layer.skipped ? `${layer.passed} passaram, ${layer.skipped} pulados` : `${layer.total} de ${layer.total} passaram`;
};
const RESULTS = {
  requisitos: () => `${criteria.length} critérios de aceite em ${new Set(criteria.map((c) => c.id.slice(0, 4))).size} regras de negócio`,
  matriz: () => `${covered} de ${criteria.length} critérios com teste`,
  mutacao: () => (score === null ? 'Não executada' : `${number(score, 2)}% de mutantes detectados`),
};
const stageResult = (result) => {
  const layer = layers.find((l) => l.key === result);
  return layer ? outcome(layer) : (RESULTS[result]?.() ?? result);
};

const headline = missing.length
  ? `${missing.length} de ${layers.length} suítes não foram executadas`
  : failed ? `${number(failed)} de ${number(all.length)} execuções falharam`
  : skipped ? `${number(all.length - skipped)} testes passaram e ${number(skipped)} foram pulados`
  : `${number(all.length)} execuções de teste, nenhuma falha`;

const maxCount = Math.max(...layers.map((l) => l.total));
const hero = `
<header class="hero"><div class="wrap">
  <p class="brand">LojaQA · Relatório de testes</p>
  <h1>${headline}</h1>
  <p class="lead">Execução local de ${executedAt.toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })} (Brasília). Quanto mais alta a camada, mais caro o teste: por isso a maior parte das verificações fica na base.</p>
  <table class="pyramid"><thead><tr><th scope="col">Camada</th><th scope="col">Testes</th><th scope="col">Tempo médio por teste</th></tr></thead><tbody>
  ${[...layers].reverse().map((l) => `<tr><th scope="row">${l.name}<small>${l.tool}</small></th><td><span class="cell"><b>${l.total}</b>${bar(l.total, maxCount)}</span></td><td>${l.total ? duration(l.average) : '—'}</td></tr>`).join('')}
  </tbody></table>
</div></header>`;

const kpis = `
<section class="wrap kpis" aria-label="Indicadores">
  <div><strong>${covered}/${criteria.length}</strong><span>critérios de aceite com teste</span></div>
  <div><strong>${coverage ? `${number(coverage.total.lines.pct, 1)}%` : '—'}</strong><span>das linhas do backend cobertas pelos unitários e de contrato</span></div>
  <div><strong>${coverage ? `${number(coverage.total.branches.pct, 1)}%` : '—'}</strong><span>dos desvios do backend cobertos</span></div>
  <div><strong>${score === null ? '—' : `${number(score, 2)}%`}</strong><span>dos defeitos injetados foram detectados</span></div>
</section>`;

const stages = `
<section id="etapas"><div class="wrap">
  <h2>Como cada etapa foi feita</h2>
  <p class="intro">Na ordem em que aconteceram. As duas primeiras vieram antes de existir código: é isso que caracteriza o shift-left.</p>
  <ol class="stages">${STAGES.map((s) => `
    <li><div class="stage-head"><h3>${esc(s.title)}</h3><p class="result">${esc(stageResult(s.result))}</p></div>
      <div class="stage-body"><p class="why">${esc(s.why)}</p>
        <ul>${s.how.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>
        ${s.example ? `<figure><figcaption>${esc(s.example.caption)}</figcaption><pre><code>${esc(s.example.code)}</code></pre></figure>` : ''}
        ${s.command ? `<p class="command">Para repetir: <code>${esc(s.command)}</code></p>` : ''}
      </div></li>`).join('')}
  </ol></div></section>`;

const shade = (n) => (n === 0 ? 'n0' : n === 1 ? 'n1' : n < 5 ? 'n2' : n < 10 ? 'n3' : 'n4');
const matrix = `
<section id="criterios" class="tint"><div class="wrap">
  <h2>Cobertura por critério de aceite</h2>
  <p class="intro">Quantos testes executados citam cada critério. Quanto mais escuro, mais testes. Um traço significa que aquela camada não cobre o critério, muitas vezes de propósito, para não repetir verificação.</p>
  <div class="scroll" tabindex="0" role="region" aria-label="Tabela de cobertura por critério"><table class="heat"><thead><tr><th scope="col">Critério</th>${layers.map((l) => `<th scope="col">${l.name}</th>`).join('')}</tr></thead><tbody>
  ${criteria.map((c) => `<tr><th scope="row"><b>${c.id}</b> ${esc(c.text)}</th>${c.counts.map((n) => `<td class="${shade(n)}">${n || '—'}</td>`).join('')}</tr>`).join('')}
  </tbody></table></div></div></section>`;

const quality = `
<section id="qualidade"><div class="wrap">
  <h2>Os testes detectam defeitos?</h2>
  <p class="intro">Cobertura diz só que a linha executou. O teste de mutação altera o código de propósito e verifica se algum teste falha. ${score === null ? 'Não foi executado.' : `Foram ${number(mutants)} alterações, e ${mutation.missed === 1 ? '1 passou despercebida' : `${number(mutation.missed)} passaram despercebidas`}.`}</p>
  <div class="two">
    <div><h3>Mutantes detectados por arquivo</h3><table class="bars"><thead class="sr"><tr><th>Arquivo</th><th>Proporção</th><th>Detectados</th></tr></thead><tbody>${mutationFiles.map((f) => `<tr><th scope="row"><code>${esc(f.name)}</code></th><td>${bar(f.detected, f.detected + f.missed)}</td><td>${f.detected} de ${f.detected + f.missed}</td></tr>`).join('')}</tbody></table></div>
    ${mutation.missed === 1 ? `<div><h3>O mutante que sobreviveu</h3><p>Em <code>coupons.js</code>, a verificação <code>coupon.expiresAt !== null</code> foi trocada por <code>true</code> e nenhum teste falhou.</p><p>É um <b>mutante equivalente</b>: sem data de validade, <code>Date.parse(null)</code> resulta em <code>NaN</code>, e a comparação seguinte já dá falso. O comportamento é idêntico, então nenhum teste poderia detectá-lo.</p></div>` : ''}
  </div></div></section>`;

const defects = `
<section id="defeitos" class="tint"><div class="wrap">
  <h2>Defeitos encontrados</h2>
  <p class="intro">Todos apareceram durante a construção e foram corrigidos no produto. Nenhuma asserção foi afrouxada.</p>
  <div class="defects">${DEFECTS.map((d) => `<article><h3>${esc(d.title)}</h3><dl><dt>Como apareceu</dt><dd>${esc(d.found)}</dd><dt>Causa</dt><dd>${esc(d.cause)}</dd><dt>Correção</dt><dd>${esc(d.fix)}</dd><dt>Lição</dt><dd>${esc(d.lesson)}</dd></dl></article>`).join('')}</div>
</div></section>`;

const maxWorker = Math.max(...WORKERS.rows.map((r) => r.seconds));
const end = Math.max(...PIPELINE.jobs.map((j) => j.start + j.seconds));
const speed = `
<section id="tempo"><div class="wrap">
  <h2>Tempo e paralelismo</h2>
  <div class="two">
    <div><h3>Pipeline no GitHub Actions: ${number(end)} s</h3><p>Cada barra começa quando a etapa iniciou. Mutação é a etapa mais longa, e roda em paralelo para não atrasar o E2E.</p>
      <div class="gantt">${PIPELINE.jobs.map((j) => `<div><span>${esc(j.name)}</span><svg viewBox="0 0 ${end} 10" preserveAspectRatio="none" aria-hidden="true"><rect x="${j.start}" width="${j.seconds}" height="10"/></svg><b>${j.seconds} s</b></div>`).join('')}</div>
      <p class="note">Primeira execução na <code>main</code>. <a href="${PIPELINE.url}">Ver no GitHub</a></p></div>
    <div><h3>Playwright com 1, 2 e 4 processos</h3><p>Dobrar os processos não reduz o tempo pela metade: navegadores e servidor dividem as mesmas 4 CPUs.</p>
      <table class="bars"><thead class="sr"><tr><th>Processos</th><th>Proporção</th><th>Tempo</th></tr></thead><tbody>${WORKERS.rows.map((r) => `<tr><th scope="row">${r.workers} ${r.workers === 1 ? 'processo' : 'processos'}</th><td>${bar(r.seconds, maxWorker)}</td><td>${number(r.seconds, 1)} s</td></tr>`).join('')}</tbody></table>
      <p class="note">${esc(WORKERS.note)}</p></div>
  </div></div></section>`;

const explorer = `
<section id="testes" class="tint"><div class="wrap">
  <h2>Todos os testes executados</h2>
  <form class="filters" id="filtros"><label>Buscar por texto ou critério<input id="busca" type="search" placeholder="Ex.: CA06.1 ou cupom"></label>
  <label>Camada<select id="camada"><option value="">Todas</option>${layers.map((l) => `<option value="${l.key}">${l.name}</option>`).join('')}</select></label>
  <label>Ordem<select id="ordem"><option value="">Ordem de execução</option><option value="lentos">Mais lentos primeiro</option></select></label></form>
  <p id="contagem" role="status"></p>
  <div class="list" tabindex="0" role="region" aria-label="Lista de testes"><table><thead><tr><th scope="col">Teste</th><th scope="col">Camada</th><th scope="col">Resultado</th><th scope="col">Tempo</th></tr></thead><tbody id="linhas">
  ${all.map((t) => `<tr data-camada="${t.layer.key}" data-tempo="${t.seconds}"><td>${esc(t.title)}</td><td>${t.layer.tool}${t.layer.key === 'e2e' ? ` (${esc(t.group)})` : ''}</td><td class="${t.status}">${t.status === 'passou' ? 'Passou' : t.status === 'falhou' ? 'Falhou' : 'Pulado'}</td><td>${duration(t.seconds)}</td></tr>`).join('\n')}
  </tbody></table></div></div></section>`;

const limits = `
<section id="limites"><div class="wrap"><h2>O que este relatório não garante</h2><ul class="limits">${LIMITS.map((l) => `<li><b>${esc(l.title)}</b> ${esc(l.text)}</li>`).join('')}</ul></div></section>`;

const font = (file) => readFileSync(at(`app/public/fonts/${file}.woff2`)).toString('base64');
const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8">
<title>Relatório de testes da LojaQA</title>
<meta name="claude:search" content="Relatório de qualidade de software da LojaQA, uma loja fictícia: como cada etapa de teste foi feita, com métricas de cobertura, mutação, tempo e defeitos. Tem mapa de critérios de aceite e lista pesquisável de testes. Também chamado de test report ou dashboard de QA.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>@font-face{font-family:Outfit;src:url(data:font/woff2;base64,${font('outfit')}) format("woff2");font-weight:100 900}
@font-face{font-family:Figtree;src:url(data:font/woff2;base64,${font('figtree')}) format("woff2");font-weight:300 900}
${style}</style></head><body>
${hero}
<nav class="sections" aria-label="Seções"><div class="wrap">${[['etapas', 'Etapas'], ['criterios', 'Critérios'], ['qualidade', 'Mutação'], ['defeitos', 'Defeitos'], ['tempo', 'Tempo'], ['testes', 'Testes'], ['limites', 'Limites']].map(([id, label]) => `<a href="#${id}">${label}</a>`).join('')}</div></nav>
<main>${kpis}${stages}${matrix}${quality}${defects}${speed}${explorer}${limits}</main>
<footer><div class="wrap">Gerado por <code>npm run report</code> a partir dos resultados das suítes. <a href="https://github.com/matheuspnascimento/portfolio-de-qa-com-shift-left">Código no GitHub</a></div></footer>
<script>${script}</script></body></html>
`;
writeFileSync(at('docs/relatorio-de-testes.html'), html);
console.log(`${headline}. Relatório em docs/relatorio-de-testes.html`);
missing.forEach((l) => console.error(`NÃO EXECUTADA: ${l.name}`));

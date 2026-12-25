export const style = `
:root{color-scheme:light dark;--bg:light-dark(#fff,#0d1230);--tint:light-dark(#f1f4ff,#141a3f);--ink:light-dark(#141a3a,#eef1ff);--soft:light-dark(#505877,#b3bbdd);--line:light-dark(#d9dff2,#303a70);--cobalt:light-dark(#2546f0,#8fa2ff);--field:light-dark(#2546f0,#1a34bd);--sun:#ffd23f;--track:light-dark(#e4e9fb,#252e60);--h1:light-dark(#dfe6ff,#26326f);--h2:light-dark(#b4c3ff,#3347a5);--h3:light-dark(#3f5bf2,#7e94ff);--h4:light-dark(#1a34bd,#c3ceff);--bad:light-dark(#b3201a,#ff9d94)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:72px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Figtree,system-ui,sans-serif;overflow-x:clip}
.wrap{max-width:1160px;margin-inline:auto;padding-inline:max(16px,4vw)}
h1,h2,h3,.brand,.kpis strong{font-family:Outfit,system-ui,sans-serif;line-height:1.1;margin:0;text-wrap:balance}
h1{font-size:clamp(34px,5vw,52px);font-weight:700;letter-spacing:-.02em}h2{font-size:clamp(28px,3.4vw,38px);font-weight:700;letter-spacing:-.015em}h3{font-size:20px;font-weight:600}
p{margin:0}a{color:var(--cobalt)}:focus-visible{outline:3px solid var(--sun);outline-offset:2px}
code{font:.92em ui-monospace,Menlo,Consolas,monospace;overflow-wrap:anywhere}
section{padding-block:clamp(40px,6vw,72px)}.tint{background:var(--tint)}.intro{max-width:68ch;margin:12px 0 28px;color:var(--soft);font-size:17px}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th{text-align:start;font-weight:600}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.hero{background:var(--field);color:#fff;padding-block:clamp(28px,4vw,52px)}.brand{font-weight:600;font-size:17px;margin-bottom:22px}.lead{max-width:66ch;margin:16px 0 30px;font-size:17px}
.pyramid thead th{padding-bottom:8px;font-size:14px;font-weight:500}.pyramid tbody tr{border-top:1px solid #ffffff40}.pyramid th,.pyramid td{padding:12px 16px 12px 0;vertical-align:middle}.pyramid tbody th{width:12rem;font-size:17px}.pyramid small{display:block;font-size:14px;font-weight:400}.pyramid td:last-child,.pyramid thead th:last-child{width:9rem;padding-right:0;text-align:end}
.cell{display:grid;grid-template-columns:3.2rem 1fr;align-items:center;gap:10px}.cell b{font:700 26px Outfit,sans-serif}
.bar{display:block;width:100%;height:14px;border-radius:4px;background:var(--track)}.bar rect{fill:var(--cobalt)}.hero .bar{height:22px;background:#ffffff24}.hero .bar rect{fill:var(--sun)}
.sections{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--line)}.sections .wrap{display:flex;gap:4px;overflow-x:auto}.sections a{flex:none;padding:14px 12px;color:var(--ink);font-weight:500;text-decoration:none}.sections a:hover{color:var(--cobalt)}.sections a:focus-visible{outline-offset:-3px}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:28px;padding-bottom:0}.kpis strong{display:block;font-size:clamp(32px,4vw,46px);font-weight:700}.kpis span{display:block;margin-top:6px;color:var(--soft)}
.stages{list-style:none;margin:0;padding:0}.stages>li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.1fr);gap:12px 40px;padding-block:28px;border-top:1px solid var(--line)}.result{margin-top:10px;color:var(--cobalt);font-weight:600}.why{font-size:18px;font-weight:500}.stage-body ul{margin:12px 0 0;padding-left:20px;max-width:70ch}.stage-body li{margin-bottom:6px}
figure{margin:18px 0 0}figcaption{margin-bottom:6px;color:var(--soft);font-size:15px}pre{margin:0;padding:16px;overflow-x:auto;border-radius:12px;background:#141a3a;color:#eef1ff;font-size:14px}pre code{overflow-wrap:normal}.command{margin-top:14px;color:var(--soft)}.command code{color:var(--ink)}
.scroll{overflow-x:auto}.heat{min-width:680px;border-spacing:2px;border-collapse:separate}.heat th{padding:7px 12px 7px 0;font-weight:400;font-size:15px}.heat thead th{font-weight:600;vertical-align:bottom}.heat thead th+th{width:6.6rem;padding-inline:4px;text-align:center}.heat td{border-radius:4px;text-align:center;font-weight:600}.n0{color:var(--soft)}.n1{background:var(--h1)}.n2{background:var(--h2)}.n3{background:var(--h3);color:light-dark(#fff,#0d1230)}.n4{background:var(--h4);color:light-dark(#fff,#0d1230)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:40px}.two h3{margin-bottom:12px}.two p+p{margin-top:12px}#tempo h2{margin-bottom:28px}
.bars{margin-top:14px}.bars th,.bars td{padding:8px 0;font-weight:500}.bars td:nth-child(2){width:46%;padding-inline:14px}.bars td:last-child{text-align:end;white-space:nowrap}
.gantt{margin-top:18px}.gantt div{display:grid;grid-template-columns:5.6rem 1fr 3.4rem;align-items:center;gap:12px;padding-block:7px}.gantt svg{width:100%;height:14px;background:var(--track);border-radius:4px}.gantt rect{fill:var(--cobalt)}.gantt b{text-align:end;font-weight:600}.note{margin-top:14px;color:var(--soft);font-size:15px}
.defects{display:grid;grid-template-columns:1fr 1fr;gap:20px}.defects article{padding:24px;border-radius:18px;background:var(--bg)}dl{margin:14px 0 0}dt{margin-top:10px;font-weight:600}dd{margin:0;color:var(--soft)}
.filters{display:grid;grid-template-columns:2fr 1fr 1fr;gap:16px;margin:24px 0 14px}.filters label{font-weight:600;font-size:15px}input,select{display:block;width:100%;height:46px;margin-top:6px;padding-inline:12px;border:1.5px solid var(--soft);border-radius:10px;background:var(--bg);color:var(--ink);font:inherit}
.list{max-height:560px;margin-top:12px;overflow:auto;border-radius:14px;background:var(--bg)}.list th,.list td{padding:10px 14px;border-bottom:1px solid var(--line);vertical-align:top}.list th{position:sticky;top:0;background:var(--bg)}.list td:not(:first-child){white-space:nowrap}.list td:last-child{text-align:end}.falhou{color:var(--bad);font-weight:700}
.limits{display:grid;grid-template-columns:1fr 1fr;gap:20px 40px;margin:24px 0 0;padding:0;list-style:none}.limits b{display:block}
footer{padding-block:28px;background:#141a3a;color:#d5daf0}footer a{color:var(--sun)}
[hidden]{display:none!important}
@media(max-width:760px){.kpis,.two,.defects,.limits,.filters{grid-template-columns:minmax(0,1fr)}.kpis{grid-template-columns:1fr 1fr}.stages>li{grid-template-columns:minmax(0,1fr)}.pyramid tbody th{width:auto;font-size:15px}.pyramid th,.pyramid td{padding-right:8px}.pyramid td:last-child,.pyramid thead th:last-child{width:5.6rem}.cell{grid-template-columns:1fr;gap:4px}.cell b{font-size:20px}.hero .bar{height:12px}.list td,.list th{padding:8px;font-size:14px}.list td:not(:first-child){white-space:normal}}
@media print{.sections,.filters{display:none}.list{max-height:none}}
`;

export const script = `{
const rows=[...document.querySelectorAll('#linhas tr')],body=document.getElementById('linhas');
const q=document.getElementById('busca'),layer=document.getElementById('camada'),order=document.getElementById('ordem'),count=document.getElementById('contagem');
const plain=s=>s.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
const texts=new Map(rows.map(r=>[r,plain(r.cells[0].textContent)]));
const filter=()=>{const term=plain(q.value.trim());let n=0;for(const r of rows){const ok=texts.get(r).includes(term)&&(!layer.value||r.dataset.camada===layer.value);r.hidden=!ok;n+=ok}count.textContent=n?n+' de '+rows.length+' testes':'Nenhum teste encontrado. Tente outro termo.'};
const sort=()=>body.append(...(order.value?[...rows].sort((a,b)=>b.dataset.tempo-a.dataset.tempo):rows));
q.addEventListener('input',filter);layer.addEventListener('change',filter);order.addEventListener('change',sort);
document.getElementById('filtros').addEventListener('submit',e=>e.preventDefault());filter();
}`;

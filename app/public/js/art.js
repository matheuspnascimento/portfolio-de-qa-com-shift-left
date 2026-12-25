import { el } from './ui.js';

// A API não tem campo de imagem; as ilustrações são só decoração, escolhidas pelo id do produto.
const ART_BY_PRODUCT = {
  'p-001': 'fone',
  'p-002': 'mouse',
  'p-003': 'teclado',
  'p-004': 'cafeteira',
  'p-005': 'luminaria',
  'p-006': 'panelas',
  'p-007': 'livro-testes',
  'p-008': 'livro-automacao',
  'p-009': 'caderno',
  'p-010': 'camera',
};
const TONES = { eletronicos: 'tone-sky', casa: 'tone-peach', livros: 'tone-pink' };
const TONE_BY_ART = {
  fone: 'tone-sky', mouse: 'tone-sky', teclado: 'tone-sky', camera: 'tone-sky',
  cafeteira: 'tone-peach', luminaria: 'tone-peach', panelas: 'tone-peach',
  'livro-testes': 'tone-pink', 'livro-automacao': 'tone-pink', caderno: 'tone-pink',
};

export const image = (name, className) =>
  el('img', { src: `/img/${name}.svg`, alt: '', class: className, width: 200, height: 200 });

/** Quadro colorido com a ilustração do produto; produtos sem arte própria usam uma caixa. */
export function productArt(productId, { category, className = '' } = {}) {
  const art = ART_BY_PRODUCT[productId] ?? 'caixa';
  const tone = TONES[category] ?? TONE_BY_ART[art] ?? 'tone-sand';
  return el('div', { class: `art ${tone} ${className}`.trim() }, image(art));
}

const ICONS = {
  store: 'M4 9.5 5.5 4h13L20 9.500M4 9.500V20h16V9.500M4 9.500h16M9.5 20v-5.500h5V20',
  cart: 'M3 4h2.500l2.3 11h10.400L20.5 7.500H6.300M9 19.500h.01M17 19.500h.01',
  orders: 'M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.500c1-4 4-5.5 7.5-5.500s6.5 1.5 7.5 5.5',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.5 4.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  truck: 'M2.5 6H14v10.500H2.500zM14 9.500h4l3.5 3.500v3.500H14M7 19.500h.01M17.5 19.500h.01',
  tag: 'M3.5 12.500V4h8.500l8.5 8.5-8 8zM8 8.500h.01',
  check: 'm5 12.5 4.5 4.500L19 7.5',
};

export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

export const emptyPanel = (art, testid, title, text, link) =>
  el(
    'div',
    { class: 'empty' },
    image(art),
    el('p', { class: 'empty-title', testid, text: title }),
    el('p', { class: 'muted', text }),
    link && el('a', { class: 'button', href: link.href, text: link.text }),
  );

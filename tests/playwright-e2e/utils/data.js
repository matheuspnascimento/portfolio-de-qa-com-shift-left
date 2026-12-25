import { randomBytes } from 'node:crypto';

export const uid = () => randomBytes(5).toString('hex');

export const newUserData = () => {
  const id = uid();
  return { name: `Pessoa QA ${id}`, email: `qa.${id}@lojaqa.test`, password: 'Senha1234' };
};

/** Centavos -> "R$ 1.234,56" (espaço comum, conforme os requisitos). */
export const brl = (cents) => {
  const [int, dec] = (cents / 100).toFixed(2).split('.');
  return `R$ ${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}`;
};

/** Número isolado dentro de um texto de formato livre (ex.: "Estoque: 3"). */
export const numberInText = (n) => new RegExp(`(^|\\D)${n}(\\D|$)`);

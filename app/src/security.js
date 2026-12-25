import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

export const createToken = () => randomBytes(32).toString('base64url');

export function hashPasswordSync(password) {
  const salt = randomBytes(16);
  return { salt, hash: scryptSync(password, salt, KEY_LENGTH) };
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return { salt, hash: await scryptAsync(password, salt, KEY_LENGTH) };
}

export async function verifyPassword(password, { salt, hash }) {
  return timingSafeEqual(await scryptAsync(password, salt, KEY_LENGTH), hash);
}

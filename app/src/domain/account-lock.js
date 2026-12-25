import { DomainError } from './errors.js';

export const MAX_FAILURES = 3;

export const newLock = () => ({ failures: 0 });

export const isLocked = (lock) => lock.failures >= MAX_FAILURES;

export function assertNotLocked(lock) {
  if (isLocked(lock)) {
    throw new DomainError(423, 'ACCOUNT_LOCKED', 'Conta bloqueada após 3 tentativas de login sem sucesso.');
  }
}

/** CA02.3 e CA02.4: falhas consecutivas acumulam; o sucesso zera. */
export const registerAttempt = (lock, success) => ({ failures: success ? 0 : lock.failures + 1 });

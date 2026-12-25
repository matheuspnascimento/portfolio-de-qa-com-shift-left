import { describe, expect, it } from 'vitest';
import { assertNotLocked, isLocked, newLock, registerAttempt } from '../../src/domain/account-lock.js';
import { DomainError, validationError } from '../../src/domain/errors.js';

const run = (attempts) => attempts.reduce(registerAttempt, newLock());

describe('bloqueio de conta', () => {
  it.each([
    ['nenhuma tentativa', [], false],
    ['1 falha', [false], false],
    ['2 falhas', [false, false], false],
    ['3 falhas', [false, false, false], true],
    ['4 falhas', [false, false, false, false], true],
  ])('[CA02.3] %s: bloqueada = %s', (_, attempts, locked) => {
    expect(isLocked(run(attempts))).toBe(locked);
  });

  it('[CA02.3] conta bloqueada lança 423', () => {
    expect(() => assertNotLocked(run([false, false]))).not.toThrow();
    let error;
    try {
      assertNotLocked(run([false, false, false]));
    } catch (caught) {
      error = caught;
    }
    expect(error).toMatchObject({
      status: 423,
      code: 'ACCOUNT_LOCKED',
      message: 'Conta bloqueada após 3 tentativas de login sem sucesso.',
    });
  });

  it('[CA02.4] sucesso antes da 3ª falha zera o contador', () => {
    expect(run([false, false, true])).toEqual({ failures: 0 });
    expect(isLocked(run([false, false, true, false, false]))).toBe(false);
  });
});

describe('erros de domínio', () => {
  it('[CA01.4] erro de validação carrega status, código e detalhes', () => {
    const error = validationError([{ field: 'x', message: 'y' }]);
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({ name: 'DomainError', status: 400, code: 'VALIDATION_ERROR' });
    expect(error.details).toHaveLength(1);
  });
});

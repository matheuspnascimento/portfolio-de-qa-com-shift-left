export class DomainError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'DomainError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const validationError = (details, message = 'Dados inválidos. Verifique os campos.') =>
  new DomainError(400, 'VALIDATION_ERROR', message, details);

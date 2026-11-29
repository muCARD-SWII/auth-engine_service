import { AppError } from '../../../../shared/errors/AppError.js';

export class InvalidRecoveryCodeError extends AppError {
  constructor(message = 'Invalid or expired recovery code') {
    super(message, 400, 'INVALID_RECOVERY_CODE');
  }
}

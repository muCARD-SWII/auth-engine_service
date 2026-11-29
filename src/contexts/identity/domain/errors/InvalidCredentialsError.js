import { AppError } from '../../../../shared/errors/AppError.js';

export class InvalidCredentialsError extends AppError {
  constructor(message = 'Invalid credentials') {
    super(message, 401, 'INVALID_CREDENTIALS');
  }
}

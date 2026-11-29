import { AppError } from '../../../../shared/errors/AppError.js';

export class EmailAlreadyInUseError extends AppError {
  constructor(message = 'Email already in use') {
    super(message, 409, 'EMAIL_ALREADY_IN_USE');
  }
}

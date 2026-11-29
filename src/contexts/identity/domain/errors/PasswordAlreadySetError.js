import { AppError } from '../../../../shared/errors/AppError.js';

export class PasswordAlreadySetError extends AppError {
  constructor(message = 'Password already set') {
    super(message, 409, 'PASSWORD_ALREADY_SET');
  }
}

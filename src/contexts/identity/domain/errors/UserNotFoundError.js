import { AppError } from '../../../../shared/errors/AppError.js';

export class UserNotFoundError extends AppError {
  constructor(message = 'User not found') {
    super(message, 404, 'USER_NOT_FOUND');
  }
}

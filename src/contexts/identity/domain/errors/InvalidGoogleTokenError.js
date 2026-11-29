import { AppError } from '../../../../shared/errors/AppError.js';

export class InvalidGoogleTokenError extends AppError {
  constructor(message = 'Invalid Google token') {
    super(message, 401, 'INVALID_GOOGLE_TOKEN');
  }
}

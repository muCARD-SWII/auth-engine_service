import bcrypt from 'bcrypt';
import { PasswordHasher } from '../../domain/ports/PasswordHasher.js';

export class BcryptPasswordHasher extends PasswordHasher {
  constructor(rounds = 12) {
    super();
    this.rounds = rounds;
  }

  hash(plain) { return bcrypt.hash(plain, this.rounds); }
  verify(plain, hash) { return bcrypt.compare(plain, hash); }
}

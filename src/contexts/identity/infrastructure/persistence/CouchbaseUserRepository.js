import { UserRepository } from '../../domain/ports/UserRepository.js';
import { User } from '../../domain/entities/User.js';

export class CouchbaseUserRepository extends UserRepository {
  constructor(database) {
    super();
    this.collection = database.scope.collection('users');
    this.cluster = database.cluster;
  }

  async findByEmail(email) {
    const q = `SELECT u.* FROM \`users\`.\`identity\`.\`users\` u WHERE u.email = $email AND u._type = 'user' LIMIT 1`;
    const result = await this.cluster.query(q, { parameters: { email: email.toLowerCase() } });
    if (result.rows.length === 0) return null;
    return this._toEntity(result.rows[0]);
  }

  async findByGoogleId(googleId) {
    const q = `SELECT u.* FROM \`users\`.\`identity\`.\`users\` u WHERE u.googleId = $googleId AND u._type = 'user' LIMIT 1`;
    const result = await this.cluster.query(q, { parameters: { googleId } });
    if (result.rows.length === 0) return null;
    return this._toEntity(result.rows[0]);
  }

  async findById(userId) {
    try {
      const result = await this.collection.get(userId);
      return this._toEntity(result.content);
    } catch (err) {
      if (err.constructor.name === 'DocumentNotFoundError') return null;
      throw err;
    }
  }

  async save(user) {
    const doc = this._toDoc(user);
    await this.collection.insert(user.userId, doc);
    return user;
  }

  async update(user) {
    const doc = this._toDoc(user);
    await this.collection.upsert(user.userId, doc);
    return user;
  }

  _toDoc(user) {
    return {
      _type: 'user',
      userId: user.userId,
      email: user.email,
      emailVerified: user.emailVerified,
      nickname: user.nickname,
      googleId: user.googleId || null,
      passwordHash: user.passwordHash || null,
      status: user.status || 'active',
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt || null,
      lastAuthMethod: user.lastAuthMethod || null,
    };
  }

  _toEntity(doc) {
    return new User({
      userId: doc.userId,
      email: doc.email,
      emailVerified: doc.emailVerified,
      nickname: doc.nickname,
      googleId: doc.googleId,
      passwordHash: doc.passwordHash,
      status: doc.status,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      lastLoginAt: doc.lastLoginAt,
      lastAuthMethod: doc.lastAuthMethod,
    });
  }
}

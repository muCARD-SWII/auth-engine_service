import { RecoveryCodeRepository } from '../../domain/ports/RecoveryCodeRepository.js';
import { RecoveryCode } from '../../domain/value-objects/RecoveryCode.js';

export class CouchbaseRecoveryCodeRepository extends RecoveryCodeRepository {
  constructor(database) {
    super();
    this.collection = database.scope.collection('recovery_codes');
    this.cluster = database.cluster;
  }

  async save(recoveryCode) {
    const doc = {
      _type: 'recovery_code',
      codeId: recoveryCode.codeId,
      userId: recoveryCode.userId,
      codeHash: recoveryCode.hash,
      used: recoveryCode.used,
      expiresAt: recoveryCode.expiresAt,
      createdAt: new Date().toISOString(),
    };
    await this.collection.insert(recoveryCode.codeId, doc);
    return recoveryCode;
  }

  async findActiveByUserId(userId) {
    const q = `SELECT rc.* FROM \`users\`.\`identity\`.\`recovery_codes\` rc WHERE rc.userId = $userId AND rc._type = 'recovery_code' AND rc.used = false`;
    const result = await this.cluster.query(q, { parameters: { userId } });
    return result.rows.map(
      row =>
        new RecoveryCode({
          codeId: row.codeId,
          userId: row.userId,
          hash: row.codeHash,
          expiresAt: row.expiresAt,
          used: row.used,
        })
    );
  }

  async markUsed(codeId) {
    const result = await this.collection.get(codeId);
    const doc = result.content;
    doc.used = true;
    await this.collection.upsert(codeId, doc);
  }
}

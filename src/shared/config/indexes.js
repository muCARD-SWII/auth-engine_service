export async function createIndexes(database) {
  if (!database) return;
  const { cluster } = database;
  const queries = [
    "CREATE UNIQUE INDEX idx_users_email ON `users`.`identity`.`users`(email) WHERE _type = 'user'",
    "CREATE INDEX idx_users_googleId ON `users`.`identity`.`users`(googleId) WHERE _type = 'user' AND googleId IS NOT NULL",
    "CREATE INDEX idx_users_nickname ON `users`.`identity`.`users`(nickname) WHERE _type = 'user'",
    "CREATE INDEX idx_recovery_userId ON `users`.`identity`.`recovery_codes`(userId) WHERE _type = 'recovery_code'",
  ];
  for (const q of queries) {
    try {
      await cluster.query(q);
    } catch (err) {
      // Ignore index already exists errors
      const msg = err.message || '';
      if (!msg.includes('already exists') && !msg.includes('Index Already Exist')) {
        console.warn('Index creation warning:', msg);
      }
    }
  }
}

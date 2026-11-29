import { createApp } from './app.js';
import { env } from './shared/config/env.js';
import { connectDatabase } from './shared/config/database.js';
import { createIndexes } from './shared/config/indexes.js';
import { logger } from './shared/observability/logger.js';
import { createControllers } from './contexts/identity/infrastructure/http/controllers/index.js';

const database = await connectDatabase(env);
await createIndexes(database);
const controllers = await createControllers({ database, env });
const app = createApp({ ...controllers, database });

app.listen(env.port, () => {
  logger.info({ port: env.port }, 'Identity/Auth service started');
});

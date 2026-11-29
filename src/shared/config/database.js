import couchbase from 'couchbase';

export async function connectDatabase(env) {
  const cluster = await couchbase.connect(env.couchbaseConnectionString, {
    username: env.couchbaseUsername,
    password: env.couchbasePassword,
  });
  const bucket = cluster.bucket(env.couchbaseBucket);
  const scope = bucket.scope('identity');
  return { cluster, bucket, scope };
}

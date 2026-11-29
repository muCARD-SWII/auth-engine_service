import "node:process";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const env = {
  port: Number(process.env.PORT || 3001),
  couchbaseConnectionString: required("COUCHBASE_CONNECTION_STRING"),
  couchbaseUsername: required("COUCHBASE_USERNAME"),
  couchbasePassword: required("COUCHBASE_PASSWORD"),
  couchbaseBucket: process.env.COUCHBASE_BUCKET || "users",
  rsaPrivateKeyPath: process.env.RSA_PRIVATE_KEY_PATH || "./keys/private.pem",
  rsaPublicKeyPath: process.env.RSA_PUBLIC_KEY_PATH || "./keys/public.pem",
  jwtKid: process.env.JWT_KID || "mucard-2026-03",
  googleClientId: process.env.GOOGLE_CLIENT_ID || ""
};

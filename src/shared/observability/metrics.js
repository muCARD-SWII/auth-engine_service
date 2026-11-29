import client from 'prom-client';

client.collectDefaultMetrics();

export const authLoginSuccess = new client.Counter({
  name: 'auth_login_success_total',
  help: 'Total successful logins',
});

export const authLoginFailure = new client.Counter({
  name: 'auth_login_failure_total',
  help: 'Total failed logins',
});

export const authRegisterTotal = new client.Counter({
  name: 'auth_register_total',
  help: 'Total user registrations',
});

export const authGoogleTotal = new client.Counter({
  name: 'auth_google_total',
  help: 'Total Google logins',
});

export const metrics = { register: client.register };

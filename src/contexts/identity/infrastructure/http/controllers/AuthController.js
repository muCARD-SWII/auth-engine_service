import {
  authGoogleTotal,
  authLoginFailure,
  authLoginSuccess,
  authRegisterTotal,
} from '../../../../../shared/observability/metrics.js';
import { InvalidCredentialsError } from '../../../domain/errors/DomainErrors.js';

export class AuthController {
  constructor(useCases) {
    this.useCases = useCases;
  }

  register(req, res, next) {
    this.useCases.register
      .execute(req.body)
      .then((result) => {
        authRegisterTotal.inc();
        res.status(201).json(result);
      })
      .catch(next);
  }

  login(req, res, next) {
    this.useCases.login
      .execute(req.body)
      .then((result) => {
        authLoginSuccess.inc();
        res.json(result);
      })
      .catch((err) => {
        if (err instanceof InvalidCredentialsError) authLoginFailure.inc();
        next(err);
      });
  }

  google(req, res, next) {
    this.useCases.loginGoogle
      .execute(req.body)
      .then((result) => {
        authGoogleTotal.inc();
        res.json(result);
      })
      .catch(next);
  }

  setPassword(req, res, next) {
    this.useCases.setPassword
      .execute({ ...req.body, userId: req.user.sub })
      .then(result => res.json(result))
      .catch(next);
  }

  recover(req, res, next) {
    this.useCases.recover
      .execute(req.body)
      .then(result => res.json(result))
      .catch(next);
  }

  logout(_req, res) {
    this.useCases.logout.execute().then(() => res.status(200).json({ ok: true }));
  }
}

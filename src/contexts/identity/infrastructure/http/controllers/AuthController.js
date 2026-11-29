export class AuthController {
  constructor(useCases) {
    this.useCases = useCases;
  }

  register(req, res, next) {
    this.useCases.register
      .execute(req.body)
      .then(result => res.status(201).json(result))
      .catch(next);
  }

  login(req, res, next) {
    this.useCases.login
      .execute(req.body)
      .then(result => res.json(result))
      .catch(next);
  }

  google(req, res, next) {
    this.useCases.loginGoogle
      .execute(req.body)
      .then(result => res.json(result))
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

export class JwksController {
  constructor(getJwks) { this.getJwks = getJwks; }

  async get(_req, res, next) {
    try {
      const jwks = await this.getJwks.execute();
      res.json(jwks);
    } catch (err) {
      next(err);
    }
  }
}

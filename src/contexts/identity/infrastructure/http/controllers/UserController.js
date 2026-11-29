export class UserController {
  constructor(useCases) { this.useCases = useCases; }

  getProfile(req, res, next) {
    this.useCases.getProfile
      .execute(req.user.sub)
      .then(result => res.json(result))
      .catch(next);
  }

  updateNickname(req, res, next) {
    this.useCases.updateNickname
      .execute({ userId: req.user.sub, ...req.body })
      .then(result => res.json(result))
      .catch(next);
  }
}

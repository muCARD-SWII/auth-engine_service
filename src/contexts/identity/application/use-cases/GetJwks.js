export class GetJwks {
  constructor({ tokenService }) { this.tokenService = tokenService; }
  execute() { return this.tokenService.getPublicJwks(); }
}

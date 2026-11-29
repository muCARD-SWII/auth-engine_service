export class PasswordHash {
  constructor(value) {
    if (!value) throw new Error("Password hash is required");
    this.value = value;
  }
  toString() { return this.value; }
}

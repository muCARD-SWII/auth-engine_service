export class UserId {
  constructor(value) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
      throw new Error("Invalid UUID v4 user id");
    }
    this.value = value;
  }
  toString() { return this.value; }
}

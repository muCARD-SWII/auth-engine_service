export class Nickname {
  constructor(value) {
    if (!/^.{3,20}$/.test(value)) throw new Error("Nickname must contain 3-20 characters");
    this.value = value;
  }
  toString() { return this.value; }
}

export class Clock {
  now() { throw new Error('Not implemented'); }
}

export class SystemClock extends Clock {
  now() { return new Date(); }
}

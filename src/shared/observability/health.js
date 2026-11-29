export function health(_req, res) {
  res.status(200).json({ status: 'ok' });
}

export function readiness(database) {
  return (_req, res) => {
    if (database) {
      res.status(200).json({ status: 'ready' });
    } else {
      res.status(503).json({ status: 'not_ready', reason: 'Database not connected' });
    }
  };
}

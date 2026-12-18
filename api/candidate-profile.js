// Cached clients should reload to discover the Mac backend before sending more changes.
module.exports = (req, res) => {
  res.setHeader('Cache-Control','no-store');
  if (!req.headers.authorization) return res.status(401).end();
  return res.status(410).json({error:'Reload the Careers page to reconnect to profile storage.'});
};

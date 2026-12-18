// Deployment-owned configuration. Never derive the token destination from a request.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const origin = require('../server/careers-origin');
  try {
    const url = new URL(origin);
    if (url.protocol === 'https:' && url.origin === origin) return res.json({origin});
  } catch { /* Report setup failure without exposing environment values. */ }
  return res.status(503).json({error:'Careers backend is offline.'});
};

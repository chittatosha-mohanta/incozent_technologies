const { createHmac } = require('node:crypto');
const { services } = require('../server/firebase');
const { validForm } = require('../server/forms');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).end();
  const data = req.body;
  if (Buffer.byteLength(JSON.stringify(data ?? null)) > 32768) return res.status(413).end();
  if (!validForm(data)) return res.status(400).json({status:'invalid'});
  try {
    const secret = process.env.FORM_WRITER_SECRET;
    const url = new URL(process.env.FORM_WRITER_URL);
    if (!secret || secret.length < 32 || url.origin !== 'https://script.google.com') throw new Error('Configuration');
    // Vercel supplies the client IP on the direct Vercel ingress.
    const ip = req.headers['x-vercel-forwarded-for']?.split(',')[0].trim();
    if (!ip) throw new Error('Missing ingress');
    const key = createHmac('sha256', secret).update(ip).digest('hex');
    const db = services().db;
    const window = Math.floor(Date.now() / 600000);
    const allowed = await db.runTransaction(async transaction => {
      const refs = [key, 'global'].map(id => db.collection('_formLimits').doc(id));
      const reads = await transaction.getAll(...refs);
      const counts = reads.map(s => s.get('window') === window ? s.get('count') : 0);
      if (counts[0] >= 10 || counts[1] >= 150) return false;
      refs.forEach((ref,i) => transaction.set(ref,{window,count:counts[i]+1,expiresAt:new Date(Date.now()+86400000)}));
      return true;
    });
    if (!allowed) return res.status(429).json({status:'busy'});
    const result = await fetch(url, {method:'POST',body:JSON.stringify({secret,data}),signal:AbortSignal.timeout(15000)});
    const receipt = await result.json();
    if (!result.ok || receipt.status !== 'success' || typeof receipt.reference !== 'string') throw new Error('Writer');
    return res.status(201).json({status:'success',reference:receipt.reference});
  } catch { return res.status(503).json({status:'unavailable'}); }
};

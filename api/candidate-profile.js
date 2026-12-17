const { services } = require('../server/firebase');
const { validProfile } = require('../server/profile');
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','private, no-store');
  if (!['GET','PUT','DELETE'].includes(req.method)) return res.status(405).end();
  const token = /^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1];
  if (!token) return res.status(401).end();
  try {
    const {auth,db} = services();
    let user;
    try { user = await auth.verifyIdToken(token,true); }
    catch { return res.status(401).end(); }
    const ref = db.collection('candidateProfiles').doc(user.uid);
    const guard = db.collection('_candidateDeletions').doc(user.uid);
    if (req.method === 'DELETE') {
      if (Date.now()/1000 - user.auth_time > 300) return res.status(403).json({error:'Sign in again to delete your account.'});
      // Atomically stop further writes and erase the profile before removing login.
      // A retry after an Auth failure repeats the same idempotent database batch.
      const batch = db.batch();
      batch.set(guard,{expiresAt:new Date(Date.now()+86400000)});
      batch.delete(ref);
      await batch.commit();
      await auth.deleteUser(user.uid);
      return res.status(204).end();
    }
    if (req.method === 'GET') {
      const snapshot = await ref.get();
      return res.json({profile:snapshot.get('profile') || {}});
    }
    if (!user.email || Buffer.byteLength(JSON.stringify(req.body ?? null)) > 250000 || !validProfile(req.body)) {
      return res.status(400).json({error:'Check your profile fields and entry lengths.'});
    }
    const saved = await db.runTransaction(async transaction => {
      if ((await transaction.get(guard)).exists) return false;
      transaction.set(ref,{email:user.email,profile:req.body,updatedAt:new Date()});
      return true;
    });
    return res.status(saved ? 204 : 409).end();
  } catch { return res.status(503).json({error:'Candidate storage is unavailable. Please retry.'}); }
};

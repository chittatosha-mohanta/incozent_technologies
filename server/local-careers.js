const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {cert, initializeApp} = require('firebase-admin/app');
const {getAuth} = require('firebase-admin/auth');
const {openStore} = require('./local-careers-store');

const host = 'localhost:8210';
const origin = 'http://' + host;
const site = path.resolve(__dirname, '..');
const assets = new Set([
  'candidate.html', 'careers.html', 'css/style.css', 'css/careers.css', 'css/dpdp.css',
  'js/profile-schema.js', 'js/firebase-config.js', 'js/candidate.js', 'js/config.js',
  'content/solutions-data.js', 'js/layout.js', 'js/consent-banner.js',
  'assets/careers.jpg', 'assets/logo_mark_white.png', 'assets/favicon.png', 'favicon.ico',
]);
const types = {'.html':'text/html', '.css':'text/css', '.js':'application/javascript',
  '.jpg':'image/jpeg', '.png':'image/png', '.ico':'image/x-icon'};

function createServer(store, auth, publicOrigin = process.env.CAREERS_PUBLIC_ORIGIN) {
  const publicHost = publicOrigin ? new URL(publicOrigin).host : null;
  if (publicHost && publicOrigin !== 'https://' + publicHost) throw Error('Invalid public tunnel origin');
  const allowedOrigins = new Set(['https://www.incozent.in','https://incozent.in']);
  return http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    function send(code, data) {
      res.statusCode = code;
      if (data === undefined) return res.end();
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(data));
    }
    const remote = publicHost && req.headers.host === publicHost;
    if (remote) {
      if (!allowedOrigins.has(req.headers.origin)) return send(403);
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
      res.setHeader('Vary','Origin');
    } else if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origin)) return send(403);
    try {
      const {pathname} = new URL(req.url, origin);
      const roles = pathname === '/api/opportunities';
      if (remote && !roles && pathname !== '/api/candidate-profile') return send(404);
      if (remote && req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', roles ? 'GET, POST' : 'GET, PUT, DELETE');
        res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, X-Profile-Revision, ngrok-skip-browser-warning');
        return send(204);
      }
      if (!roles && pathname !== '/api/candidate-profile') {
        if (!['GET', 'HEAD'].includes(req.method)) return send(405);
        let file = pathname.slice(1) || 'careers.html';
        if (file === 'careers' || file === 'candidate') file += '.html';
        if (!assets.has(file)) {
          if (/^\/(solutions\/)?[a-z0-9-]+\.html$/.test(pathname) && fs.existsSync(path.join(site, file))) {
            res.setHeader('Location', 'https://www.incozent.in' + pathname);
            return send(302);
          }
          return send(404);
        }
        const bytes = fs.readFileSync(path.join(site, file));
        res.setHeader('Content-Type', types[path.extname(file)]);
        return res.end(req.method === 'HEAD' ? undefined : bytes);
      }

      if (!(roles ? ['GET','POST'] : ['GET','PUT','DELETE']).includes(req.method)) return send(405);
      const token = /^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1];
      if (!token) return send(401, {error:'Please sign in.'});
      let user;
      try {
        user = await auth.verifyIdToken(token, true);
      } catch (error) {
        if (!['auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-expired', 'auth/id-token-revoked',
          'auth/user-disabled', 'auth/user-not-found'].includes(error.code)) throw error;
        return send(401, {error:'Please sign in again.'});
      }
      const admin = Boolean(process.env.CAREERS_ADMIN_UID) && user.uid === process.env.CAREERS_ADMIN_UID;
      if (roles && req.method === 'GET') {
        const role = new URL(req.url, origin).searchParams.get('applicants');
        if (role !== null) return admin ? send(200, store.applicants(role)) : send(403);
        return send(200, {admin, roles: store.listRoles(user.uid)});
      }
      if (req.method === 'GET') return send(200, store.load(user.uid));
      const revision = req.headers['x-profile-revision'];
      if (!roles && !revision) return send(428, {error:'Reload your profile before making changes.'});
      const conflict = {error:'This profile changed in another session. Reload before saving again.'};
      if (req.method === 'DELETE') {
        if (!Number.isFinite(user.auth_time) || Date.now()/1000 - user.auth_time > 300) {
          return send(403, {error:'Sign out and sign back in to delete your local profile.'});
        }
        return store.remove(user.uid, revision) ? send(204) : send(409, conflict);
      }
      if (!user.email) return send(403, {error:'Use an account with an email address.'});
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return send(415);
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > (roles ? 32_000 : 10_000_000)) return send(413, {error:'Profile exceeds the upload limit.'});
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString());
      if (roles) {
        if (body?.action === 'apply' && typeof body.role === 'string') {
          const error = store.apply(user.uid, body.role);
          return error ? send(409, {error}) : send(200, {applied:true});
        }
        if (!admin) return send(403);
        const validText = (key, limit) => typeof body?.[key] === 'string' && body[key].trim() && body[key].length <= limit;
        if (body?.action !== 'publish' || !validText('title',120) || !validText('specialty',80) ||
            !validText('description',4000) || !['Project-based','One-time'].includes(body.kind)) {
          return send(400,{error:'Enter a title, specialty, description and role type.'});
        }
        return send(201,{id:store.publish(user.uid,body)});
      }
      const updated = store.save(user.uid, user.email, body, revision);
      return updated ? send(200, {revision: updated}) : send(409, conflict);
    } catch (error) {
      if (error instanceof RangeError || error instanceof SyntaxError) {
        return send(400, {error:'Check the profile fields and file contents, then try again.'});
      }
      return send(503, {error:'Candidate storage is unavailable. Check the server configuration.'});
    }
  });
}

if (require.main === module) {
  try {
    const settings = path.join(os.homedir(), '.config', 'incozent');
    const adminFile = path.join(settings, 'careers-admin-uid');
    if (!process.env.CAREERS_ADMIN_UID && fs.existsSync(adminFile)) {
      process.env.CAREERS_ADMIN_UID = fs.readFileSync(adminFile, 'utf8').trim();
    }
    const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(settings, 'firebase-admin.json');
    const keyJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const account = JSON.parse(keyJson || fs.readFileSync(keyFile, 'utf8'));
    if (account.project_id !== 'incozent-1d1b4') throw Error('Use credentials for project incozent-1d1b4.');
    const auth = getAuth(initializeApp({credential: cert(account), projectId: account.project_id}));
    const directory = path.join(os.homedir(), 'Library', 'Application Support', 'Incozent Careers');
    process.umask(0o077);
    fs.mkdirSync(directory, {recursive: true, mode: 0o700});
    const store = openStore(path.join(directory, 'students.sqlite'));
    const server = createServer(store, auth, require('./careers-origin'));
    server.on('close', () => store.close());
    server.on('error', () => { console.error('Could not listen on localhost:8210. Check whether the port is in use.'); process.exitCode = 1; });
    server.listen(8210, '127.0.0.1', () => console.log('Careers portal at ' + origin + '/careers'));
  } catch (error) {
    // Parsing and credential errors may include private key material.
    console.error('Careers startup failed. Check the private Firebase Admin credentials for incozent-1d1b4 and the local database directory.');
    process.exitCode = 1;
  }
}

module.exports = {createServer};

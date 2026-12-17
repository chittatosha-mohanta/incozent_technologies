const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
function services() {
  const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if (account.project_id !== 'incozent-1d1b4') throw new Error('Incorrect Firebase project');
  const app = getApps()[0] || initializeApp({credential: cert(account)});
  return { db: getFirestore(app), auth: getAuth(app) };
}
module.exports = { services };

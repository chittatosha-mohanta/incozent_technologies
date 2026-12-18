const test = require('node:test');
const assert = require('node:assert/strict');
const {createServer} = require('../server/local-careers');
const {openStore} = require('../server/local-careers-store');

test('public API supports preflight, profiles, admin publishing and private applications', async t => {
  const store = openStore(':memory:');
  const oldAdmin = process.env.CAREERS_ADMIN_UID;
  process.env.CAREERS_ADMIN_UID = 'admin';
  const auth = {async verifyIdToken(uid, revoked) {
    assert.equal(revoked, true);
    return {uid, email: uid+'@example.test', auth_time: Date.now()/1000};
  }};
  const server = createServer(store, auth, 'https://tunnel.example');
  await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
  t.after(async () => {
    if (oldAdmin === undefined) delete process.env.CAREERS_ADMIN_UID;
    else process.env.CAREERS_ADMIN_UID = oldAdmin;
    await new Promise(resolve => server.close(resolve));
    store.close();
  });
  function call(route, method, uid, body, extra={}) {
    return new Promise((resolve,reject) => {
      const request = require('node:http').request({
        hostname:'127.0.0.1', port:server.address().port, path:route, method,
        headers:{Host:'tunnel.example', Origin:'https://www.incozent.in','Content-Type':'application/json',
          ...(uid && {Authorization:'Bearer '+uid}), ...extra}
      }, async response => {
        let text='';
        for await (const chunk of response) text+=chunk;
        resolve({status:response.statusCode, headers:new Headers(response.headers), json:()=>JSON.parse(text)});
      });
      request.on('error',reject);
      request.end(body && JSON.stringify(body));
    });
  }
  const roles='/api/opportunities', profile='/api/candidate-profile';
  assert.equal((await call(roles,'GET')).status,401);
  assert.equal((await call(profile,'OPTIONS')).headers.get('access-control-allow-origin'),'https://www.incozent.in');
  assert.equal((await call(profile,'GET','member',null,{Origin:'https://other.example'})).status,403);
  assert.equal((await call('/candidate','GET','member')).status,404);
  const role={action:'publish',title:'Test',specialty:'Review',description:'Test role',kind:'One-time'};
  assert.equal((await call(roles,'POST','member',role)).status,403);
  const published=await call(roles,'POST','admin',role);
  assert.equal(published.status,201);
  const {id}=await published.json();
  const {revision}=await (await call(profile,'GET','member')).json();
  assert.equal((await call(profile,'PUT','member',{}, {'X-Profile-Revision':revision})).status,200);
  assert.equal((await call(roles,'POST','member',{action:'apply',role:id})).status,200);
  assert.equal((await call(roles+'?applicants='+id,'GET','member')).status,403);
  assert.deepEqual(await (await call(roles+'?applicants='+id,'GET','admin')).json(),[{email:'member@example.test'}]);
});

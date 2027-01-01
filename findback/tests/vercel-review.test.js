import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.js';
import {createOnlineApp,translatePath} from '../server/vercel-entry.js';
import {mockDb} from './mock-db.js';
const review={username:'reviewer',password:'test-only-unique-review-password'};
test('hosted mode fails closed without remote DB credentials',()=>{
  assert.throws(()=>createOnlineApp({}),/DB_HOST/);
  assert.equal(translatePath('/api?__findback_route=items%2F1%2Fphoto'),'/api/items/1/photo');
  assert.equal(translatePath('/api/items'),'/api/items');
});
test('hosted sign in establishes a secure session for data and photo requests',async()=>{
  const server=createApp(mockDb(),{review,online:true}).listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  const headers={'Content-Type':'application/json','X-FindBack-Request':'1'};
  try{
    assert.equal((await fetch(base+'items',{headers})).status,401);
    assert.deepEqual(await(await fetch(base+'review-session')).json(),{authenticated:false});
    assert.equal((await fetch(base+'review-login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(review)})).status,403);
    assert.equal((await fetch(base+'review-login',{method:'POST',headers,body:JSON.stringify({...review,password:'wrong'})})).status,401);
    const login=await fetch(base+'review-login',{method:'POST',headers,body:JSON.stringify(review)});
    assert.equal(login.status,200);
    const cookie=login.headers.get('set-cookie');assert.match(cookie,/HttpOnly; Secure; SameSite=Strict/);
    const session=cookie.split(';')[0];
    assert.equal((await fetch(base+'items',{headers:{Cookie:session}})).status,200);
    assert.equal((await fetch(base+'items',{headers:{Cookie:session+'x'}})).status,401);
    assert.deepEqual(await(await fetch(base+'review-session',{headers:{Cookie:session}})).json(),{authenticated:true});
    const logout=await fetch(base+'review-logout',{method:'POST',headers:{...headers,Cookie:session}});
    assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
  }finally{await new Promise(r=>server.close(r));}
});

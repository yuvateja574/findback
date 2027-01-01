import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.js';
import {buildOnlinePoolConfig,createOnlineApp,translatePath} from '../server/vercel-entry.js';
import {mockDb} from './mock-db.js';
test('hosted mode fails closed without remote DB credentials and does not require review login',()=>{
  assert.throws(()=>createOnlineApp({}),/DB_HOST/);
  const cfg=buildOnlinePoolConfig({DB_HOST:'db.example.com',DB_NAME:'findback_demo',DB_USER:'demo_user',DB_PASSWORD:'test-only-password'});
  assert.equal(cfg.host,'db.example.com');
  assert.equal(cfg.ssl.rejectUnauthorized,true);
  assert.equal(cfg.ssl.verifyIdentity,true);
  assert.equal(translatePath('/api?__findback_route=items%2F1%2Fphoto'),'/api/items/1/photo');
  assert.equal(translatePath('/api/items'),'/api/items');
});
test('hosted mode serves API routes directly without sign-in',async()=>{
  const server=createApp(mockDb(),{online:true}).listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  try{
    assert.equal((await fetch(base+'health')).status,200);
    const dash=await fetch(base+'dashboard');
    assert.equal(dash.status,200);
    const data=await dash.json();
    assert.ok(Array.isArray(data.items)&&Array.isArray(data.matches)&&Array.isArray(data.claims));
    assert.equal((await fetch(base+'items')).status,200);
    assert.equal((await fetch(base+'matches')).status,200);
    assert.equal((await fetch(base+'claims')).status,200);
  }finally{await new Promise(r=>server.close(r));}
});

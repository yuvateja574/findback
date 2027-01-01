import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.js';
import {readConfig} from '../server/config.js';
import {mockDb,demoDate} from './mock-db.js';
const review={username:'reviewer',password:'unit-test-only-random-secret'};
const credentials='Basic '+Buffer.from(review.username+':'+review.password).toString('base64');
test('local mode stays local; network-facing review requires credentials and a separate DB',()=>{
  assert.equal(readConfig({}).host,'127.0.0.1');
  assert.equal(readConfig({}).review,null);
  assert.throws(()=>readConfig({APP_HOST:'0.0.0.0'}),/REVIEW_MODE/);
  assert.throws(()=>readConfig({REVIEW_MODE:'true'}),/REVIEW_USERNAME/);
  const env={REVIEW_MODE:'true',REVIEW_USERNAME:review.username,REVIEW_PASSWORD:review.password,DB_USER:'demo',DB_PASSWORD:'test-db-password'};
  assert.throws(()=>readConfig({...env,DB_NAME:'findback'}),/separate demo database/);
  assert.throws(()=>readConfig({...env,DB_NAME:'findback_review',DB_HOST:'remote.example'}),/DB_TLS/);
  assert.equal(readConfig({...env,DB_NAME:'findback_review',DB_HOST:'remote.example',DB_TLS:'true'}).db.ssl.rejectUnauthorized,true);
  assert.equal(readConfig({...env,DB_NAME:'findback_review'}).host,'0.0.0.0');
});
test('review credentials protect the site, reports, matches, claims, and photos',async()=>{
  const server=createApp(mockDb(),{review}).listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const url='http://127.0.0.1:'+server.address().port;
  try{
    for(const path of ['/','/api/health','/api/items','/api/claims','/api/matches','/api/items/1/photo']){
      const r=await fetch(url+path);
      assert.equal(r.status,401);
      assert.match(r.headers.get('www-authenticate'),/^Basic /);
      assert.equal(r.headers.get('cache-control'),'no-store');
    }
    assert.equal((await fetch(url+'/healthz')).status,200);
    assert.equal((await fetch(url+'/api/items',{headers:{Authorization:'Basic '+Buffer.from('reviewer:wrong-password').toString('base64')}})).status,401);
    const headers={Authorization:credentials};
    assert.equal((await fetch(url+'/api/items',{headers})).status,200);
    const data={report_type:'lost',title:'Demo item',category:'Books',color:'Green',location:'Block A',event_date:demoDate(-1),description:'Fictional test notebook.',phone_number:'0000000001'};
    const form=new FormData();for(const [k,v] of Object.entries(data))form.append(k,v);
    assert.equal((await fetch(url+'/api/items',{method:'POST',headers,body:form})).status,403);
    assert.equal((await fetch(url+'/api/items',{method:'POST',headers:{...headers,'X-FindBack-Request':'1'},body:form})).status,201);
  }finally{await new Promise(r=>server.close(r));}
});

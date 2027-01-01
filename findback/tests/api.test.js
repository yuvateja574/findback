import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.js';
import {mockDb,demoDate} from './mock-db.js';
const body={report_type:'lost',title:'Demo notebook',category:'Books',color:'Green',location:'Block A',event_date:demoDate(-1),description:'Notebook with a plain green cover.'};
function form(values,photo){
  const f=new FormData();for(const [k,v] of Object.entries(values))f.append(k,String(v));
  if(photo)f.append('photo',new Blob([photo],{type:'image/png'}),'item.png');
  return f;
}
async function withApi(fn){
  const db=mockDb(),server=createApp(db).listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  const request=async(path,method='GET',data)=>{
    const r=await fetch(base+path,{method,...(data instanceof FormData?{body:data}:data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
    return {status:r.status,body:await r.json()};
  };
  try{await fn(request,db,base);}finally{await new Promise(r=>server.close(r));}
}
test('report CRUD, image upload and photo serving through API',async()=>withApi(async(request,db,base)=>{
  assert.equal((await request('health')).status,200);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X7p0AAAAASUVORK5CYII=','base64');
  const created=await request('items','POST',form(body,png));assert.equal(created.status,201);
  const id=created.body.item_id;
  assert.equal((await request('items')).body.find(i=>i.item_id===id).has_photo,1);
  const r=await fetch(base+'items/'+id+'/photo');assert.equal(r.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await r.arrayBuffer()),png);
  assert.equal((await request('items/'+id,'PUT',form({...body,title:'Edited notebook',remove_photo:'true'}))).status,200);
  assert.equal(db.items.find(i=>i.item_id===id).title,'Edited notebook');
  assert.equal((await fetch(base+'items/'+id+'/photo')).status,404);
  assert.equal((await request('items/'+id,'DELETE')).status,200);
  assert.equal(db.items.some(i=>i.item_id===id),false);
}));
test('claim lifecycle is transactional and changes both item statuses',async()=>withApi(async(request,db)=>{
  const suggestions=await request('matches');assert.equal(suggestions.status,200);assert.equal(suggestions.body[0].score,100);
  const c=await request('claims','POST',{lost_item_id:1,found_item_id:2,proof_note:'Distinctive small mark near cover.'});assert.equal(c.status,201);
  const id=c.body.claim_id;
  assert.equal((await request('claims')).body[0].status,'pending');
  assert.equal((await request('matches')).body.some(m=>m.lost.item_id===1&&m.found.item_id===2),false);
  assert.equal((await request('claims','POST',{lost_item_id:1,found_item_id:2,proof_note:'Another identifying mark.'})).status,409);
  assert.equal((await request('items/1','PUT',form(body))).status,409);
  assert.equal((await request('items/1','DELETE')).status,409);
  assert.equal((await request('claims/'+id,'PATCH',{action:'return'})).status,409);
  assert.equal((await request('claims/'+id,'PATCH',{action:'approve'})).status,200);
  assert.deepEqual(db.items.filter(i=>i.item_id<=2).map(i=>i.status),['claimed','claimed']);
  assert.equal((await request('claims/'+id,'PATCH',{action:'return'})).status,200);
  assert.deepEqual(db.items.filter(i=>i.item_id<=2).map(i=>i.status),['returned','returned']);
  assert.equal((await request('claims')).body[0].status,'returned');
  assert.ok(db.calls.includes('commit')&&db.calls.includes('rollback')&&db.calls.includes('release'));
}));
test('rejecting a claim leaves items open, and invalid input cannot insert',async()=>withApi(async(request,db)=>{
  const c=await request('claims','POST',{lost_item_id:3,found_item_id:4,proof_note:'Distinctive sticker on bottle.'});
  assert.equal((await request('claims/'+c.body.claim_id,'PATCH',{action:'reject'})).status,200);
  assert.deepEqual(db.items.filter(i=>[3,4].includes(i.item_id)).map(i=>i.status),['open','open']);
  const count=db.items.length;
  assert.equal((await request('items','POST',form({...body,category:'bad'}))).status,400);
  assert.equal((await request('items','POST',form(body,Buffer.from('not an image')))).status,400);
  assert.equal(db.items.length,count);
  assert.equal((await request('claims','POST',{lost_item_id:1,found_item_id:5,proof_note:'Not the same category'})).status,409);
}));

test('both report types persist and edit optional phone numbers',async()=>withApi(async(request,db)=>{
  const lost=await request('items','POST',form({...body,phone_number:'0000000001'}));
  const found=await request('items','POST',form({...body,report_type:'found',phone_number:'+910000000002'}));
  assert.equal(lost.status,201);assert.equal(found.status,201);
  const records=(await request('items')).body;
  assert.equal(records.find(i=>i.item_id===lost.body.item_id).phone_number,'0000000001');
  assert.equal(records.find(i=>i.item_id===found.body.item_id).phone_number,'+910000000002');
  const updated=await request('items/'+lost.body.item_id,'PUT',form({...body,phone_number:'0000000003'}));
  assert.equal(updated.status,200);
  assert.equal(db.items.find(i=>i.item_id===lost.body.item_id).phone_number,'0000000003');
  assert.equal((await request('items/'+lost.body.item_id,'PUT',form({...body,phone_number:''}))).status,200);
  assert.equal(db.items.find(i=>i.item_id===lost.body.item_id).phone_number,null);
  assert.equal((await request('items','POST',form({...body,phone_number:'invalid'}))).status,400);
}));

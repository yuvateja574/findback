import test from 'node:test';
import assert from 'node:assert/strict';
import {scorePair,getMatches,dayNumber,itemInput,claimInput,photoInput,phoneInput} from '../server/rules.js';
import {demoDate} from './mock-db.js';
const l={item_id:1,report_type:'lost',status:'open',category:'Electronics',color:'Black',location:'Library',event_date:'2026-01-01'};
const f={item_id:2,report_type:'found',status:'open',category:'Electronics',color:'Black',location:'Library',event_date:'2026-01-03'};
test('all matching factors yield 100 points and explain the total',()=>{
  const result=scorePair(l,f);assert.equal(result.score,100);assert.equal(result.factors.reduce((sum,x)=>sum+x.points,0),100);assert.equal(result.days_apart,2);
});
test('different location reduces score by 20 and different color by 25',()=>{
  assert.equal(scorePair(l,{...f,location:'Block A'}).score,80);
  assert.equal(scorePair(l,{...f,color:'White'}).score,75);
  assert.equal(scorePair(l,{...f,color:'White',location:'Block A'}),null);
});
test('category, report types, status and date window are required',()=>{
  for(const changes of [{category:'Bag'},{report_type:'lost'},{status:'claimed'},{event_date:'2025-12-31'},{event_date:'2026-02-02'}])assert.equal(scorePair(l,{...f,...changes}),null);
});
test('date proximity gives 15, 5 or 0 points',()=>{
  assert.equal(scorePair(l,{...f,event_date:'2026-01-08'}).score,100);
  assert.equal(scorePair(l,{...f,event_date:'2026-01-15'}).score,90);
  assert.equal(scorePair(l,{...f,event_date:'2026-01-31'}).score,85);
});
test('matches sort by score and exclude already claimed pairs',()=>{
  const other={...f,item_id:3,location:'Block A'};
  assert.deepEqual(getMatches([l,other,f]).map(m=>m.score),[100,80]);
  assert.equal(getMatches([l,other,f],new Set(['1:2'])).length,1);
});
test('date and report input validation reject incorrect values',()=>{
  assert.equal(dayNumber('2026-02-30'),null);
  const i={report_type:'lost',title:'Calculator',category:'Electronics',color:'Black',location:'Library',event_date:demoDate(),description:'Black calculator.'};
  assert.equal(itemInput(i).length,8);
  for(const changes of [{event_date:'2026-02-30'},{event_date:demoDate(1)},{category:'bad'},{title:''},{description:'a'}])assert.throws(()=>itemInput({...i,...changes}),{status:400});
});
test('claim validation rejects invalid IDs and missing identifying detail',()=>{
  assert.deepEqual(claimInput({lost_item_id:'1',found_item_id:2,proof_note:'Small scratch on the back'}),[1,2,'Small scratch on the back']);
  for(const b of [{lost_item_id:1,found_item_id:1,proof_note:'Small scratch'},{lost_item_id:'1 OR 1',found_item_id:2,proof_note:'Small scratch'},{lost_item_id:1,found_item_id:2,proof_note:'yes'}])assert.throws(()=>claimInput(b),{status:400});
});
test('photo validation accepts image signatures and rejects non-images',()=>{
  const png=Buffer.from([137,80,78,71,13,10,26,10,1]);
  assert.equal(photoInput({buffer:png}).mime,'image/png');
  assert.throws(()=>photoInput({buffer:Buffer.from('<svg>')}),{status:400});
  assert.throws(()=>photoInput({buffer:Buffer.alloc(2*1024*1024+1)}),{status:400});
});

test('phone validation preserves strings and accepts optional local and +91 formats',()=>{
  assert.equal(phoneInput('0000000001'),'0000000001');
  assert.equal(phoneInput('+910000000002'),'+910000000002');
  assert.equal(phoneInput(''),null);
  assert.equal(phoneInput(undefined),null);
  for(const v of ['123','abcdefghij','12345678901234','99999 88888',1234567890])assert.throws(()=>phoneInput(v),{status:400});
});

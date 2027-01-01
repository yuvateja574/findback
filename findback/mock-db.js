// In-memory SQL boundary for automated tests only. The shipped app always uses MySQL.
const dateOffset=(offset=0)=>{
  const d=new Date();d.setDate(d.getDate()+offset);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
};
export const demoDate=dateOffset;
export function mockDb(seed=true){
  let items=seed?[
    {item_id:1,report_type:'lost',title:'Scientific calculator',category:'Electronics',color:'Black',location:'Library',event_date:dateOffset(-3),description:'Black calculator with a cover.',status:'open',has_photo:0,created_at:dateOffset()},
    {item_id:2,report_type:'found',title:'Black calculator',category:'Electronics',color:'Black',location:'Library',event_date:dateOffset(-2),description:'Found near the library study tables.',status:'open',has_photo:0,created_at:dateOffset()},
    {item_id:3,report_type:'lost',title:'Blue water bottle',category:'Bottle',color:'Blue',location:'Cafeteria',event_date:dateOffset(-3),description:'Blue reusable water bottle.',status:'open',has_photo:0,created_at:dateOffset()},
    {item_id:4,report_type:'found',title:'Reusable drink bottle',category:'Bottle',color:'Blue',location:'Cafeteria',event_date:dateOffset(-1),description:'Found near dining area.',status:'open',has_photo:0,created_at:dateOffset()},
    {item_id:5,report_type:'found',title:'Silver key ring',category:'Keys',color:'Silver',location:'Admin Office',event_date:dateOffset(),description:'Small key ring near help desk.',status:'open',has_photo:0,created_at:dateOffset()}
  ]:[];
  let claims=[],itemSeq=10,claimSeq=0,snapshot=null;
  const calls=[];
  const error=(code,message)=>Object.assign(new Error(message),{code});
  const db={calls,get items(){return items;},get claims(){return claims;},async execute(sql,p=[]){
    calls.push({sql,p});
    if(sql==='SELECT 1')return [[{1:1}]];
    if(sql.startsWith('SELECT photo_mime')){const i=items.find(r=>r.item_id===p[0]);return [i?[i]:[]];}
    if(sql.startsWith('SELECT item_id,status FROM items'))return [items.filter(i=>i.item_id===p[0])];
    if(sql.startsWith('SELECT item_id, report_type')&&sql.includes('WHERE item_id IN'))return [items.filter(i=>p.includes(i.item_id))];
    if(sql.startsWith('SELECT item_id, report_type'))return [[...items].reverse().map(({photo_data,photo_mime,...i})=>({...i}))];
    if(sql.startsWith('INSERT INTO items')){const [report_type,title,category,color,location,event_date,description,phone_number,photo_mime,photo_data]=p;items.push({item_id:++itemSeq,report_type,title,category,color,location,event_date,description,phone_number,photo_mime,photo_data,has_photo:photo_data?1:0,status:'open',created_at:dateOffset()});return [{insertId:itemSeq}];}
    if(sql.startsWith('UPDATE items SET report_type')){const id=p.at(-1),i=items.find(i=>i.item_id===id);const [report_type,title,category,color,location,event_date,description,phone_number]=p;Object.assign(i,{report_type,title,category,color,location,event_date,description,phone_number});if(sql.includes('photo_data=?')){i.photo_mime=p[8];i.photo_data=p[9];i.has_photo=1;}if(sql.includes('photo_data=NULL')){i.photo_mime=null;i.photo_data=null;i.has_photo=0;}return [{affectedRows:1}];}
    if(sql.startsWith('DELETE FROM items')){if(claims.some(c=>[c.lost_item_id,c.found_item_id].includes(p[0])))throw error('ER_ROW_IS_REFERENCED_2','Referenced');const before=items.length;items=items.filter(i=>!(i.item_id===p[0]&&i.status==='open'));return [{affectedRows:before-items.length}];}
    if(sql.startsWith('SELECT lost_item_id,found_item_id FROM claims'))return [claims.map(c=>({lost_item_id:c.lost_item_id,found_item_id:c.found_item_id}))];
    if(sql.startsWith('SELECT c.claim_id'))return [[...claims].reverse().map(c=>{const l=items.find(i=>i.item_id===c.lost_item_id),f=items.find(i=>i.item_id===c.found_item_id);return {...c,lost_title:l.title,lost_location:l.location,found_title:f.title,found_location:f.location};})];
    if(sql.startsWith('SELECT claim_id,lost_item_id'))return [claims.filter(c=>c.claim_id===p[0])];
    if(sql.startsWith('SELECT claim_id FROM claims'))return [claims.filter(c=>c.lost_item_id===p[0]||c.found_item_id===p[1]).slice(0,1)];
    if(sql.startsWith('INSERT INTO claims')){const [lost_item_id,found_item_id,proof_note,match_score]=p;if(claims.some(c=>c.lost_item_id===lost_item_id&&c.found_item_id===found_item_id))throw error('ER_DUP_ENTRY','Duplicate');claims.push({claim_id:++claimSeq,lost_item_id,found_item_id,proof_note,match_score,status:'pending',created_at:dateOffset(),resolved_at:null});return [{insertId:claimSeq}];}
    if(sql.startsWith('UPDATE items SET status=')){const status=sql.match(/status='(\w+)'/)[1];items.filter(i=>p.includes(i.item_id)).forEach(i=>i.status=status);return [{affectedRows:2}];}
    if(sql.startsWith('UPDATE claims SET status=')){const c=claims.find(c=>c.claim_id===p[0]);c.status=sql.match(/status='(\w+)'/)[1];c.resolved_at=dateOffset();return [{affectedRows:1}];}
    throw new Error('Unexpected SQL: '+sql);
  },async getConnection(){
    return {execute:db.execute.bind(db),async beginTransaction(){calls.push('begin');snapshot={items:items.map(i=>({...i})),claims:claims.map(c=>({...c}))};},async commit(){calls.push('commit');snapshot=null;},async rollback(){calls.push('rollback');if(snapshot){items=snapshot.items;claims=snapshot.claims;snapshot=null;}},release(){calls.push('release');}};
  }};
  return db;
}

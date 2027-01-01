import express from 'express';
import multer from 'multer';
import {HttpError,bad,idValue,itemInput,claimInput,photoInput,scorePair,getMatches} from './rules.js';

const fields='item_id, report_type, title, category, color, location, event_date, description, phone_number, status, (photo_data IS NOT NULL) AS has_photo, created_at';
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:2*1024*1024,files:1,fields:12,fieldSize:2000}}).single('photo');

export function createApi(db) {
  const router=express.Router();
  const q=async(sql,params=[]) => (await db.execute(sql,params))[0];
  const listItems=()=>q('SELECT '+fields+' FROM items ORDER BY item_id DESC');
  const notFound=(label='Report')=>new HttpError(404,label+' not found.');
  const conflict=message=>new HttpError(409,message);
  async function transaction(work) {
    const con=await db.getConnection();
    let begun=false;
    try{
      await con.beginTransaction();begun=true;
      const query=async(sql,params=[]) => (await con.execute(sql,params))[0];
      const result=await work(query);
      await con.commit();begun=false;
      return result;
    } catch(err) {
      if(begun)try{await con.rollback();}catch(rollbackError){console.error('Rollback failed:',rollbackError.code||rollbackError.message)}
      throw err;
    } finally {con.release();}
  }
  async function lockPair(query,lostId,foundId){
    const rows=await query('SELECT '+fields+' FROM items WHERE item_id IN (?, ?) ORDER BY item_id FOR UPDATE',[lostId,foundId]);
    const lost=rows.find(r=>r.item_id===lostId),found=rows.find(r=>r.item_id===foundId);
    if(!lost||!found)throw notFound();
    if(lost.report_type!=='lost'||found.report_type!=='found')throw bad('Select one lost report and one found report.');
    return {lost,found};
  }
  router.get('/health',async(_req,res)=>{await q('SELECT 1');res.json({status:'ok',database:'connected'});});
  router.get('/dashboard',async(_req,res)=>{
    const items=await listItems();
    const claims=await q(`SELECT c.claim_id,c.lost_item_id,c.found_item_id,c.proof_note,c.match_score,c.status,c.created_at,c.resolved_at,
      l.title AS lost_title,l.location AS lost_location,f.title AS found_title,f.location AS found_location
      FROM claims c JOIN items l ON l.item_id=c.lost_item_id JOIN items f ON f.item_id=c.found_item_id
      ORDER BY c.claim_id DESC`);
    const excluded=new Set(claims.map(c=>c.lost_item_id+':'+c.found_item_id));
    res.json({items,matches:getMatches(items,excluded),claims});
  });
  router.get('/items',async(_req,res)=>{res.json(await listItems());});
  router.get('/items/:id/photo',async(req,res)=>{
    const rows=await q('SELECT photo_mime, photo_data FROM items WHERE item_id=?',[idValue(req.params.id)]);
    if(!rows.length||!rows[0].photo_data)throw notFound('Photo');
    res.set('Content-Type',rows[0].photo_mime);
    res.set('Cache-Control','no-store');
    res.send(rows[0].photo_data);
  });
  router.post('/items',upload,async(req,res)=>{
    const values=itemInput(req.body),photo=photoInput(req.file);
    const result=await q('INSERT INTO items (report_type,title,category,color,location,event_date,description,phone_number,photo_mime,photo_data) VALUES (?,?,?,?,?,?,?,?,?,?)',[...values,photo?.mime||null,photo?.buffer||null]);
    res.status(201).json({item_id:result.insertId});
  });
  router.put('/items/:id',upload,async(req,res)=>{
    const id=idValue(req.params.id),values=itemInput(req.body),photo=photoInput(req.file);
    const remove=req.body.remove_photo==='true';
    // Lock the report so a claim submission cannot race with an edit.
    await transaction(async query=>{
      const rows=await query('SELECT item_id,status FROM items WHERE item_id=? FOR UPDATE',[id]);
      if(!rows.length)throw notFound();
      if(rows[0].status!=='open')throw conflict('Only open reports can be edited.');
      const claims=await query('SELECT claim_id FROM claims WHERE (lost_item_id=? OR found_item_id=?) LIMIT 1',[id,id]);
      if(claims.length)throw conflict('This report has a claim history and cannot be edited.');
      let sql='UPDATE items SET report_type=?,title=?,category=?,color=?,location=?,event_date=?,description=?,phone_number=?';
      if(photo){sql+=',photo_mime=?,photo_data=?';values.push(photo.mime,photo.buffer);}
      else if(remove)sql+=',photo_mime=NULL,photo_data=NULL';
      await query(sql+' WHERE item_id=?',[...values,id]);
    });
    res.json({message:'Report updated.'});
  });
  router.delete('/items/:id',async(req,res)=>{
    const id=idValue(req.params.id);
    const result=await q("DELETE FROM items WHERE item_id=? AND status='open'",[id]);
    if(!result.affectedRows)throw conflict('Only existing open reports can be removed.');
    res.json({message:'Report deleted.'});
  });
  router.get('/matches',async(_req,res)=>{
    const [items,claims]=await Promise.all([listItems(),q('SELECT lost_item_id,found_item_id FROM claims')]);
    const excluded=new Set(claims.map(c=>c.lost_item_id+':'+c.found_item_id));
    res.json(getMatches(items,excluded));
  });
  router.get('/claims',async(_req,res)=>{
    res.json(await q(`SELECT c.claim_id,c.lost_item_id,c.found_item_id,c.proof_note,c.match_score,c.status,c.created_at,c.resolved_at,
      l.title AS lost_title,l.location AS lost_location,f.title AS found_title,f.location AS found_location
      FROM claims c JOIN items l ON l.item_id=c.lost_item_id JOIN items f ON f.item_id=c.found_item_id
      ORDER BY c.claim_id DESC`));
  });
  router.post('/claims',async(req,res)=>{
    const [lostId,foundId,proof]=claimInput(req.body);
    const claimId=await transaction(async query=>{
      const {lost,found}=await lockPair(query,lostId,foundId);
      const match=scorePair(lost,found);
      if(!match)throw conflict('These reports are no longer eligible for a match.');
      const result=await query('INSERT INTO claims (lost_item_id,found_item_id,proof_note,match_score) VALUES (?,?,?,?)',[lostId,foundId,proof,match.score]);
      return result.insertId;
    });
    res.status(201).json({claim_id:claimId});
  });
  router.patch('/claims/:id',async(req,res)=>{
    const id=idValue(req.params.id),action=req.body?.action;
    if(!['approve','reject','return'].includes(action))throw bad('Choose a valid claim action.');
    await transaction(async query=>{
      const rows=await query('SELECT claim_id,lost_item_id,found_item_id,status FROM claims WHERE claim_id=? FOR UPDATE',[id]);
      if(!rows.length)throw notFound('Claim');
      const claim=rows[0];
      if(action==='reject'){
        if(claim.status!=='pending')throw conflict('Only pending claims can be rejected.');
        await query("UPDATE claims SET status='rejected',resolved_at=CURRENT_TIMESTAMP WHERE claim_id=?",[id]);return;
      }
      const {lost,found}=await lockPair(query,claim.lost_item_id,claim.found_item_id);
      if(action==='approve'){
        if(claim.status!=='pending'||lost.status!=='open'||found.status!=='open')throw conflict('This claim or item is no longer available for approval.');
        await query("UPDATE items SET status='claimed' WHERE item_id IN (?,?)",[lost.item_id,found.item_id]);
        await query("UPDATE claims SET status='approved',resolved_at=CURRENT_TIMESTAMP WHERE claim_id=?",[id]);
      } else {
        if(claim.status!=='approved'||lost.status!=='claimed'||found.status!=='claimed')throw conflict('Approve the claim before recording a return.');
        await query("UPDATE items SET status='returned' WHERE item_id IN (?,?)",[lost.item_id,found.item_id]);
        await query("UPDATE claims SET status='returned',resolved_at=CURRENT_TIMESTAMP WHERE claim_id=?",[id]);
      }
    });
    res.json({message:action==='return'?'Item returned.':'Claim '+(action==='approve'?'approved.':'rejected.')});
  });
  return router;
}

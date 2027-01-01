import express from 'express';
import multer from 'multer';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createApi} from './api.js';
import {reviewAuth} from './review-auth.js';
import {createReviewSession} from './review-session.js';

export function createApp(db,{review=null,online=false}={}){
  const app=express();app.disable('x-powered-by');
  app.use((_req,res,next)=>{res.set('X-Content-Type-Options','nosniff');next();});
  app.get('/healthz',(_req,res)=>res.set('Cache-Control','no-store').json({status:'ok'}));
  app.use(express.json({limit:'64kb'}));
  const session=review&&online?createReviewSession(review):null;
  if(session)session.register(app);
  if(review)app.use(reviewAuth(review,session));
  app.use('/api',createApi(db));
  app.use('/api',(_req,res)=>res.status(404).json({message:'API route not found.'}));
  const dist=fileURLToPath(new URL('../dist/',import.meta.url));
  if(existsSync(dist+'index.html'))app.use(express.static(dist));
  else app.get('/',(_req,res)=>res.send('FindBack API is running. Open the Vite frontend at http://127.0.0.1:5175.'));
  app.use((err,_req,res,_next)=>{
    if(err instanceof multer.MulterError)return res.status(400).json({message:err.code==='LIMIT_FILE_SIZE'?'Photo must be smaller than 2 MB.':'Invalid photo upload.'});
    if(err.status>=400&&err.status<500)return res.status(err.status).json({message:err.message});
    if(err.code==='ER_BAD_FIELD_ERROR'&&String(err.message).includes('phone_number'))return res.status(503).json({message:'Run database/upgrade_phone.sql in MySQL Workbench, then refresh.'});
    if(err.code==='ER_DUP_ENTRY')return res.status(409).json({message:'A claim already exists for this pair of reports.'});
    if(err.code==='ER_ROW_IS_REFERENCED_2')return res.status(409).json({message:'This report has a claim history and cannot be deleted.'});
    if(err.code==='ER_USER_LIMIT_REACHED'){
      const m=/'(max_[a-z_]+)'\s+resource\s+\(current value:\s*(\d+)\)/i.exec(err.sqlMessage||err.message||'');
      console.error('MySQL limit reached:',m?m[1]+' (limit '+m[2]+')':err.code);
      return res.status(503).json({message:'The MySQL database connection limit was reached. Close extra Workbench connections or wait a minute and refresh.'});
    }
    if(['ECONNREFUSED','ER_ACCESS_DENIED_ERROR','ER_BAD_DB_ERROR','ETIMEDOUT','ENOTFOUND','ER_NO_SUCH_TABLE'].includes(err.code))return res.status(503).json({message:'MySQL is unavailable. Check your MySQL service, .env settings and database/setup.sql.'});
    console.error('API error:',err.code||err.message);return res.status(500).json({message:'Something went wrong. Check the Node.js terminal.'});
  });
  return app;
}

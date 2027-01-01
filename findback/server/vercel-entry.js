import mysql from 'mysql2/promise';
import {createApp} from './app.js';
import {readConfig} from './config.js';

export function createOnlineApp(env=process.env){
  // Hosted mode cannot be switched to unauthenticated local mode.
  for(const k of ['DB_HOST','DB_NAME','DB_USER','DB_PASSWORD','REVIEW_USERNAME','REVIEW_PASSWORD']){
    if(!env[k])throw new Error('Missing '+k);
  }
  if(['localhost','127.0.0.1','::1'].includes(env.DB_HOST)||env.DB_USER==='root')throw new Error('Use a dedicated remote demo database and non-root user.');
  const config=readConfig({...env,APP_HOST:'0.0.0.0',REVIEW_MODE:'true',DB_TLS:'true',DB_INIT:'false'});
  const pool=mysql.createPool({...config.db,waitForConnections:true,connectionLimit:3,queueLimit:20,connectTimeout:10000,maxIdle:2,idleTimeout:60000});
  return createApp(pool,{review:config.review,online:true});
}
export function translatePath(url){
  const parsed=new URL(url,'http://localhost');
  if(parsed.pathname==='/api'){
    const route=parsed.searchParams.get('__findback_route');
    if(route&&/^[A-Za-z0-9/_-]+$/.test(route))return '/api/'+route;
  }
  return parsed.pathname+parsed.search;
}
let app;
export default function handler(req,res){
  try{
    if(!app)app=createOnlineApp();
    req.url=translatePath(req.url||'/api');
    return app(req,res);
  }catch(e){
    console.error('FindBack configuration:',e.code||e.message);
    res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({message:'Configure the hosted demo database and review login in Vercel environment variables.'}));
  }
}

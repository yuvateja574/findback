import mysql from 'mysql2/promise';
import {createApp} from './app.js';

export function buildOnlinePoolConfig(env=process.env){
  for(const k of ['DB_HOST','DB_NAME','DB_USER','DB_PASSWORD']){
    if(!env[k])throw new Error('Missing '+k);
  }
  if(['localhost','127.0.0.1','::1'].includes(env.DB_HOST)||env.DB_USER==='root')throw new Error('Use a dedicated remote demo database and non-root user.');
  const port=Number(env.DB_PORT||3306);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('DB_PORT must be a valid port.');
  const ssl={
    rejectUnauthorized:true,
    verifyIdentity:true,
    ...(env.DB_SSL_CA?{ca:env.DB_SSL_CA.replace(/\\n/g,'\n')}:{})
  };
  return {
    host:env.DB_HOST,
    port,
    user:env.DB_USER,
    password:env.DB_PASSWORD,
    database:env.DB_NAME,
    dateStrings:true,
    ssl,
    connectTimeout:10000
  };
}

function createRequestDb(config){
  let connPromise=null;
  let closed=false;
  const getConn=()=>{
    if(!connPromise)connPromise=mysql.createConnection(config);
    return connPromise;
  };
  return {
    async execute(sql,params=[]){
      const conn=await getConn();
      return conn.execute(sql,params);
    },
    async getConnection(){
      const conn=await getConn();
      return {
        beginTransaction:()=>conn.beginTransaction(),
        execute:(sql,params=[])=>conn.execute(sql,params),
        commit:()=>conn.commit(),
        rollback:()=>conn.rollback(),
        release:()=>{}
      };
    },
    async close(){
      if(closed||!connPromise)return;
      closed=true;
      const p=connPromise;
      connPromise=null;
      try{const conn=await p;await conn.end();}catch{}
    }
  };
}

export function createOnlineApp(env=process.env){
  const pool=mysql.createPool({...buildOnlinePoolConfig(env),waitForConnections:true,connectionLimit:1,maxIdle:0,idleTimeout:1000});
  return createApp(pool,{online:true});
}

export function translatePath(url){
  const parsed=new URL(url,'http://localhost');
  if(parsed.pathname==='/api'){
    const route=parsed.searchParams.get('__findback_route');
    if(route&&/^[A-Za-z0-9/_-]+$/.test(route))return '/api/'+route;
  }
  return parsed.pathname+parsed.search;
}

export default function handler(req,res){
  let db;
  try{
    const config=buildOnlinePoolConfig();
    db=createRequestDb(config);
    const cleanup=()=>{db.close();};
    res.once('finish',cleanup);
    res.once('close',cleanup);
    const app=createApp(db,{online:true});
    req.url=translatePath(req.url||'/api');
    return app(req,res);
  }catch(e){
    if(db)db.close();
    console.error('FindBack configuration:',e.code||e.message);
    res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({message:'Configure the hosted demo database in Vercel environment variables.'}));
  }
}

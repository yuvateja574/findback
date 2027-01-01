import 'dotenv/config';
import mysql from 'mysql2/promise';
import {readFile} from 'node:fs/promises';
import {createApp} from './app.js';
import {readConfig} from './config.js';

async function main(){
  const config=readConfig();
  if(config.dbInit){
    const connection=await mysql.createConnection({...config.db,multipleStatements:true});
    try{
      const sql=await readFile(new URL('../database/review.sql',import.meta.url),'utf8');
      await connection.query(sql);
      console.log('Review database schema initialized.');
    }finally{await connection.end();}
  }
  const pool=mysql.createPool({...config.db,waitForConnections:true,connectionLimit:10});
  if(config.review){
    try{
      await pool.query('SELECT phone_number FROM items LIMIT 0');
      await pool.query('SELECT claim_id FROM claims LIMIT 0');
      console.log('Review database connection successful.');
    }catch(e){await pool.end();throw new Error('Review database setup failed: '+(e.code||'connection failed'));}
  }
  const app=createApp(pool,{review:config.review});
  const server=app.listen(config.port,config.host);
  let failed=false;
  server.once('listening',async()=>{
    if(failed)return;
    console.log(config.review?'FindBack protected review server is running on port '+config.port+'.':'FindBack API: http://'+config.host+':'+config.port+'/api/health');
    if(!config.review){
      try{await pool.query('SELECT 1');console.log('MySQL connection successful.');}
      catch(e){console.error('MySQL connection failed:',e.code||e.message);console.error('Run database/setup.sql and check your .env file.');}
    }
  });
  server.once('error',async e=>{
    failed=true;
    if(e.code==='EADDRINUSE')console.error('Port '+config.port+' is already in use. Stop the existing server or open http://'+config.host+':'+config.port+'/');
    else console.error('Server startup failed:',e.code||'listen failed');
    await pool.end();process.exitCode=1;
  });
}
main().catch(e=>{console.error('STARTUP ERROR:',e.code||e.message);process.exitCode=1;});

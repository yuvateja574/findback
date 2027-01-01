import 'dotenv/config';
import mysql from 'mysql2/promise';
import {createApp} from './app.js';
const pool=mysql.createPool({
  host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||3306),
  user:process.env.DB_USER||'root',password:process.env.DB_PASSWORD||'',database:process.env.DB_NAME||'findback',
  waitForConnections:true,connectionLimit:10,dateStrings:true
});
const app=createApp(pool);
const port=Number(process.env.PORT||5001);
app.listen(port,'127.0.0.1',async()=>{
  console.log('FindBack API: http://127.0.0.1:'+port+'/api/health');
  try{await pool.query('SELECT 1');console.log('MySQL connection successful.');}
  catch(e){console.error('MySQL connection failed:',e.code||e.message);console.error('Run database/setup.sql and check your .env file.');}
});

import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
const name='__Host-findback_review', ttl=4*60*60;
const hash=x=>createHash('sha256').update(x).digest();
const equal=(a,b)=>timingSafeEqual(hash(String(a)),hash(String(b)));

export function createReviewSession({username,password}){
  const key=hash('FindBack review cookie v1\0'+username+':'+password);
  const signature=payload=>createHmac('sha256',key).update(payload).digest('base64url');
  const token=()=>{
    const payload=Math.floor(Date.now()/1000+ttl)+'.'+randomBytes(24).toString('base64url');
    return payload+'.'+signature(payload);
  };
  const valid=req=>{
    const cookie=String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));
    const value=cookie?.slice(name.length+1)||'';
    if(!/^\d{1,12}\.[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(value))return false;
    const [expiry,nonce,sig]=value.split('.');
    if(Number(expiry)<=Date.now()/1000)return false;
    return equal(sig,signature(expiry+'.'+nonce));
  };
  const cookie=(value,age)=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
  return {valid,register(app){
    const headers=(_req,res,next)=>{res.set('Cache-Control','no-store');res.set('X-Robots-Tag','noindex, nofollow');next();};
    const csrf=(req,res,next)=>req.get('X-FindBack-Request')==='1'?next():res.status(403).json({message:'Use the FindBack website to sign in.'});
    app.get('/api/review-session',headers,(req,res)=>res.json({authenticated:valid(req)}));
    app.post('/api/review-login',headers,csrf,(req,res)=>{
      const u=req.body?.username,p=req.body?.password;
      if(typeof u!=='string'||typeof p!=='string'||u.length>64||p.length>256||!equal(u+':'+p,username+':'+password))return res.status(401).json({message:'Incorrect review username or password.'});
      res.set('Set-Cookie',cookie(token(),ttl)).json({authenticated:true});
    });
    app.post('/api/review-logout',headers,csrf,(_req,res)=>res.set('Set-Cookie',cookie('',0)).json({authenticated:false}));
  }};
}

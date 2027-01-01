import {createHash, timingSafeEqual} from 'node:crypto';

const hash = value => createHash('sha256').update(value).digest();

export function reviewAuth({username,password},session=null) {
  const expected = hash(username+':'+password);
  return (req,res,next) => {
    res.set('Cache-Control','no-store');
    res.set('X-Robots-Tag','noindex, nofollow, noarchive');
    res.set('Referrer-Policy','no-referrer');
    const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(req.headers.authorization || '');
    const supplied = match ? Buffer.from(match[1],'base64') : Buffer.alloc(0);
    const valid = (session?.valid(req) || timingSafeEqual(hash(supplied),expected));
    if (!valid) {
      if(req.get('X-FindBack-Request')!=='1')res.set('WWW-Authenticate','Basic realm="FindBack review", charset="UTF-8"');
      return res.status(401).json({message:'FindBack review access requires the demo credentials.'});
    }
    // Cross-site HTML forms cannot set this custom header; CORS is not enabled.
    if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.get('X-FindBack-Request') !== '1') {
      return res.status(403).json({message:'Please use the FindBack website to submit changes.'});
    }
    next();
  };
}

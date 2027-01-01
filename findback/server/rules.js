export const CATEGORIES = ['Electronics','Bag','Bottle','Books','Keys','Documents','Accessories','Other'];
export const COLORS = ['Black','White','Blue','Navy','Green','Red','Yellow','Orange','Pink','Purple','Brown','Gray','Silver','Multicolor','Other'];
export const LOCATIONS = ['Library','Cafeteria','Block A','Block B','Computer Lab','Sports Ground','Admin Office','Campus Gate','Other'];
export const MIN_SCORE = 60;
export const MAX_DAYS = 30;
export class HttpError extends Error {
  constructor(status, message) { super(message); this.status=status; }
}
export const bad = message=>new HttpError(400,message);
const text = (value,label,min,max)=>{
  if(typeof value!=='string'||value.trim().length<min||value.trim().length>max)throw bad(label+' must be '+min+'–'+max+' characters.');
  return value.trim();
};
const choice=(value,options,label)=>{
  if(!options.includes(value))throw bad('Choose a valid '+label+'.');
  return value;
};
export function idValue(value){
  if(typeof value!=='number'&&!(typeof value==='string'&&/^\d+$/.test(value)))throw bad('Invalid report or claim ID.');
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n<1||n>4294967295)throw bad('Invalid report or claim ID.');
  return n;
}
function todayLocal(){
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function dayNumber(value){
  const match=typeof value==='string'&&/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if(!match)return null;
  const [year,month,day]=match.slice(1).map(Number);
  if(year<2000||year>2100)return null;
  const d=new Date(Date.UTC(year,month-1,day));
  if(d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)return null;
  return Math.floor(d.getTime()/86400000);
}
// An optional Indian mobile number (10 digits, optionally prefixed with +91).
export function phoneInput(value){
  if(value===undefined||value===null||value==='')return null;
  if(typeof value!=='string')throw bad('Enter a 10-digit phone number or leave it blank.');
  const phone=value.trim();
  if(!phone)return null;
  if(!/^(?:\+91)?[0-9]{10}$/.test(phone))throw bad('Enter a 10-digit phone number, optionally starting with +91.');
  return phone;
}
export function itemInput(b={}){
  if(dayNumber(b.event_date)===null||b.event_date>todayLocal())throw bad('Choose a valid date that is not in the future.');
  return [
    choice(b.report_type,['lost','found'],'report type'),
    text(b.title,'Item name',2,100),
    choice(b.category,CATEGORIES,'category'),
    choice(b.color,COLORS,'color'),
    choice(b.location,LOCATIONS,'campus location'),
    b.event_date,
    text(b.description,'Description',5,600),
    phoneInput(b.phone_number)
  ];
}
export function claimInput(b={}){
  const lost=idValue(b.lost_item_id),found=idValue(b.found_item_id);
  if(lost===found)throw bad('Choose two separate reports.');
  return [lost,found,text(b.proof_note,'Ownership detail',8,600)];
}
// The score is an explainable similarity heuristic, not a probability.
export function scorePair(lost,found) {
  if(!lost||!found||lost.report_type!=='lost'||found.report_type!=='found'||lost.status!=='open'||found.status!=='open'||lost.category!==found.category)return null;
  const a=dayNumber(lost.event_date),b=dayNumber(found.event_date);
  if(a===null||b===null||b<a||b-a>MAX_DAYS)return null;
  const gap=b-a;
  const factors=[{label:'Same category',points:40,max:40},{label:'Same color',points:lost.color===found.color?25:0,max:25},{label:'Same campus location',points:lost.location===found.location?20:0,max:20},{label:'Found within 7 days',points:gap<=7?15:gap<=14?5:0,max:15}];
  const score=factors.reduce((sum,x)=>sum+x.points,0);
  return score>=MIN_SCORE?{score,factors,days_apart:gap}:null;
}
export function getMatches(items,excludedPairs=new Set()){
  const lost=items.filter(i=>i.report_type==='lost'&&i.status==='open');
  const found=items.filter(i=>i.report_type==='found'&&i.status==='open');
  const matches=[];
  for(const l of lost)for(const f of found){
    if(excludedPairs.has(l.item_id+':'+f.item_id))continue;
    const result=scorePair(l,f);
    if(result)matches.push({lost:l,found:f,...result});
  }
  return matches.sort((a,b)=>b.score-a.score||a.days_apart-b.days_apart||b.found.item_id-a.found.item_id);
}
export function photoInput(file){
  if(!file)return null;
  const b=file.buffer;
  if(!Buffer.isBuffer(b)||b.length===0||b.length>2*1024*1024)throw bad('Image must be smaller than 2 MB.');
  let mime;
  if(b.length>=3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)mime='image/jpeg';
  else if(b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))mime='image/png';
  else if(b.length>=12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')mime='image/webp';
  else throw bad('Upload a JPEG, PNG or WebP image.');
  return {mime,buffer:b};
}

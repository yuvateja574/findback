import {useEffect,useMemo,useRef,useState} from 'react';
import {Search,Home,ClipboardList,Sparkles,ShieldCheck,Plus,MapPin,CalendarDays,ArrowUpRight,ArrowRight,RefreshCw,Menu,X,AlertCircle,CheckCircle2,Camera,ImagePlus,Inbox,BookOpen,Backpack,Calculator,GlassWater,KeyRound,FileText,Umbrella,Package,Check,Trash2,Pencil,Eye,ChevronRight,Info,SearchX,HandHeart,Phone,LogOut} from 'lucide-react';
import {api} from './api.js';

const NAV=[{id:'overview',label:'Overview',icon:Home},{id:'reports',label:'Item reports',icon:ClipboardList},{id:'matches',label:'Smart matches',icon:Sparkles},{id:'claims',label:'Claim review',icon:ShieldCheck}];
const LABELS={overview:'Overview',reports:'Item reports',matches:'Smart matches',claims:'Claim review'};
const CATEGORIES=['Electronics','Bag','Bottle','Books','Keys','Documents','Accessories','Other'];
const COLORS=['Black','White','Blue','Navy','Green','Red','Yellow','Orange','Pink','Purple','Brown','Gray','Silver','Multicolor','Other'];
const LOCATIONS=['Library','Cafeteria','Block A','Block B','Computer Lab','Sports Ground','Admin Office','Campus Gate','Other'];
const ICONS={Electronics:Calculator,Bag:Backpack,Bottle:GlassWater,Books:BookOpen,Keys:KeyRound,Documents:FileText,Accessories:Umbrella,Other:Package};
const COLORHEX={Black:'#34414c',White:'#e9eef1',Blue:'#4c83c9',Navy:'#30456d',Green:'#538b6b',Red:'#cd5750',Yellow:'#e5b348',Orange:'#de8f46',Pink:'#d78ca8',Purple:'#996bb8',Brown:'#94735a',Gray:'#9ca7aa',Silver:'#b4c3c9',Multicolor:'#7386b8',Other:'#95a3a6'};
const initial={items:[],matches:[],claims:[]};
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function dateLabel(v){if(!v)return '—';const d=new Date(String(v).slice(0,10)+'T00:00:00');return Number.isNaN(d.getTime())?String(v):d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});}
function titleCase(v){return String(v||'').replace(/^./,c=>c.toUpperCase());}
function ItemType({type}){return <span className={'pill '+type}><span className="dot"/>{type==='lost'?'Lost':'Found'}</span>;}
function Status({status}){return <span className={'status '+status}>{titleCase(status)}</span>;}
function Empty({title='No records found',desc='Change your filters or report an item.',action}){return <div className="empty"><span className="empty-icon"><Inbox size={32}/></span><h3>{title}</h3><p>{desc}</p>{action}</div>;}
function ItemVisual({item,small=false}){
  const Icon=ICONS[item.category]||Package;
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[item.item_id,item.has_photo]);
  return <div className={'item-visual '+(small?'mini':'')+' cat-'+item.category.toLowerCase()}>
    {item.has_photo&&!failed?<img src={'/api/items/'+item.item_id+'/photo'} alt={item.title} onError={()=>setFailed(true)}/>:<><Icon size={small?25:43} strokeWidth={1.65}/>{!small&&<span>No photo · {item.category}</span>}</>}
  </div>;
}
function ItemCard({item,onDetails,onEdit,onDelete,compact=false}){
  return <article className={'item-card '+(compact?'compact':'')}>
    <div className="item-media"><ItemVisual item={item}/><div className="media-badge"><ItemType type={item.report_type}/></div></div>
    <div className="item-content">
      <div className="item-heading"><button className="item-title" onClick={()=>onDetails(item)}>{item.title}</button><Status status={item.status}/></div>
      <div className="item-meta"><span><MapPin size={15}/>{item.location}</span><span><CalendarDays size={15}/>{dateLabel(item.event_date)}</span></div>
      <div className="item-tags"><span className="chip"><span className="color-dot" style={{background:COLORHEX[item.color]||'#aaa'}}/>{item.color}</span><span className="chip">{item.category}</span></div>
      <p className="item-desc">{item.description}</p>
      <div className="item-actions"><button className="text-button" onClick={()=>onDetails(item)}>View details <ChevronRight size={15}/></button>{!compact&&item.status==='open'&&<div className="icon-group"><button className="icon-button" title="Edit report" aria-label={'Edit '+item.title} onClick={()=>onEdit(item)}><Pencil size={16}/></button><button className="icon-button danger-icon" title="Delete report" aria-label={'Delete '+item.title} onClick={()=>onDelete(item)}><Trash2 size={16}/></button></div>}</div>
    </div>
  </article>;
}
function MatchCard({match,onClaim,compact=false}){
  const [show,setShow]=useState(false);
  return <article className="match-card">
    <div className="match-header"><div className="score"><Sparkles size={19}/><strong>{match.score}%</strong><span>rule score</span></div><button className="small-button" onClick={()=>onClaim(match)}>Submit claim <ArrowRight size={15}/></button></div>
    <div className="match-pair">
      {[match.lost,match.found].map((item,i)=><div className="match-item" key={item.item_id}><ItemVisual item={item} small/><div className="match-details"><ItemType type={item.report_type}/><strong>{item.title}</strong><small>{item.location} · {dateLabel(item.event_date)}</small></div>{i===0&&<span className="pair-arrow"><ArrowRight size={19}/></span>}</div>)}
    </div>
    {!compact&&<div className="match-footer"><div className="reason-tags">{match.factors.filter(f=>f.points>0).map(f=><span key={f.label}><Check size={13}/>{f.label==='Found within 7 days'&&f.points===5?'Found within 14 days':f.label}</span>)}</div><button className="text-button" onClick={()=>setShow(v=>!v)}>{show?'Hide':'Score'} breakdown <Info size={14}/></button></div>}
    {show&&<div className="score-details">{match.factors.map(f=><div key={f.label}><span>{f.label==='Found within 7 days'&&f.points===5?'Found within 14 days':f.label}</span><strong>{f.points}/{f.max}</strong></div>)}<small>Similarity score, not a probability or proof of ownership.</small></div>}
  </article>;
}
function Dashboard({data,openReport,navigate,openDetails,openClaim}){
  const stats=[
    {name:'Open lost reports',value:data.items.filter(i=>i.status==='open'&&i.report_type==='lost').length,icon:Search,tone:'amber',action:()=>navigate('reports','lost')},
    {name:'Open found reports',value:data.items.filter(i=>i.status==='open'&&i.report_type==='found').length,icon:Package,tone:'teal',action:()=>navigate('reports','found')},
    {name:'Suggested matches',value:data.matches.length,icon:Sparkles,tone:'violet',action:()=>navigate('matches')},
    {name:'Items returned',value:data.claims.filter(c=>c.status==='returned').length,icon:HandHeart,tone:'green',action:()=>navigate('claims')}
  ];
  return <>
    <section className="welcome">
      <div className="welcome-content"><span className="welcome-kicker"><span className="live-dot"/> Campus lost & found</span><h1>Lost it? Found it?<br/>Bring it back.</h1><p>Report an item, discover possible matches, and reunite belongings with their owners.</p><div className="welcome-actions"><button className="primary light-button" onClick={()=>openReport('lost')}><Plus size={18}/> Report lost item</button><button className="secondary dark-button" onClick={()=>openReport('found')}><Package size={18}/> Report found item</button></div></div>
      <div className="welcome-art" aria-hidden="true"><div className="orbit orbit-outer"/><div className="orbit orbit-inner"/><div className="art-card art-lost"><Search size={32}/><span>Lost</span></div><div className="art-card art-found"><Package size={34}/><span>Found</span></div><div className="art-match"><Check size={32}/></div><span className="art-spark">✦</span></div>
    </section>
    <div className="stats-grid">{stats.map(({name,value,icon:Icon,tone,action})=><button className="stat" key={name} onClick={action}><div className="stat-head"><span className={'stat-icon '+tone}><Icon size={21}/></span><ArrowUpRight size={18}/></div><strong>{value}</strong><span>{name}</span></button>)}</div>
    <section className="section"><div className="section-head"><div><h2>Suggested matches</h2><p>Reports with the closest matching details</p></div><button className="text-button" onClick={()=>navigate('matches')}>All matches <ArrowRight size={16}/></button></div>
      {data.matches.length?<div className="matches-grid">{data.matches.slice(0,2).map(m=><MatchCard key={m.lost.item_id+':'+m.found.item_id} match={m} onClaim={openClaim} compact/>)}</div>:<Empty title="No suggested matches yet" desc="Add lost and found reports with similar details to discover matches."/>}
    </section>
    <section className="section"><div className="section-head"><div><h2>Recent reports</h2><p>Latest belongings reported on campus</p></div><button className="text-button" onClick={()=>navigate('reports')}>View all reports <ArrowRight size={16}/></button></div>
      {data.items.length?<div className="item-grid">{data.items.slice(0,3).map(i=><ItemCard key={i.item_id} item={i} onDetails={openDetails} compact/>)}</div>:<Empty title="No item reports yet" desc="Report a lost or found item to get started."/>}
    </section>
  </>;
}
function ReportPage({data,filter,setFilter,openReport,openDetails,openEdit,openDelete}){
  const [search,setSearch]=useState(''),[category,setCategory]=useState('all'),[status,setStatus]=useState('all');
  const items=data.items.filter(i=>(filter==='all'||i.report_type===filter)&&(category==='all'||i.category===category)&&(status==='all'||i.status===status)&&[i.title,i.description,i.location,i.color,i.category].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <div className="page-heading"><div><h1>Item reports</h1><p>Find lost and found belongings, or create a new report.</p></div><div className="heading-actions"><button className="secondary" onClick={()=>openReport('found')}><Plus size={17}/> Report found</button><button className="primary" onClick={()=>openReport('lost')}><Plus size={17}/> Report lost</button></div></div>
    <div className="filter-bar"><div className="segmented" aria-label="Report type">{['all','lost','found'].map(f=><button key={f} className={f===filter?'selected':''} onClick={()=>setFilter(f)}>{f==='all'?'All reports':titleCase(f)}</button>)}</div><div className="filters"><label className="search-box"><Search size={18}/><input aria-label="Search reports" placeholder="Search items or location" value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<button className="icon-button" aria-label="Clear search" onClick={()=>setSearch('')}><X size={15}/></button>}</label><select aria-label="Filter category" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select><select aria-label="Filter status" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{['open','claimed','returned'].map(v=><option key={v} value={v}>{titleCase(v)}</option>)}</select></div></div>
    <p className="results-count">{items.length} {items.length===1?'report':'reports'}</p>
    {items.length?<div className="item-grid">{items.map(i=><ItemCard key={i.item_id} item={i} onDetails={openDetails} onEdit={openEdit} onDelete={openDelete}/>)}</div>:<Empty title="No matching reports" desc="Try another search or change your filters."/>}
  </>;
}
function MatchesPage({data,openClaim}){
  return <><div className="page-heading"><div><h1>Smart matches</h1><p>Rule-based suggestions for open lost and found reports.</p></div><span className="count-badge"><Sparkles size={17}/>{data.matches.length} suggestions</span></div>
    <section className="matching-guide"><div className="guide-top"><span className="guide-icon"><Sparkles size={24}/></span><div><h2>How matching works</h2><p>Same category and a found date within 30 days are required. Only scores of 60 or higher are suggested.</p></div></div><div className="guide-weights">{[['Category',40],['Color',25],['Location',20],['Date proximity',15]].map(([label,v])=><div key={label}><strong>{v}</strong><span>{label}</span></div>)}</div><small>Score is a rule-based similarity ranking, not a probability or verification of ownership.</small></section>
    <div className="section-head match-list-head"><div><h2>Potential matches</h2><p>Highest scores first</p></div></div>
    {data.matches.length?<div className="matches-grid">{data.matches.map(m=><MatchCard key={m.lost.item_id+':'+m.found.item_id} match={m} onClaim={openClaim}/>)}</div>:<Empty title="No eligible matches" desc="New matching reports will appear here automatically."/>}</>;
}
function ClaimsPage({data,review}){
  const [filter,setFilter]=useState('all');
  const claims=data.claims.filter(c=>filter==='all'||c.status===filter);
  const pending=data.claims.filter(c=>c.status==='pending').length;
  return <><div className="page-heading"><div><h1>Claim review</h1><p>Local campus desk view. Verify ownership before handing over an item.</p></div><span className="count-badge"><ShieldCheck size={17}/>{pending} pending</span></div>
    <div className="notice"><Info size={19}/><span>Demo only. The match score cannot prove ownership. A campus staff member should check the identifying detail before approving a return.</span></div>
    <div className="filter-bar"><div className="segmented">{['all','pending','approved','returned','rejected'].map(v=><button key={v} className={filter===v?'selected':''} onClick={()=>setFilter(v)}>{v==='all'?'All claims':titleCase(v)}</button>)}</div></div>
    {claims.length?<div className="claim-list">{claims.map(c=><article className="claim-card" key={c.claim_id}><div className="claim-head"><div><small>Claim #{c.claim_id} · {dateLabel(c.created_at)}</small><h3>{c.lost_title} <span>↔</span> {c.found_title}</h3><p>{c.lost_location} / {c.found_location}</p></div><Status status={c.status}/></div><div className="claim-proof"><div><strong>Ownership detail</strong><p>{c.proof_note}</p></div><div className="claim-score"><strong>{c.match_score}%</strong><small>Rule score at submission</small></div></div><div className="claim-actions">{c.status==='pending'?<><button className="secondary" onClick={()=>review(c,'reject')}>Reject claim</button><button className="primary" onClick={()=>review(c,'approve')}><ShieldCheck size={17}/> Approve claim</button></>:c.status==='approved'?<button className="primary" onClick={()=>review(c,'return')}><CheckCircle2 size={17}/> Mark returned</button>:<span className="muted">Claim {c.status}</span>}</div></article>)}</div>:<Empty title="No claims here yet" desc="Submit a claim from a suggested match to start the review process."/>}
  </>;
}
function ModalShell({title,subtitle,children,onClose,busy,wide=false}){
  const ref=useRef(null);
  useEffect(()=>{ref.current.showModal();},[]);
  return <dialog ref={ref} className={'dialog '+(wide?'wide':'')} onCancel={e=>{e.preventDefault();if(!busy)onClose();}}><div className="dialog-head"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button className="icon-button" aria-label="Close" disabled={busy} onClick={onClose}><X size={22}/></button></div>{children}</dialog>;
}
function ErrorBox({error}){return error?<div className="form-error" role="alert"><AlertCircle size={18}/>{error}</div>:null;}
function ReportDialog({modal,onClose,onSave,busy,error}){
  const item=modal.item;
  const [form,setForm]=useState(item?{report_type:item.report_type,title:item.title,category:item.category,color:item.color,location:item.location,event_date:String(item.event_date).slice(0,10),description:item.description,phone_number:item.phone_number||''}:{report_type:modal.type||'lost',title:'',category:'',color:'',location:'',event_date:today(),description:'',phone_number:''});
  const [file,setFile]=useState(null),[preview,setPreview]=useState(''),[remove,setRemove]=useState(false),[fileError,setFileError]=useState('');
  useEffect(()=>{if(!file){setPreview('');return;}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url);},[file]);
  const change=(key,v)=>setForm(prev=>({...prev,[key]:v}));
  function choosePhoto(e){
    const selected=e.target.files?.[0];if(!selected)return;
    if(selected.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(selected.type)){setFileError('Choose a JPEG, PNG or WebP photo under 2 MB.');e.target.value='';return;}
    setFileError('');setFile(selected);setRemove(false);
  }
  function submit(e){e.preventDefault();if(busy)return;const body=new FormData();Object.entries(form).forEach(([key,v])=>body.append(key,v));if(file)body.append('photo',file);if(remove)body.append('remove_photo','true');onSave(body);}
  const photo=preview||(!remove&&item?.has_photo?'/api/items/'+item.item_id+'/photo':'');
  return <ModalShell title={item?'Edit item report':'Report an item'} subtitle="Describe the item and the last known campus location." onClose={onClose} busy={busy} wide>
    <form onSubmit={submit}><div className="form-body">
      <ErrorBox error={error}/><div className="form-type"><label>Report type</label><div className="segmented type-tabs">{['lost','found'].map(t=><button key={t} disabled={busy} type="button" className={form.report_type===t?'selected':''} onClick={()=>change('report_type',t)}>{t==='lost'?<Search size={17}/>:<Package size={17}/>} {t==='lost'?'I lost an item':'I found an item'}</button>)}</div></div>
      <div className="form-grid"><label className="span-2">Item name <input required maxLength={100} minLength={2} placeholder="e.g. Black scientific calculator" value={form.title} onChange={e=>change('title',e.target.value)}/></label>
      <label>Category<select required value={form.category} onChange={e=>change('category',e.target.value)}><option value="">Select category</option>{CATEGORIES.map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Color<select required value={form.color} onChange={e=>change('color',e.target.value)}><option value="">Select color</option>{COLORS.map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Campus location<select required value={form.location} onChange={e=>change('location',e.target.value)}><option value="">Select location</option>{LOCATIONS.map(v=><option key={v}>{v}</option>)}</select></label>
      <label>{form.report_type==='lost'?'Date lost':'Date found'}<input required type="date" min="2000-01-01" max={today()} value={form.event_date} onChange={e=>change('event_date',e.target.value)}/></label>
      <label className="span-2">Description<textarea required minLength={5} maxLength={600} rows={3} placeholder="General features, size or where it was seen. Do not include contact details." value={form.description} onChange={e=>change('description',e.target.value)}/></label>
      <label className="span-2">Reporter phone number (optional)<input type="tel" inputMode="tel" autoComplete="off" maxLength={13} pattern={"(?:\\+91)?[0-9]{10}"} placeholder="10 digits or +91 followed by 10 digits" value={form.phone_number} onChange={e=>change('phone_number',e.target.value)}/><small>Use a fictional number for this local demo. It appears in report details.</small></label>
      <div className="span-2 photo-input"><label>Item photo (optional)</label><div className="upload-box">{photo?<img src={photo} alt="Item photo preview"/>:<span className="upload-icon"><ImagePlus size={24}/></span>}<div><label className="upload-label">Choose image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto}/></label><small>JPEG, PNG or WebP, up to 2 MB</small></div>{photo&&<button className="icon-button" type="button" aria-label="Remove photo" onClick={()=>{setFile(null);setRemove(true);setFileError('');}}><X size={17}/></button>}</div>{fileError&&<ErrorBox error={fileError}/>}<small>Use item-only photos. Avoid faces, student ID numbers and personal information.</small></div></div>
    </div><div className="dialog-footer"><button type="button" className="secondary" onClick={onClose} disabled={busy}>Cancel</button><button type="submit" className="primary" disabled={busy}>{busy?'Saving…':item?'Save changes':'Submit '+form.report_type+' report'}</button></div></form>
  </ModalShell>;
}
function DetailsDialog({item,onClose}){
  return <ModalShell title={item.title} subtitle={'Report #'+item.item_id} onClose={onClose}><div className="form-body"><ItemVisual item={item}/><div className="detail-status"><ItemType type={item.report_type}/><Status status={item.status}/></div><dl className="detail-list"><div><dt>Category</dt><dd>{item.category}</dd></div><div><dt>Color</dt><dd>{item.color}</dd></div><div><dt>Location</dt><dd>{item.location}</dd></div><div><dt>Date</dt><dd>{dateLabel(item.event_date)}</dd></div></dl><h3>Description</h3><p className="desc-full">{item.description}</p><div className="report-contact"><Phone size={19}/><div><strong>Reporter phone number</strong><p>{item.phone_number||'Not provided'}</p><small>Coordinate handover at the campus help desk.</small></div></div></div><div className="dialog-footer"><button className="secondary" onClick={onClose}>Close</button></div></ModalShell>;
}
function ClaimDialog({match,onClose,onSave,busy,error}){
  const [proof,setProof]=useState('');
  return <ModalShell title="Submit ownership claim" subtitle="A campus desk can review the item details before approving it." onClose={onClose} busy={busy}><form onSubmit={e=>{e.preventDefault();onSave({lost_item_id:match.lost.item_id,found_item_id:match.found.item_id,proof_note:proof});}}><div className="form-body"><ErrorBox error={error}/><div className="claim-preview"><ItemType type="lost"/><strong>{match.lost.title}</strong><ItemType type="found"/><strong>{match.found.title}</strong><span className="score"><Sparkles size={16}/>{match.score}% rule score</span></div><label>Ownership detail<textarea rows={4} minLength={8} maxLength={600} required placeholder="Describe a distinctive feature only the owner would know, such as a small scratch or sticker. Use fictional details for this demo." value={proof} onChange={e=>setProof(e.target.value)}/></label><small>Do not include passwords, identity numbers, addresses or contact details.</small></div><div className="dialog-footer"><button type="button" className="secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="primary" type="submit" disabled={busy}>{busy?'Submitting…':'Submit claim'}</button></div></form></ModalShell>;
}
function ConfirmDialog({modal,onClose,onSave,busy,error}){
  const remove=modal.kind==='delete';
  const labels={approve:['Approve claim?','Confirm that the campus desk has verified the ownership detail. Both reports will become claimed.','Approve claim'],reject:['Reject claim?','This claim will be marked rejected and the reports remain unchanged.','Reject claim'],return:['Record item return?','Confirm the item was handed back. Both reports will be marked returned.','Mark returned']};
  const [title,description,button]=remove?['Delete report?','The report will be permanently removed if it has no claim history.','Delete report']:labels[modal.action];
  return <ModalShell title={title} subtitle={remove?modal.item.title:'Claim #'+modal.claim.claim_id} onClose={onClose} busy={busy}><div className="form-body"><p>{description}</p><ErrorBox error={error}/></div><div className="dialog-footer"><button className="secondary" onClick={onClose} disabled={busy}>Cancel</button><button className={remove||modal.action==='reject'?'danger':'primary'} onClick={onSave} disabled={busy}>{busy?'Working…':button}</button></div></ModalShell>;
}

export default function App({onLogout}={}){
  const [page,setPage]=useState('overview'),[filter,setFilter]=useState('all'),[data,setData]=useState(initial),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(''),[modal,setModal]=useState(null),[modalError,setModalError]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[mobileNav,setMobileNav]=useState(false);
  const reqId=useRef(0);
  async function refresh(showLoading=true){
    const id=++reqId.current;if(showLoading)setLoading(true);setLoadError('');
    try{const [items,matches,claims]=await Promise.all(['items','matches','claims'].map(v=>api(v)));if(id===reqId.current)setData({items,matches,claims});}
    catch(e){if(id===reqId.current)setLoadError(e.message);}
    finally{if(id===reqId.current)setLoading(false);}
  }
  useEffect(()=>{refresh();return()=>{reqId.current++;};},[]);
  useEffect(()=>{if(!message)return;const t=setTimeout(()=>setMessage(''),4500);return()=>clearTimeout(t);},[message]);
  function navigate(next,type='all'){setPage(next);setFilter(type);setMobileNav(false);}
  function open(m){setModalError('');setModal(m);}
  function close(){if(!busy){setModal(null);setModalError('');}}
  const openReport=type=>open({kind:'report',type}),openDetails=item=>open({kind:'detail',item}),openEdit=item=>open({kind:'report',item}),openDelete=item=>open({kind:'delete',item}),openClaim=match=>open({kind:'claim',match}),review=(claim,action)=>open({kind:'review',claim,action});
  async function save(body){
    setBusy(true);setModalError('');
    try{
      let notice;
      if(modal.kind==='report'){await api(modal.item?'items/'+modal.item.item_id:'items',modal.item?'PUT':'POST',body);notice=modal.item?'Report updated.':titleCase(body.get('report_type'))+' report submitted.';navigate('reports','all');}
      if(modal.kind==='claim'){await api('claims','POST',body);notice='Claim submitted for review.';navigate('claims');}
      if(modal.kind==='delete'){await api('items/'+modal.item.item_id,'DELETE');notice='Report deleted.';}
      if(modal.kind==='review'){const result=await api('claims/'+modal.claim.claim_id,'PATCH',{action:modal.action});notice=result.message;}
      setModal(null);setMessage(notice);await refresh(false);
    }catch(e){setModalError(e.message);}
    finally{setBusy(false);}
  }
  const connected=!loading&&!loadError;
  return <div className="shell">
    {mobileNav&&<button className="nav-overlay" onClick={()=>setMobileNav(false)} aria-label="Close navigation"/>}
    <aside className={'sidebar '+(mobileNav?'open':'')}><button className="brand" onClick={()=>navigate('overview')}><span className="brand-mark"><Search size={24}/><span className="brand-check"><Check size={11}/></span></span><span>FindBack<small>Campus lost & found</small></span></button>
      <div className="nav-label">Workspace</div><nav>{NAV.map(({id,label,icon:Icon})=><button key={id} className={'nav-item '+(page===id?'active':'')} aria-current={page===id?'page':undefined} onClick={()=>navigate(id)}><Icon size={20}/><span>{label}</span>{id==='matches'&&data.matches.length>0&&<span className="nav-count">{data.matches.length}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="db-status"><span className={'db-dot '+(connected?'online':'')}/><div><strong>MySQL database</strong><small>{loading?'Connecting…':connected?'Connected':'Disconnected'}</small></div></div><div className="desk"><span className="desk-icon"><ShieldCheck size={20}/></span><div><strong>Campus help desk</strong><small>Demo workspace</small></div></div></div>
    </aside>
    <main><header className="topbar"><div className="crumb"><button className="icon-button menu-button" aria-label="Open menu" onClick={()=>setMobileNav(true)}><Menu size={23}/></button><span>FindBack</span><ChevronRight size={15}/><strong>{LABELS[page]}</strong></div><div className="top-actions">{onLogout&&<button className="icon-button" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut size={20}/></button>}<span className="today"><CalendarDays size={17}/>{dateLabel(today())}</span><button className="icon-button" aria-label="Refresh records" title="Refresh records" onClick={()=>refresh()} disabled={loading||busy}><RefreshCw size={20} className={loading?'spin':''}/></button></div></header>
      <div className="content">
        {loadError?<div className="error-panel" role="alert"><AlertCircle size={26}/><div><h2>Unable to load records</h2><p>{loadError}</p><button className="secondary" onClick={()=>refresh()}><RefreshCw size={16}/> Try again</button></div></div>:loading?<div className="loading"><RefreshCw className="spin" size={24}/> Connecting to MySQL…</div>:page==='overview'?<Dashboard data={data} openReport={openReport} navigate={navigate} openDetails={openDetails} openClaim={openClaim}/>:page==='reports'?<ReportPage data={data} filter={filter} setFilter={setFilter} openReport={openReport} openDetails={openDetails} openEdit={openEdit} openDelete={openDelete}/>:page==='matches'?<MatchesPage data={data} openClaim={openClaim}/>:<ClaimsPage data={data} review={review}/>}
        <footer><span>FindBack © {new Date().getFullYear()}</span><span>React · Node.js · MySQL</span></footer>
      </div>
    </main>
    {modal&&(modal.kind==='report'?<ReportDialog modal={modal} onClose={close} onSave={save} busy={busy} error={modalError}/>:modal.kind==='detail'?<DetailsDialog item={modal.item} onClose={close}/>:modal.kind==='claim'?<ClaimDialog match={modal.match} onClose={close} onSave={save} busy={busy} error={modalError}/>:<ConfirmDialog modal={modal} onClose={close} onSave={()=>save()} busy={busy} error={modalError}/>)}
    {message&&<div className="toast" role="status"><CheckCircle2 size={20}/>{message}<button className="icon-button" onClick={()=>setMessage('')} aria-label="Dismiss message"><X size={16}/></button></div>}
  </div>;
}

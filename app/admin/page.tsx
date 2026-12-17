'use client';
import {useEffect,useState} from 'react';

const TEXT_FIELDS:string[]=['title','subtitle','brand_text','admin_link_text','hero_badge','category_heading','category_description','sub_junior_info','junior_info','senior_info','participant_name_label','name_placeholder','institution_label','competition_code_label','code_placeholder','start_button_text','instruction_text','quiz_heading','quiz_instruction','submit_button_text','completion_badge','completion_heading','completion_message','footer_text'];
const TEXTAREAS:string[]=['category_description','instruction_text','quiz_instruction','completion_message','footer_text'];
const COLOR_FIELDS:string[]=['accent_color','secondary_color','background_color','panel_color','text_color','muted_color','button_text_color'];
const TIMING:{label:string;key:string;dm:number;dq:number}[]=[
 {label:'Sub Junior',key:'sub_junior',dm:15,dq:20},
 {label:'Junior',key:'junior',dm:20,dq:25},
 {label:'Senior',key:'senior',dm:25,dq:30}
];
const FLAG_LABEL:Record<string,string>={no_face:'No face visible',multiple_faces:'More than one person',left_page:'Left the page',camera_off:'Camera turned off',no_camera:'No camera on this device'};

// ---------- PDF question import ----------
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
async function loadPdfJs():Promise<any>{
 const w:any=window;
 if(!w.pdfjsLib){
  await new Promise<void>((res,rej)=>{
   const sc=document.createElement('script');
   sc.src=PDFJS;
   sc.onload=()=>res();
   sc.onerror=()=>rej(new Error('Could not load the PDF reader. Check your internet connection.'));
   document.head.appendChild(sc);
  });
 }
 try{
  const code=await (await fetch(PDFJS_WORKER)).text();
  w.pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
 }catch{
  w.pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS_WORKER;
 }
 return w.pdfjsLib;
}
async function pdfToText(file:File):Promise<string>{
 const lib=await loadPdfJs();
 const doc=await lib.getDocument({data:await file.arrayBuffer()}).promise;
 const out:string[]=[];
 for(let p=1;p<=doc.numPages;p++){
  const page=await doc.getPage(p);
  const tc=await page.getTextContent();
  let line='';
  let lastY:number|null=null;
  for(const it of tc.items as any[]){
   const y=it.transform?it.transform[5]:0;
   if(lastY!==null&&Math.abs(y-lastY)>3){out.push(line);line='';}
   line+=it.str;
   lastY=y;
   if(it.hasEOL){out.push(line);line='';lastY=null;}
  }
  if(line)out.push(line);
 }
 return out.join('\n');
}
const OPT_RE=/^\s*\(?([A-Da-dأابجد])\s*[.)\-:]\s*(.*)$/;
const Q_RE=/^\s*(?:Q\.?\s*)?(\d{1,3})\s*[.)\-:]\s*(.*)$/i;
const ANS_RE=/^\s*(?:correct\s*answer|answer|ans|correct|الإجابة الصحيحة|الإجابة|الجواب|ഉത്തരം)\s*[:\-=]?\s*\(?([A-Da-d1-4أابجد])\)?/i;
const LETTER:Record<string,number>={a:0,b:1,c:2,d:3,'1':0,'2':1,'3':2,'4':3,'أ':0,'ا':0,'ب':1,'ج':2,'د':3};
function parseQuestions(text:string):any[]{
 const lines=text.split(/\r?\n/).map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);
 const list:any[]=[];
 let cur:any=null;
 let target:number=-1; // -1 = question text, >=0 = option index
 for(const l of lines){
  const am=l.match(ANS_RE);
  if(am&&cur){cur.answer=LETTER[am[1].toLowerCase()]??-1;target=-2;continue;}
  const qm=l.match(Q_RE);
  if(qm&&(!cur||cur.options.length>=2||target===-2)){
   cur={question:qm[2],options:[],answer:-1};
   list.push(cur);
   target=-1;
   continue;
  }
  const om=l.match(OPT_RE);
  if(om&&cur){cur.options.push(om[2]);target=cur.options.length-1;continue;}
  if(cur&&target===-1)cur.question=(cur.question+' '+l).trim();
  else if(cur&&target>=0)cur.options[target]=(cur.options[target]+' '+l).trim();
 }
 return list.map(it=>{
  let note='';
  if(!it.question)note='Question text missing';
  else if(it.options.length!==4)note=`Found ${it.options.length} options (need 4)`;
  else if(it.answer<0||it.answer>3)note='Correct answer not found';
  return {...it,ok:!note,note};
 });
}

// ---------- Designed-page reader (one question per page: أ ب ج د + "الإجابة الصحيحة (ب) ...") ----------
type PItem={s:string;x:number;y:number;w:number};
const PERSIAN:Record<string,string>={'\u06CC':'\u064A','\u06D0':'\u064A','\u06BE':'\u0647','\u06C1':'\u0647','\u06C0':'\u0647','\u06A9':'\u0643'};
function cleanStr(s:string):string{
 return s.normalize('NFKC').replace(/[\u06CC\u06D0\u06BE\u06C1\u06C0\u06A9]/g,c=>PERSIAN[c]||c);
}
const MARK_RE=/^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]+$/;
const SWAP:Record<string,string>={'(':')',')':'(','«':'»','»':'«','[':']',']':'[','{':'}','}':'{','<':'>','>':'<'};
const swapBr=(s:string)=>s.replace(/[()«»\[\]{}<>]/g,c=>SWAP[c]);
const HAS_AR=/[\u0600-\u06FF]/;
const IS_LTR=(s:string)=>/[A-Za-z0-9]/.test(s)&&!HAS_AR.test(s);
const IDX:Record<string,number>={'أ':0,'ب':1,'ج':2,'د':3};

function mergeMarks(items:PItem[]):PItem[]{
 const base=items.filter(i=>!MARK_RE.test(i.s.trim())).map(i=>({...i}));
 const marks=items.filter(i=>MARK_RE.test(i.s.trim())).sort((a,b)=>b.x-a.x);
 for(const m of marks){
  let best:PItem|null=null;let bs=1e9;
  for(const b of base){
   if(!HAS_AR.test(b.s))continue;
   const dy=Math.abs(b.y-m.y);
   if(dy>18)continue;
   const sc=Math.abs(m.x-(b.x+0.3*b.w))+dy*0.1;
   if(sc<bs){bs=sc;best=b;}
  }
  if(best&&bs<8)best.s+=m.s.trim();
 }
 return base;
}
function groupLines(its:PItem[]):PItem[][]{
 const a=[...its].sort((m,n)=>n.y-m.y);
 const lines:PItem[][]=[];
 for(const it of a){
  const last=lines[lines.length-1];
  if(last&&Math.abs(last[0].y-it.y)<=4)last.push(it);
  else lines.push([it]);
 }
 return lines;
}
type Word={t:string;x:number;li:number;wi:number};
const GAP=1.2;
function lineWords(its:PItem[],li:number):Word[]{
 const all=its.map(i=>i.s).join('');
 const rtl=HAS_AR.test(all);
 const asc=[...its].sort((m,n)=>m.x-n.x);
 const spatial=rtl?[...asc].reverse():asc; // rtl: right->left
 const gapAfter=(i:number)=>{ // space between spatial[i] and spatial[i+1]
  const a=spatial[i],b=spatial[i+1];
  return rtl?(a.x-(b.x+b.w)>GAP):(b.x-(a.x+a.w)>GAP);
 };
 // build logical token list: {item, spaceBefore}
 const toks:{s:string;x:number;sp:boolean}[]=[];
 if(!rtl){
  spatial.forEach((it,i)=>toks.push({s:it.s,x:it.x,sp:i>0&&gapAfter(i-1)}));
 }else{
  let i=0;
  while(i<spatial.length){
   const L=IS_LTR(spatial[i].s);
   let j=i;
   while(j+1<spatial.length&&IS_LTR(spatial[j+1].s)===L)j++;
   const bound=i>0&&gapAfter(i-1);
   if(!L){
    for(let k=i;k<=j;k++)toks.push({s:swapBr(spatial[k].s),x:spatial[k].x,sp:k===i?bound:gapAfter(k-1)});
   }else{
    for(let k=j;k>=i;k--)toks.push({s:spatial[k].s,x:spatial[k].x,sp:k===j?bound:gapAfter(k)});
   }
   i=j+1;
  }
 }
 const words:Word[]=[];
 for(const t of toks){
  if(!words.length||t.sp)words.push({t:t.s,x:t.x,li,wi:words.length});
  else{words[words.length-1].t+=t.s;words[words.length-1].x=Math.min(words[words.length-1].x,t.x);}
 }
 return words;
}
const clean=(s:string)=>s.replace(/\u0649([\u064B-\u065F\u0670]*)\u0644([\u064B-\u065F\u0670]*)/g,'\u0644$2\u0649$1').replace(/\s+/g,' ').trim();
const stripMarks=(s:string)=>s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,'').replace(/[^\u0600-\u06FFA-Za-z0-9]/g,'');

function parseDesignedPage(raw:PItem[]):any|null{
 const items=mergeMarks(raw.map(i=>({...i,s:cleanStr(i.s)})).filter(i=>i.s.trim()!==''));
 if(!items.length)return null;
 const lines=groupLines(items);
 const W:Word[][]=lines.map((l,i)=>lineWords(l,i));
 const lineText=W.map(ws=>clean(ws.map(w=>w.t).join(' ')));
 const isHeader=(t:string)=>/مسابقة/.test(t)||/^السؤال/.test(t)||/السؤال\s*\d+\s*(?:\/|من)\s*\d+/.test(t);
 const ansLine=lineText.findIndex(t=>/ال[إا]جابة|الجواب/.test(t));
 const MK=/^\(?([أبجد])\)?$/;
 // reading order list of candidate markers
 const cands:{w:Word;k:number}[]=[];
 W.forEach((ws,li)=>{
  if(isHeader(lineText[li]))return;
  if(ansLine>=0&&li>=ansLine)return;
  ws.forEach(w=>{const m=w.t.match(MK);if(m)cands.push({w,k:IDX[m[1]]});});
 });
 const mk:(Word|null)[]=[null,null,null,null];
 const pos=(c:{w:Word})=>c.w.li*1000+c.w.wi;
 let from=-1;
 for(let k=0;k<4;k++){
  let c=cands.find(c=>c.k===k&&pos(c)>from&&(k>0||c.w.wi===0))||cands.find(c=>c.k===k&&pos(c)>from)||cands.find(c=>c.k===k);
  if(!c)return null;
  mk[k]=c.w;from=pos(c);
 }
 const firstOptLine=Math.min(...mk.map(w=>w!.li));
 // question
 const qWords:string[]=[];
 for(let li=0;li<firstOptLine;li++){
  if(isHeader(lineText[li]))continue;
  qWords.push(lineText[li]);
 }
 const question=clean(qWords.join(' '));
 // options: assign words to markers (2 columns x 2 rows) by x and y
 const lineY=(li:number)=>lines[li][0].y;
 const mkY=mk.map(w=>lineY(w!.li));
 const colOK=mk[0]!.x>mk[1]!.x&&mk[2]!.x>mk[3]!.x&&Math.abs(mk[0]!.x-mk[2]!.x)<30&&Math.abs(mk[1]!.x-mk[3]!.x)<30;
 const opts:string[][]=[[],[],[],[]];
 const endLine=ansLine>=0?ansLine:W.length;
 const leftX=Math.max(mk[1]!.x,mk[3]!.x);
 for(let li=firstOptLine;li<endLine;li++){
  if(isHeader(lineText[li]))continue;
  for(const w of W[li]){
   if(mk.includes(w))continue;
   let owner=-1;
   if(colOK){
    const right=w.x>leftX+6;
    const col=right?[0,2]:[1,3];
    const y=lineY(li);
    // closest marker of this column at or above the word
    const above=col.filter(k=>mkY[k]>=y-6).sort((p,q)=>mkY[p]-mkY[q]);
    owner=above.length?above[0]:col[0];
   }else{
    // sequential fallback
    for(let k=0;k<4;k++){if(mk[k]!.li*1000+mk[k]!.wi<=li*1000+w.wi)owner=k;}
   }
   if(owner>=0)opts[owner].push(w.t);
  }
 }
 const options=opts.map(a=>clean(a.join(' ')));
 // answer
 let ans=-1;let ansText='';
 if(ansLine>=0){
  const t=lineText[ansLine];
  const m=t.match(/[()]\s*([أبجدا])\s*[()]/);
  if(m)ans=IDX[m[1]==='ا'?'أ':m[1]]??-1;
  ansText=t;
 }
 let warn='';
 if(ans>=0){
  const o=stripMarks(options[ans]);
  const t=ansText.replace(/ال[إا]جابة|الصحيحة|الجواب/g,' ');
  const m=t.match(/[()]\s*([أبجدا])\s*[()]/);
  const rem=stripMarks(m?(t.slice(0,m.index)+' '+t.slice((m.index||0)+m[0].length)):t);
  if(o&&rem&&!o.includes(rem)&&!rem.includes(o))warn='Please check: answer text differs from the option';
 }else{
  const t=stripMarks(ansText);
  const hits=options.map((o,i)=>stripMarks(o)&&t.includes(stripMarks(o))?i:-1).filter(i=>i>=0);
  if(hits.length===1){ans=hits[0];}
 }
 let note='';
 if(!question)note='Question text not found';
 else if(options.some(o=>!o))note='An option is empty';
 else if(ans<0)note='Correct answer not found';
 return {question,options,answer:ans,ok:!note,note,warn};
}

async function pdfToPages(file:File):Promise<PItem[][]>{
 const lib=await loadPdfJs();
 const doc=await lib.getDocument({data:await file.arrayBuffer()}).promise;
 const pages:PItem[][]=[];
 for(let p=1;p<=doc.numPages;p++){
  const page=await doc.getPage(p);
  const tc=await page.getTextContent();
  pages.push((tc.items as any[])
   .filter(it=>typeof it.str==='string'&&it.str.trim()!=='')
   .map(it=>({s:it.str as string,x:it.transform[4] as number,y:it.transform[5] as number,w:(it.width||0) as number})));
 }
 return pages;
}

export default function Admin(){const [logged,setLogged]=useState(false),[password,setPassword]=useState(''),[data,setData]=useState<any>(null),[error,setError]=useState(''),[tab,setTab]=useState('Results'),[filter,setFilter]=useState('All');const [q,setQ]=useState<any>({category:'Sub Junior',question:'',options:['','','',''],answer:0});const [editing,setEditing]=useState<number|null>(null);
 const [snapSummary,setSnapSummary]=useState<Record<number,{total:number;flagged:number}>>({});const [viewer,setViewer]=useState<any>(null);const [audioView,setAudioView]=useState<any>(null);
 const [imp,setImp]=useState<any>({category:'Sub Junior',items:null,busy:false,msg:''});
 async function load(){const r=await fetch('/api/admin/data');const d=await r.json();if(r.ok){setData(d);setLogged(true);loadSummary();}else setError(d.error||'Please log in');}
 async function loadSummary(){try{const r=await fetch('/api/admin/snapshots');if(!r.ok)return;const d=await r.json();const m:Record<number,{total:number;flagged:number}>={};(d.rows||[]).forEach((x:any)=>{m[x.participant_id]={total:x.total,flagged:x.flagged};});setSnapSummary(m);}catch{}}
 async function openSnaps(r:any){setViewer({r,rows:null});try{const res=await fetch(`/api/admin/snapshots?participantId=${r.id}`);const d=await res.json();setViewer({r,rows:d.rows||[]});}catch{setViewer({r,rows:[]});}}
 async function openAudio(r:any){setAudioView({r,rows:null});try{const res=await fetch(`/api/audio?participantId=${r.id}`);const d=await res.json();setAudioView({r,rows:Array.isArray(d)?d:[]});}catch{setAudioView({r,rows:[]});}}
 async function deleteSnaps(id?:number){if(!confirm(id?'Delete all camera photos of this participant?':'Delete ALL camera photos of ALL participants?'))return;await fetch('/api/admin/snapshots',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({participantId:id})});if(id)setViewer(null);await loadSummary();}
 useEffect(()=>{load();},[]);
 async function login(){setError('');const r=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});const d=await r.json();if(!r.ok){setError(d.error);return;}setPassword('');await load();}
 async function saveQuestion(){const r=await fetch('/api/admin/questions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...q,id:editing||undefined})});const d=await r.json();if(!r.ok){setError(d.error);return;}setQ({category:'Sub Junior',question:'',options:['','','',''],answer:0});setEditing(null);await load();}
 function pickPdf(){
  const inp=document.createElement('input');
  inp.type='file';
  inp.accept='application/pdf';
  inp.style.display='none';
  document.body.appendChild(inp);
  inp.onchange=async()=>{
   const f=inp.files?.[0];
   if(inp.parentNode)inp.parentNode.removeChild(inp);
   if(!f)return;
   setImp((s:any)=>({...s,busy:true,msg:'',items:null}));
   try{
    const pages=await pdfToPages(f);
    let items:any[]=pages.map(parseDesignedPage).filter(Boolean) as any[];
    let usedPages=pages.length;
    if(!items.length){
     const text=await pdfToText(f);
     if(!text.trim()){setImp((s:any)=>({...s,busy:false,msg:'No text found in this PDF. It may be a scanned image, so it cannot be read.'}));return;}
     items=parseQuestions(text);
     usedPages=0;
    }
    setImp((s:any)=>({...s,busy:false,items,pages:usedPages,msg:items.length?'':'No questions found. Check the PDF format shown above.'}));
   }catch(e){
    setImp((s:any)=>({...s,busy:false,msg:e instanceof Error?e.message:'Could not read this PDF'}));
   }
  };
  inp.click();
 }
 async function importAll(){
  const good=(imp.items||[]).filter((x:any)=>x.ok);
  if(!good.length)return;
  setImp((s:any)=>({...s,busy:true,msg:''}));
  let n=0;
  for(const it of good){
   const r=await fetch('/api/admin/questions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({category:imp.category,question:it.question,options:it.options,answer:it.answer})});
   if(!r.ok){const d=await r.json().catch(()=>({}));setImp((s:any)=>({...s,busy:false,msg:`Stopped after ${n} questions: ${d.error||'save failed'}`}));await load();return;}
   n++;
  }
  setImp((s:any)=>({...s,busy:false,items:null,msg:''}));
  setError(`${n} questions added to ${imp.category}`);
  await load();
 }
 async function removeQuestion(id:number){if(!confirm('Delete this question?'))return;await fetch('/api/admin/questions',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});await load();}
 async function removeResult(r:any){if(!confirm(`Permanently delete the result for ${r.name} (${r.category})? This also removes this participant record.`))return;setError('');const res=await fetch('/api/admin/results',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:r.id})});const d=await res.json();if(!res.ok){setError(d.error||'Could not delete result');return;}await load();}
 async function saveSettings(){const r=await fetch('/api/admin/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data.settings)});const d=await r.json();setError(r.ok?'Settings saved':d.error);await load();}
 async function logout(){await fetch('/api/admin/logout',{method:'POST'});setLogged(false);setData(null);}
 function csv(){const rows=[['Name','Institution','Category','Score','Total','Submitted'],...(data?.results||[]).map((r:any)=>[r.name,r.institution,r.category,r.score,r.total,r.submitted_at])];const content=rows.map((r:any[])=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(',')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/csv'}));a.download='lugha-quest-results.csv';a.click();URL.revokeObjectURL(a.href);}
 const setSetting=(k:string,v:any)=>setData((d:any)=>({...d,settings:{...d.settings,[k]:v}}));
 function pickImage(key:string,maxW:number,png?:boolean){
  const inp=document.createElement('input');
  inp.type='file';
  inp.accept='image/*';
  inp.style.display='none';
  document.body.appendChild(inp);
  inp.onchange=()=>{
   const f=inp.files?.[0];
   if(inp.parentNode)inp.parentNode.removeChild(inp);
   if(!f)return;
   const rd=new FileReader();
   rd.onerror=()=>setError('Could not read this file');
   rd.onload=()=>{
    const result=String(rd.result);
    if(f.type==='image/svg+xml'){
     setSetting(key,result);
     setError('Image selected. Click "Save & publish website" to apply.');
     return;
    }
    const img=new Image();
    img.onload=()=>{
     const s=Math.min(1,maxW/img.width);
     const c=document.createElement('canvas');
     c.width=Math.round(img.width*s);
     c.height=Math.round(img.height*s);
     c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);
     setSetting(key,png?c.toDataURL('image/png'):c.toDataURL('image/jpeg',0.7));
     setError('Image selected. Click "Save & publish website" to apply.');
    };
    img.onerror=()=>setError('Could not decode this image. Try a JPG or PNG.');
    img.src=result;
   };
   rd.readAsDataURL(f);
  };
  inp.click();
 }
 if(!logged)return <main className="wrap" style={{maxWidth:500,paddingTop:100}}><a href="/" className="small">← Back to website</a><section className="panel" style={{marginTop:20}}><div className="brand">LUGHA QUEST 2026</div><h1>Admin Login</h1><p className="muted">Enter the administrator password to continue.</p><label>Admin password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} onKeyDown={e=>e.key==='Enter'&&login()} placeholder="Password"/>{error&&<p className="notice">{error}</p>}<div className="space"/><button onClick={login}>Secure Login</button></section></main>;
 const results=(data.results||[]).filter((r:any)=>filter==='All'||r.category===filter);
 return <main className="wrap"><header className="top"><div><div className="brand">LUGHA QUEST 2026</div><h1>Admin Dashboard</h1></div><div className="row"><a href="/" className="small">View website ↗</a><button className="secondary" onClick={logout}>Logout</button></div></header><nav className="adminnav">{['Results','Questions','Settings','Website Editor'].map(t=><button className={tab===t?'':'secondary'} key={t} onClick={()=>setTab(t)}>{t}</button>)}</nav>{error&&<p className="notice">{error}</p>}
 {tab==='Results'&&<section className="panel"><div className="top"><h2>Participant results</h2><div className="row"><select value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option><option>Sub Junior</option><option>Junior</option><option>Senior</option></select><button onClick={csv}>Export CSV</button><button className="danger" onClick={()=>deleteSnaps()}>Delete all camera photos</button></div></div>
 {viewer&&<div className="q" style={{marginBottom:20}}><div className="row"><strong>Camera photos: {viewer.r.name} ({viewer.r.category})</strong><span style={{flex:1}}/><button className="danger" onClick={()=>deleteSnaps(viewer.r.id)}>Delete photos</button><button className="secondary" onClick={()=>setViewer(null)}>Close</button></div>{!viewer.rows&&<p className="muted">Loading…</p>}{viewer.rows&&!viewer.rows.length&&<p className="muted">No photos.</p>}<div className="grid" style={{marginTop:12}}>{(viewer.rows||[]).map((s:any)=><div key={s.id}><img src={s.image} alt="snapshot" style={{width:'100%',borderRadius:8,border:s.flag?'2px solid #ff7777':'1px solid var(--line)'}}/><div className="small">{new Date(s.taken_at).toLocaleTimeString()}{s.flag?` · ${FLAG_LABEL[s.flag]||s.flag}`:''}</div></div>)}</div></div>}
 {audioView&&<div className="q" style={{marginBottom:20}}><div className="row"><strong>Voice recordings: {audioView.r.name} ({audioView.r.category})</strong><span style={{flex:1}}/><button className="secondary" onClick={()=>setAudioView(null)}>Close</button></div>{!audioView.rows&&<p className="muted">Loading…</p>}{audioView.rows&&!audioView.rows.length&&<p className="muted">No audio recorded.</p>}{(audioView.rows||[]).map((a:any,i:number)=><div key={a.id} style={{marginTop:10}}><div className="small">Part {i+1} · {new Date(a.created_at).toLocaleTimeString()}</div><audio controls preload="none" src={`/api/audio/${a.id}`} style={{width:'100%'}}/></div>)}</div>}
 <div style={{overflowX:'auto'}}><table className="table"><thead><tr><th>Name</th><th>Institution</th><th>Category</th><th>Score</th><th>Submitted</th><th>Camera</th><th>Audio</th><th>Action</th></tr></thead><tbody>{results.map((r:any)=><tr key={r.id}><td>{r.name}</td><td>{r.institution}</td><td>{r.category}</td><td>{r.score??'—'} / {r.total??'—'}</td><td>{r.submitted_at?new Date(r.submitted_at).toLocaleString():'In progress'}</td><td>{snapSummary[r.id]?<button className="secondary" onClick={()=>openSnaps(r)}>{snapSummary[r.id].flagged>0?`⚠ ${snapSummary[r.id].flagged} flags · `:''}{snapSummary[r.id].total} photos</button>:<span className="muted">—</span>}</td><td><button className="secondary" onClick={()=>openAudio(r)}>▶ Audio</button></td><td><button className="danger" onClick={()=>removeResult(r)}>Delete</button></td></tr>)}</tbody></table></div>{!results.length&&<p className="muted">No participant results yet.</p>}</section>}
 {tab==='Questions'&&<section className="panel"><h2>{editing?'Edit question':'Add question'}</h2><label>Category</label><select value={q.category} onChange={e=>setQ({...q,category:e.target.value})}><option>Sub Junior</option><option>Junior</option><option>Senior</option></select><label>Question</label><textarea value={q.question} onChange={e=>setQ({...q,question:e.target.value})}/>{q.options.map((v:string,i:number)=><div key={i}><label>Option {i+1}</label><input value={v} onChange={e=>setQ({...q,options:q.options.map((x:string,j:number)=>j===i?e.target.value:x)})}/></div>)}<label>Correct answer</label><select value={q.answer} onChange={e=>setQ({...q,answer:Number(e.target.value)})}>{[0,1,2,3].map(i=><option value={i} key={i}>Option {i+1}</option>)}</select><div className="space"/><div className="row"><button onClick={saveQuestion}>Save question</button>{editing&&<button className="secondary" onClick={()=>{setEditing(null);setQ({category:'Sub Junior',question:'',options:['','','',''],answer:0});}}>Cancel</button>}</div><hr style={{borderColor:'var(--line)',margin:'25px 0'}}/><div className="q" style={{marginBottom:24}}><h2>Import questions from PDF</h2><p className="small">Supported PDFs: (1) one question per page with أ ب ج د option boxes and "الإجابة الصحيحة (ب) ..." at the bottom, or (2) text like "1. Question / A) .. B) .. C) .. D) .. / Answer: B". Scanned (image-only) PDFs cannot be read.</p><label>Category for these questions</label><select value={imp.category} onChange={e=>setImp({...imp,category:e.target.value})}><option>Sub Junior</option><option>Junior</option><option>Senior</option></select><div className="space"/><button className="secondary" onClick={pickPdf} disabled={imp.busy}>{imp.busy?'Please wait…':'Choose PDF'}</button>{imp.msg&&<p className="notice">{imp.msg}</p>}{imp.items&&imp.items.length>0&&<><p className="small" style={{marginTop:12}}>{imp.items.filter((x:any)=>x.ok).length} ready to add · {imp.items.filter((x:any)=>!x.ok).length} will be skipped. Check the list, then click Add.{imp.pages?` (PDF pages read: ${imp.pages}, the cover page is ignored)`:''}</p><div style={{maxHeight:420,overflowY:'auto',marginTop:8}}>{imp.items.map((it:any,i:number)=><div key={i} className="small" style={{padding:'8px 0',borderBottom:'1px solid var(--line)',color:it.ok?undefined:'#ff7777'}}><div dir="auto" style={{fontWeight:600}}>{i+1}. {it.question}</div>{it.options.map((o:string,j:number)=><div key={j} dir="auto" style={{marginLeft:12,color:j===it.answer?'var(--accent)':undefined}}>{'ABCD'[j]||j+1}) {o}{j===it.answer?' ✓':''}</div>)}{!it.ok&&<div>⚠ {it.note} — will be skipped</div>}{it.ok&&it.warn&&<div style={{color:'#ffb74d'}}>⚠ {it.warn}</div>}</div>)}</div><div className="space"/><div className="row"><button onClick={importAll} disabled={imp.busy||!imp.items.some((x:any)=>x.ok)}>{imp.busy?'Adding…':`Add ${imp.items.filter((x:any)=>x.ok).length} questions to ${imp.category}`}</button><button className="secondary" onClick={()=>setImp({...imp,items:null,msg:''})}>Cancel</button></div></>}</div><hr style={{borderColor:'var(--line)',margin:'25px 0'}}/><h2>Question bank ({data.questions.length})</h2>{data.questions.map((item:any)=><div className="q" key={item.id}><div className="row"><span className="pill">{item.category}</span><strong>{item.question}</strong><span style={{flex:1}}/><button className="secondary" onClick={()=>{setEditing(item.id);setQ({...item,options:[...item.options]});}}>Edit</button><button className="danger" onClick={()=>removeQuestion(item.id)}>Delete</button></div></div>)}</section>}
 {tab==='Settings'&&<section className="panel"><h2>Competition settings</h2><label>Competition status</label><select value={data.settings.status} onChange={e=>setSetting('status',e.target.value)}><option>Draft</option><option>Active</option><option>Closed</option></select><label>Competition code</label><input value={data.settings.competition_code||''} onChange={e=>setSetting('competition_code',e.target.value)}/>
 <h3 style={{marginTop:24}}>Quiz time & number of questions</h3>
 <div className="grid">{TIMING.map(t=><div key={t.key}><label>{t.label} · minutes</label><input type="number" min={1} max={240} value={data.settings[`${t.key}_minutes`]??t.dm} onChange={e=>setSetting(`${t.key}_minutes`,e.target.value)}/><label>{t.label} · number of questions</label><input type="number" min={1} max={200} value={data.settings[`${t.key}_questions`]??t.dq} onChange={e=>setSetting(`${t.key}_questions`,e.target.value)}/></div>)}</div>
 <h3 style={{marginTop:24}}>Camera monitoring</h3>
 <label>Require participant camera (photo checks)</label><select value={data.settings.require_camera?'yes':'no'} onChange={e=>setSetting('require_camera',e.target.value==='yes')}><option value="no">No, camera off</option><option value="yes">Yes, camera required</option></select>
 <p className="small">When ON, participants must allow their camera and microphone. Photos are saved and flagged if no face / more than one face is seen, and voice is recorded. Review them in Results → Camera / Audio. If cameras cause problems on the day, set this to No and save.</p>
 <h3 style={{marginTop:24}}>Leaderboard</h3>
 <label>Publish leaderboard (page: /leaderboard)</label><select value={data.settings.show_leaderboard?'yes':'no'} onChange={e=>setSetting('show_leaderboard',e.target.value==='yes')}><option value="no">No, keep hidden</option><option value="yes">Yes, publish results</option></select>
 <div className="space"/><button onClick={saveSettings}>Save settings</button><p className="small">Active allows participants to begin. Closed stops new entries. Time and question count apply to participants who start after saving.</p></section>}
 {tab==='Website Editor'&&<section className="panel"><h2>Full Website Editor</h2><p className="muted">Change the public website text, colours, logo and background here. Save once to publish the changes. Leave a field empty to use the default text.</p>
 <h3>Website text</h3>{TEXT_FIELDS.map(k=><div key={k}><label>{k.replaceAll('_',' ')}</label>{TEXTAREAS.includes(k)?<textarea rows={2} value={data.settings[k]??''} onChange={e=>setSetting(k,e.target.value)}/>:<input value={data.settings[k]??''} onChange={e=>setSetting(k,e.target.value)}/>}</div>)}
 <h3 style={{marginTop:28}}>Colour palette</h3><div className="grid">{COLOR_FIELDS.map(k=><div key={k}><label>{k.replaceAll('_',' ')}</label><div className="row"><input type="color" style={{width:62,height:48,padding:4}} value={data.settings[k]||'#000000'} onChange={e=>setSetting(k,e.target.value)}/><input value={data.settings[k]||''} onChange={e=>setSetting(k,e.target.value)}/></div></div>)}</div>
 <h3 style={{marginTop:28}}>Images & typography</h3>
 <label>Logo image</label>
 <div className="row"><button className="secondary" onClick={()=>pickImage('logo_url',400,true)}>Choose logo from device</button>{data.settings.logo_url&&<button className="danger" onClick={()=>setSetting('logo_url','')}>Remove</button>}</div>
 {data.settings.logo_url&&<img src={data.settings.logo_url} alt="logo preview" style={{height:48,marginTop:10}}/>}
 <label>…or paste a logo link</label><input value={String(data.settings.logo_url||'').startsWith('data:')?'':(data.settings.logo_url||'')} onChange={e=>setSetting('logo_url',e.target.value)} placeholder="https://..."/>
 <label>Background image</label>
 <div className="row"><button className="secondary" onClick={()=>pickImage('page_background_image',1600)}>Choose background from device</button>{data.settings.page_background_image&&<button className="danger" onClick={()=>setSetting('page_background_image','')}>Remove</button>}</div>
 {data.settings.page_background_image&&<div style={{height:130,marginTop:10,borderRadius:10,border:'1px solid var(--line)',backgroundImage:`url("${data.settings.page_background_image}")`,backgroundSize:'cover',backgroundPosition:'center'}}/>}
 <label>…or paste a background link</label><input value={String(data.settings.page_background_image||'').startsWith('data:')?'':(data.settings.page_background_image||'')} onChange={e=>setSetting('page_background_image',e.target.value)} placeholder="https://..."/>
 <label>Font family</label><select value={data.settings.font_family||'Inter'} onChange={e=>setSetting('font_family',e.target.value)}><option>Inter</option><option>Arial</option><option>Georgia</option><option>Verdana</option><option>Trebuchet MS</option></select>
 <div className="space"/><div className="row"><button onClick={saveSettings}>Save & publish website</button><button className="secondary" onClick={()=>load()}>Discard changes</button></div><p className="small">Choose a photo from your device and it is resized automatically. After choosing, click "Save & publish website". Never paste passwords or secret keys here.</p></section>}
 </main>;
}

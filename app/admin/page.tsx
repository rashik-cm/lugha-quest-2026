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

export default function Admin(){const [logged,setLogged]=useState(false),[password,setPassword]=useState(''),[data,setData]=useState<any>(null),[error,setError]=useState(''),[tab,setTab]=useState('Results'),[filter,setFilter]=useState('All');const [q,setQ]=useState<any>({category:'Sub Junior',question:'',options:['','','',''],answer:0});const [editing,setEditing]=useState<number|null>(null);
 const [snapSummary,setSnapSummary]=useState<Record<number,{total:number;flagged:number}>>({});const [viewer,setViewer]=useState<any>(null);const [audioView,setAudioView]=useState<any>(null);
 async function load(){const r=await fetch('/api/admin/data');const d=await r.json();if(r.ok){setData(d);setLogged(true);loadSummary();}else setError(d.error||'Please log in');}
 async function loadSummary(){try{const r=await fetch('/api/admin/snapshots');if(!r.ok)return;const d=await r.json();const m:Record<number,{total:number;flagged:number}>={};(d.rows||[]).forEach((x:any)=>{m[x.participant_id]={total:x.total,flagged:x.flagged};});setSnapSummary(m);}catch{}}
 async function openSnaps(r:any){setViewer({r,rows:null});try{const res=await fetch(`/api/admin/snapshots?participantId=${r.id}`);const d=await res.json();setViewer({r,rows:d.rows||[]});}catch{setViewer({r,rows:[]});}}
 async function openAudio(r:any){setAudioView({r,rows:null});try{const res=await fetch(`/api/audio?participantId=${r.id}`);const d=await res.json();setAudioView({r,rows:Array.isArray(d)?d:[]});}catch{setAudioView({r,rows:[]});}}
 async function deleteSnaps(id?:number){if(!confirm(id?'Delete all camera photos of this participant?':'Delete ALL camera photos of ALL participants?'))return;await fetch('/api/admin/snapshots',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({participantId:id})});if(id)setViewer(null);await loadSummary();}
 useEffect(()=>{load();},[]);
 async function login(){setError('');const r=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});const d=await r.json();if(!r.ok){setError(d.error);return;}setPassword('');await load();}
 async function saveQuestion(){const r=await fetch('/api/admin/questions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...q,id:editing||undefined})});const d=await r.json();if(!r.ok){setError(d.error);return;}setQ({category:'Sub Junior',question:'',options:['','','',''],answer:0});setEditing(null);await load();}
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
 {tab==='Questions'&&<section className="panel"><h2>{editing?'Edit question':'Add question'}</h2><label>Category</label><select value={q.category} onChange={e=>setQ({...q,category:e.target.value})}><option>Sub Junior</option><option>Junior</option><option>Senior</option></select><label>Question</label><textarea value={q.question} onChange={e=>setQ({...q,question:e.target.value})}/>{q.options.map((v:string,i:number)=><div key={i}><label>Option {i+1}</label><input value={v} onChange={e=>setQ({...q,options:q.options.map((x:string,j:number)=>j===i?e.target.value:x)})}/></div>)}<label>Correct answer</label><select value={q.answer} onChange={e=>setQ({...q,answer:Number(e.target.value)})}>{[0,1,2,3].map(i=><option value={i} key={i}>Option {i+1}</option>)}</select><div className="space"/><div className="row"><button onClick={saveQuestion}>Save question</button>{editing&&<button className="secondary" onClick={()=>{setEditing(null);setQ({category:'Sub Junior',question:'',options:['','','',''],answer:0});}}>Cancel</button>}</div><hr style={{borderColor:'var(--line)',margin:'25px 0'}}/><h2>Question bank ({data.questions.length})</h2>{data.questions.map((item:any)=><div className="q" key={item.id}><div className="row"><span className="pill">{item.category}</span><strong>{item.question}</strong><span style={{flex:1}}/><button className="secondary" onClick={()=>{setEditing(item.id);setQ({...item,options:[...item.options]});}}>Edit</button><button className="danger" onClick={()=>removeQuestion(item.id)}>Delete</button></div></div>)}</section>}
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

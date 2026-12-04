'use client';
import {useEffect,useState,useRef} from 'react';

type Q={id:number;question:string;options:string[];map?:number[]};
type Quiz={participantId:number;questions:Q[];duration:number;endsAt:number};

const KEY='lugha_quiz_v1';
const INSTITUTION='Darul Arqam';
const MAX_WARNINGS=1;
const CATEGORIES=[
 {name:'Sub Junior',field:'sub_junior_info',key:'sub_junior',dm:15,dq:20},
 {name:'Junior',field:'junior_info',key:'junior',dm:20,dq:25},
 {name:'Senior',field:'senior_info',key:'senior',dm:25,dq:30}
];

// Arabic detection -> right-to-left + Arabic font
const AR=/[\u0600-\u06FF\u0750-\u077F]/;
const arStyle=(s:string):any=>AR.test(s)
 ?{direction:'rtl',textAlign:'right',fontFamily:"'Noto Naskh Arabic','Amiri',serif",fontSize:'1.2em',lineHeight:1.9}
 :{};

function shuffle<T>(a:T[]):T[]{
 const b=[...a];
 for(let i=b.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [b[i],b[j]]=[b[j],b[i]];
 }
 return b;
}

// Fullscreen API support (not available on iPhone Safari)
const fsOk=()=>typeof document!=='undefined'&&!!document.documentElement.requestFullscreen;
const enterFs=()=>{try{document.documentElement.requestFullscreen?.().catch(()=>{});}catch{}};
const exitFs=()=>{try{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});}catch{}};

export default function Home(){
 const [settings,setSettings]=useState<any>({title:'LUGHA QUEST 2026',subtitle:'Arabic Language Day Competition',status:'Draft',accent_color:'#d7a84b'});
 const [form,setForm]=useState({name:'',institution:INSTITUTION,category:'Sub Junior',competition_code:''});
 const [quiz,setQuiz]=useState<Quiz|null>(null);
 const [answers,setAnswers]=useState<Record<number,number>>({});
 const [left,setLeft]=useState(0);
 const [busy,setBusy]=useState(false);
 const [msg,setMsg]=useState('');
 const [done,setDone]=useState<any>(null);
 const [ready,setReady]=useState(false);
 const [warns,setWarns]=useState(0);
 const [showWarn,setShowWarn]=useState(false);
 const [isFs,setIsFs]=useState(true);
 const lastWarn=useRef(0);

 useEffect(()=>{
  fetch('/api/public/settings',{cache:'no-store'}).then(r=>r.json()).then(setSettings).catch(()=>{});
 },[]);

 // Load Arabic font
 useEffect(()=>{
  if(document.getElementById('ar-font'))return;
  const l=document.createElement('link');
  l.id='ar-font';
  l.rel='stylesheet';
  l.href='https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600&display=swap';
  document.head.appendChild(l);
 },[]);

 // Apply background image / colours / font to the whole page
 useEffect(()=>{
  const b=document.body.style;
  const url=settings.page_background_image||settings.background_image_url;
  if(url){
   const isPattern=/\.svg($|\?)/i.test(url)||url.startsWith('data:image/svg');
   b.backgroundImage=isPattern
    ?`url("${url}")`
    :`linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.55)),url("${url}")`;
   b.backgroundRepeat=isPattern?'repeat':'no-repeat';
   b.backgroundSize=isPattern?'120px 120px':'cover';
   b.backgroundPosition='center';
   b.backgroundAttachment='fixed';
  }else{
   b.backgroundImage='';
   b.backgroundRepeat='';
   b.backgroundSize='';
   b.backgroundPosition='';
   b.backgroundAttachment='';
  }
  if(settings.background_color)b.backgroundColor=settings.background_color;
  if(settings.text_color)b.color=settings.text_color;
  if(settings.font_family)b.fontFamily=`${settings.font_family}, system-ui, sans-serif`;
 },[settings]);

 // Restore an in-progress quiz after refresh
 useEffect(()=>{
  try{
   const raw=sessionStorage.getItem(KEY);
   if(raw){
    const s=JSON.parse(raw);
    if(s.done){setDone({ok:true});setQuiz(s.quiz);setWarns(s.warns||0);}
    else if(s.quiz&&s.quiz.endsAt>Date.now()){
     setQuiz(s.quiz);
     setAnswers(s.answers||{});
     setWarns(s.warns||0);
     setForm({...(s.form||form),institution:INSTITUTION});
     setLeft(Math.max(0,Math.floor((s.quiz.endsAt-Date.now())/1000)));
    }
   }
  }catch{}
  setReady(true);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);

 // Save progress
 useEffect(()=>{
  if(!ready)return;
  try{
   if(quiz)sessionStorage.setItem(KEY,JSON.stringify({quiz,answers,form,warns,done:!!done}));
  }catch{}
 },[quiz,answers,form,warns,done,ready]);

 useEffect(()=>{
  if(!quiz||done)return;
  const t=setInterval(()=>{
   const s=Math.max(0,Math.floor((quiz.endsAt-Date.now())/1000));
   setLeft(s);
   if(s===0)clearInterval(t);
  },1000);
  return()=>clearInterval(t);
 },[quiz,done]);

 useEffect(()=>{
  if(quiz&&left===0&&!done&&ready)submit();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[left,quiz,ready]);

 // Anti-cheat: tab switch, window blur, fullscreen exit, blocked shortcuts
 useEffect(()=>{
  if(!quiz||done||!ready)return;
  const warn=()=>{
   const n=Date.now();
   // visibilitychange + blur both fire on one tab switch: count it once
   if(n-lastWarn.current<1500)return;
   lastWarn.current=n;
   setWarns(w=>w+1);
   setShowWarn(true);
  };
  const onVis=()=>{if(document.hidden)warn();};
  const onBlur=()=>warn();
  const onFs=()=>{
   const fs=!!document.fullscreenElement;
   setIsFs(fs);
   if(!fs&&fsOk())warn();
  };
  const onKey=(e:KeyboardEvent)=>{
   const k=e.key.toLowerCase();
   const ctrl=e.ctrlKey||e.metaKey;
   if(
    e.key==='F12'||
    (ctrl&&e.shiftKey&&['i','j','c'].includes(k))||
    (ctrl&&['c','v','x','u','p','s','a'].includes(k))
   ){e.preventDefault();e.stopPropagation();}
  };
  const onKeyUp=(e:KeyboardEvent)=>{
   if(e.key==='PrintScreen'){
    try{navigator.clipboard.writeText('');}catch{}
   }
  };
  setIsFs(!!document.fullscreenElement||!fsOk());
  document.addEventListener('visibilitychange',onVis);
  window.addEventListener('blur',onBlur);
  document.addEventListener('fullscreenchange',onFs);
  window.addEventListener('keydown',onKey,true);
  window.addEventListener('keyup',onKeyUp);
  return()=>{
   document.removeEventListener('visibilitychange',onVis);
   window.removeEventListener('blur',onBlur);
   document.removeEventListener('fullscreenchange',onFs);
   window.removeEventListener('keydown',onKey,true);
   window.removeEventListener('keyup',onKeyUp);
  };
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[quiz,done,ready]);

 // Auto-submit after too many warnings
 useEffect(()=>{
  if(quiz&&!done&&ready&&warns>=MAX_WARNINGS)submit();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[warns]);

 // Retry submit automatically if time is up / auto-submit triggered but submit failed (no internet)
 useEffect(()=>{
  if(!quiz||done||!ready)return;
  if(left>0&&warns<MAX_WARNINGS)return;
  const t=setInterval(()=>{
   if(navigator.onLine)submit();
  },4000);
  return()=>clearInterval(t);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[quiz,done,ready,left,warns,busy,answers]);

 async function start(){
  enterFs(); // must run directly inside the click for the browser to allow it
  setBusy(true);
  setMsg('');
  try{
   const r=await fetch('/api/participant/start',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...form,institution:INSTITUTION})
   });
   const d=await r.json();
   if(!r.ok)throw new Error(d.error);
   const endsAt=Date.now()+d.duration*60*1000;
   // Shuffle question order and option order (map = displayed -> original index)
   const qs:Q[]=shuffle<Q>(d.questions).map((q:Q)=>{
    const map=shuffle<number>(q.options.map((_:string,i:number)=>i));
    return {...q,options:map.map((i:number)=>q.options[i]),map};
   });
   lastWarn.current=Date.now();
   setQuiz({...d,questions:qs,endsAt});
   setLeft(d.duration*60);
   setAnswers({});
   setWarns(0);
  }catch(e){
   exitFs();
   setMsg(e instanceof Error?e.message:'Unable to start');
  }finally{
   setBusy(false);
  }
 }

 async function submit(){
  if(!quiz||busy||done)return;
  setBusy(true);
  try{
   const r=await fetch('/api/quiz/submit',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
     participantId:quiz.participantId,
     warnings:warns,
     answers:quiz.questions.map(q=>{
      const a=answers[q.id];
      return {
       questionId:q.id,
       answer:a===undefined?-1:(q.map?q.map[a]:a)
      };
     })
    })
   });
   const d=await r.json();
   if(!r.ok)throw new Error(d.error);
   setDone({ok:true});
   setShowWarn(false);
   setMsg('');
   exitFs();
  }catch(e){
   if(typeof navigator!=='undefined'&&!navigator.onLine)
    setMsg('No internet. Your answers are saved and will be submitted when you are back online.');
   else setMsg(e instanceof Error?e.message:'Submit failed');
  }finally{
   setBusy(false);
  }
 }

 const fmt=(n:number)=>
  `${Math.floor(n/60).toString().padStart(2,'0')}:${(n%60).toString().padStart(2,'0')}`;

 const theme:any={
  '--accent':settings.accent_color||'#d7a84b',
  ...(settings.secondary_color&&{'--secondary':settings.secondary_color}),
  ...(settings.background_color&&{'--bg':settings.background_color}),
  ...(settings.panel_color&&{'--panel':settings.panel_color}),
  ...(settings.text_color&&{'--text':settings.text_color}),
  ...(settings.muted_color&&{'--muted':settings.muted_color}),
  ...(settings.button_text_color&&{'--button-text':settings.button_text_color}),
  ...(settings.font_family&&{fontFamily:`${settings.font_family}, system-ui, sans-serif`})
 };

 return <main className="wrap" style={theme}>
  <header className="top">
   <div className="brand">
    {settings.logo_url
     ?<img src={settings.logo_url} alt="logo" style={{height:36}}/>
     :(settings.brand_text||'✦ LUGHA QUEST 2026')}
   </div>
   <div className="row">
    {settings.show_leaderboard&&<a href="/leaderboard" className="small">🏆 Leaderboard</a>}
    <a href="/admin" className="small">{settings.admin_link_text||'Admin Login ↗'}</a>
   </div>
  </header>

  {!quiz?<>
   <section className="hero">
    <div className="pill">{settings.hero_badge||'ARABIC LANGUAGE DAY • 2026'}</div>
    <h1>{settings.title||'LUGHA QUEST 2026'}</h1>
    <p>{settings.subtitle||'Arabic Language Day Competition'}</p>
   </section>

   <section className="panel">
    <h2>{settings.category_heading||'Choose your category'}</h2>
    <p className="muted">{settings.category_description||'Select the category that applies to you, then enter your participant details.'}</p>

    <div className="grid">
     {CATEGORIES.map((c,i)=>
      <button key={c.name} className="category"
       onClick={()=>setForm({...form,category:c.name})}
       style={{outline:form.category===c.name?`2px solid ${settings.accent_color}`:'none'}}>
       <div className="small">CATEGORY 0{i+1}</div>
       <h2>{c.name}</h2>
       <div className="muted">{settings[c.field]||`${settings[c.key+'_minutes']||c.dm} minutes · ${settings[c.key+'_questions']||c.dq} questions`}</div>
      </button>
     )}
    </div>

    <div className="grid" style={{marginTop:22}}>
     <div>
      <label>{settings.participant_name_label||'Participant name'}</label>
      <input value={form.name}
       onChange={e=>setForm({...form,name:e.target.value})}
       placeholder={settings.name_placeholder||'Enter your full name'}/>
     </div>
     <div>
      <label>{settings.institution_label||'College / Institution'}</label>
      <input value={INSTITUTION} readOnly/>
     </div>
     <div>
      <label>{settings.competition_code_label||'Competition code'}</label>
      <input value={form.competition_code}
       onChange={e=>setForm({...form,competition_code:e.target.value})}
       placeholder={settings.code_placeholder||'Ask your coordinator'}/>
     </div>
    </div>

    {msg&&<p className="notice">{msg}</p>}
    <div className="space"/>
    <button onClick={start} disabled={busy}>
     {busy?'Please wait…':(settings.start_button_text||'Start Competition →')}
    </button>
    <p className="small">{settings.instruction_text||'By starting, you agree to complete the quiz independently. Do not close this page or leave fullscreen during the competition.'}</p>
   </section>

  </>:done?
   <section className="panel" style={{textAlign:'center',marginTop:70}}>
    {settings.completion_badge&&<div className="pill">{settings.completion_badge}</div>}
    <h1>{settings.completion_heading||'Well done!'}</h1>
    {settings.completion_message&&<p className="muted">{settings.completion_message}</p>}
    {warns>=MAX_WARNINGS&&<p className="notice">Your quiz was submitted automatically because you left the competition page.</p>}
   </section>

  :<section className="panel" style={{marginTop:30,userSelect:'none',WebkitUserSelect:'none'}}
    onCopy={e=>e.preventDefault()}
    onCut={e=>e.preventDefault()}
    onContextMenu={e=>e.preventDefault()}>
   <div className="top">
    <div>
     <span className="pill">{form.category}</span>
     <h2>{settings.quiz_heading||'Competition in progress'}</h2>
    </div>
    <h2 style={{color:left<60?'#ff7777':'var(--accent)'}}>{fmt(left)}</h2>
   </div>

   <p className="muted">{settings.quiz_instruction||'Answer all questions. Your submission will be recorded when the timer ends.'}</p>

   {fsOk()&&!isFs&&<p className="notice">Fullscreen is required. <button onClick={enterFs}>Enter fullscreen</button></p>}

   {quiz.questions.map((q,i)=>
    <div className="q" key={q.id}>
     <strong style={{display:'block',...arStyle(q.question)}}>{i+1}. {q.question}</strong>
     {q.options.map((o,j)=>
      <label className="option" key={j} style={arStyle(o)}>
       <input type="radio" name={`q${q.id}`}
        checked={answers[q.id]===j}
        onChange={()=>setAnswers({...answers,[q.id]:j})}/>
       {o}
      </label>
     )}
    </div>
   )}

   {msg&&<p className="notice">{msg}</p>}
   <div className="space"/>
   <button onClick={submit} disabled={busy}>
    {busy?'Submitting…':(settings.submit_button_text||'Submit answers')}
   </button>
  </section>}

  {showWarn&&quiz&&!done&&warns<MAX_WARNINGS&&
   <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,.85)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:999,padding:20}}>
    <div className="panel" style={{maxWidth:420,textAlign:'center'}}>
     <h2 style={{color:'#ff7777'}}>Warning {warns} of {MAX_WARNINGS}</h2>
     <p>You left the competition page or exited fullscreen. This is not allowed. After {MAX_WARNINGS} warnings your quiz will be submitted automatically.</p>
     <div className="space"/>
     <button onClick={()=>{setShowWarn(false);enterFs();}}>Return to fullscreen and continue</button>
    </div>
   </div>}

  <footer className="small" style={{textAlign:'center',padding:30}}>
   {settings.footer_text||'LUGHA QUEST 2026 · Organized by the IT Department'}
  </footer>
 </main>;
}

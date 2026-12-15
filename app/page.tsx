'use client';
import {useEffect,useRef,useState} from 'react';
import {upload} from '@vercel/blob/client';

type Q={id:number;question:string;options:string[];map?:number[]};
type Quiz={participantId:number;questions:Q[];duration:number;endsAt:number};

const KEY='lugha_quiz_v1';
const INSTITUTION='Darul Arqam';
const MAX_WARNINGS=1;
const DEDUPE_MS=1500;
const BLUR_WAIT_MS=300;
const CHECK_EVERY_MS=3000;
const SEG_MS=5*60*1000;       // each recording segment = 5 minutes
const VIDEO_BPS=250_000;      // ~20 min ≈ 35 MB
const AUDIO_BPS=16_000;       // low-quality voice ≈ 0.12 MB / minute
const UPLOAD_WAIT_MS=20000;   // max wait for video/audio upload before finishing
const MP='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL='https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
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

const pickMime=()=>{
 if(typeof MediaRecorder==='undefined')return '';
 return ['video/webm;codecs=vp8','video/webm','video/mp4'].find(m=>MediaRecorder.isTypeSupported(m))||'';
};

const pickAudioMime=()=>{
 if(typeof MediaRecorder==='undefined')return '';
 return ['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(m=>MediaRecorder.isTypeSupported(m))||'';
};

async function uploadSeg(blob:Blob,pid:number){
 if(blob.size<1000)return;
 const ext=blob.type==='video/mp4'?'mp4':'webm';
 const path=`videos/${pid}/${Date.now()}.${ext}`;
 for(let t=0;t<3;t++){
  try{
   await upload(path,blob,{access:'private',handleUploadUrl:'/api/quiz/video/upload',clientPayload:String(pid)});
   return;
  }catch{
   await new Promise(r=>setTimeout(r,2000*(t+1)));
  }
 }
}

// Audio goes to /api/audio (stored in the database)
async function uploadAudioSeg(blob:Blob,pid:number,seq:number){
 if(blob.size<500)return;
 for(let t=0;t<3;t++){
  try{
   const fd=new FormData();
   fd.append('audio',blob,blob.type==='audio/mp4'?'a.m4a':'a.webm');
   fd.append('participantId',String(pid));
   fd.append('questionIndex',String(seq));
   const r=await fetch('/api/audio',{method:'POST',body:fd});
   if(r.ok)return;
   throw new Error('upload failed');
  }catch{
   await new Promise(r=>setTimeout(r,2000*(t+1)));
  }
 }
}

function shuffle<T>(a:T[]):T[]{
 const b=[...a];
 for(let i=b.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [b[i],b[j]]=[b[j],b[i]];
 }
 return b;
}

// Fullscreen helpers
const isFs=()=>typeof document!=='undefined'&&!!(document.fullscreenElement||(document as any).webkitFullscreenElement);
const canFs=()=>typeof document!=='undefined'&&!!(document.documentElement.requestFullscreen||(document.documentElement as any).webkitRequestFullscreen);
const enterFs=()=>{
 try{
  const el:any=document.documentElement;
  const fn=el.requestFullscreen||el.webkitRequestFullscreen;
  if(fn){
   const p=fn.call(el);
   if(p&&typeof p.catch==='function')p.catch(()=>{});
  }
 }catch{}
};
const exitFs=()=>{
 try{
  const d:any=document;
  if(isFs()){
   const fn=d.exitFullscreen||d.webkitExitFullscreen;
   if(fn){
    const p=fn.call(d);
    if(p&&typeof p.catch==='function')p.catch(()=>{});
   }
  }
 }catch{}
};

// In-browser face detector (loaded from CDN). If it fails, photos still work.
async function loadDetector():Promise<any>{
 try{
  const url=`${MP}/vision_bundle.mjs`;
  const vision:any=await import(/* webpackIgnore: true */ url);
  const files=await vision.FilesetResolver.forVisionTasks(`${MP}/wasm`);
  return await vision.FaceDetector.createFromOptions(files,{
   baseOptions:{modelAssetPath:MODEL},
   runningMode:'VIDEO',
   minDetectionConfidence:0.5
  });
 }catch{
  return null;
 }
}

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
 const [consent,setConsent]=useState(false);
 const [camOn,setCamOn]=useState(false);
 const [camMsg,setCamMsg]=useState('');
 const [faceNote,setFaceNote]=useState('');
 const [noCam,setNoCam]=useState(false);
 const [noCamAsk,setNoCamAsk]=useState(false);
 const [fsOk,setFsOk]=useState(false);
 const [inFs,setInFs]=useState(false);
 const [ending,setEnding]=useState(false);

 const videoRef=useRef<HTMLVideoElement|null>(null);
 const streamRef=useRef<MediaStream|null>(null);
 const detRef=useRef<any>(null);
 const quizRef=useRef<Quiz|null>(null);
 const doneRef=useRef(false);
 const readyRef=useRef(false);
 const lastViolRef=useRef(0);
 const lastFlagAt=useRef<Record<string,number>>({});
 const hiddenRef=useRef(false);
 const noCamRef=useRef(false);
 const recRef=useRef<MediaRecorder|null>(null);
 const segTimerRef=useRef<any>(null);
 const recOnRef=useRef(false);
 const pendingRef=useRef<Set<Promise<void>>>(new Set());
 const aRecRef=useRef<MediaRecorder|null>(null);
 const aTimerRef=useRef<any>(null);
 const aSeqRef=useRef(0);
 quizRef.current=quiz;
 doneRef.current=!!done;
 readyRef.current=ready;
 const camRequired=!!settings.require_camera;

 // One violation (left the tab OR exited full screen). Returns true if it was counted.
 // Leaving the tab can also exit full screen, so two events close together count once.
 function violate():boolean{
  const now=Date.now();
  if(now-lastViolRef.current<DEDUPE_MS)return false;
  lastViolRef.current=now;
  setWarns(w=>w+1);
  return true;
 }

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

 // Fullscreen support + state tracking (leaving full screen / pressing Esc submits immediately)
 useEffect(()=>{
  setFsOk(canFs());
  setInFs(isFs());
  const onChange=()=>{
   const now=isFs();
   setInFs(now);
   if(!now&&quizRef.current&&!doneRef.current&&readyRef.current){
    lastViolRef.current=Date.now();
    setWarns(MAX_WARNINGS);
   }
  };
  document.addEventListener('fullscreenchange',onChange);
  document.addEventListener('webkitfullscreenchange',onChange);
  return()=>{
   document.removeEventListener('fullscreenchange',onChange);
   document.removeEventListener('webkitfullscreenchange',onChange);
  };
 // eslint-disable-next-line react-hooks/exhaustive-deps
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
    if(s.done){setDone({ok:true});setQuiz(s.quiz);}
    else if(s.quiz&&s.quiz.endsAt>Date.now()){
     setQuiz(s.quiz);
     setAnswers(s.answers||{});
     setWarns(s.warns||0);
     setForm({...(s.form||form),institution:INSTITUTION});
     setLeft(Math.max(0,Math.floor((s.quiz.endsAt-Date.now())/1000)));
     if(canFs())setWarns(MAX_WARNINGS); // page was refreshed/reopened -> auto-submit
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

 // Anti-cheat: Back button -> submit immediately
 useEffect(()=>{
  if(!quiz||done||!ready)return;
  history.pushState(null,'',location.href);
  const onPop=()=>{
   lastViolRef.current=Date.now();
   setWarns(MAX_WARNINGS); // auto-submit effect handles the rest
  };
  window.addEventListener('popstate',onPop);
  return()=>window.removeEventListener('popstate',onPop);
 },[quiz,done,ready]);

 // Anti-cheat: leaving the page/tab -> submit immediately
 useEffect(()=>{
  if(!quiz||done||!ready)return;
  const onVis=()=>{
   if(document.hidden){
    hiddenRef.current=true;
    lastViolRef.current=Date.now();
    setWarns(MAX_WARNINGS);
   }else if(hiddenRef.current){
    hiddenRef.current=false;
    if(camRequired)snap('left_page');
   }
  };
  document.addEventListener('visibilitychange',onVis);
  return()=>document.removeEventListener('visibilitychange',onVis);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[quiz,done,ready,camRequired]);

 // Anti-cheat: desktop switch / Alt+Tab / window change.
 // The window loses focus but the page is NOT hidden -> submit immediately.
 // (A normal tab switch also blurs, but then document.hidden is true and the
 // visibilitychange handler above deals with it.)
 useEffect(()=>{
  if(!quiz||done||!ready)return;
  let timer:any=null;
  const onBlur=()=>{
   if(timer)clearTimeout(timer);
   timer=setTimeout(()=>{
    timer=null;
    if(doneRef.current||document.hidden)return;
    if(document.hasFocus())return;
    hiddenRef.current=true; // so a photo is taken when they come back
    lastViolRef.current=Date.now();
    setWarns(MAX_WARNINGS); // triggers the auto-submit effect below
   },BLUR_WAIT_MS);
  };
  const onFocus=()=>{
   if(timer){clearTimeout(timer);timer=null;}
  };
  window.addEventListener('blur',onBlur);
  window.addEventListener('focus',onFocus);
  return()=>{
   window.removeEventListener('blur',onBlur);
   window.removeEventListener('focus',onFocus);
   if(timer)clearTimeout(timer);
  };
 },[quiz,done,ready]);

 // Anti-cheat: split screen / resized window (mobile or desktop) -> submit immediately.
 // Uses screen AREA so rotating the phone is not counted.
 useEffect(()=>{
  if(!quiz||done||!ready)return;
  let base=window.innerWidth*window.innerHeight;
  const onResize=()=>{
   const area=window.innerWidth*window.innerHeight;
   if(area>base)base=area;
   if(base>0&&area<base*0.7&&!doneRef.current){
    hiddenRef.current=true;
    lastViolRef.current=Date.now();
    setWarns(MAX_WARNINGS);
   }
  };
  window.addEventListener('resize',onResize);
  return()=>window.removeEventListener('resize',onResize);
 },[quiz,done,ready]);

 // Auto-submit after too many violations
 useEffect(()=>{
  if(quiz&&!done&&ready&&warns>=MAX_WARNINGS){setEnding(true);submit();}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[warns]);

 // Attach the camera stream to the preview video
 useEffect(()=>{
  const v=videoRef.current;
  if(v&&streamRef.current&&camOn){
   v.srcObject=streamRef.current;
   v.play().catch(()=>{});
  }
 },[camOn,quiz,done]);

 // Record the quiz (video + voice) in segments while the camera is on
 useEffect(()=>{
  if(!quiz||done||!camRequired||!camOn)return;
  recOnRef.current=true;
  aSeqRef.current=0;
  startSegment(quiz.participantId);
  startAudioSegment(quiz.participantId);
  return()=>{stopRecording();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[quiz?.participantId,done,camRequired,camOn]);

 // Participant continued without a camera: tell the organizers
 useEffect(()=>{
  if(quiz&&!done&&camRequired&&noCam)snap('no_camera');
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[quiz?.participantId,noCam]);

 // Face check (no face / more than one face)
 useEffect(()=>{
  if(!quiz||done||!camRequired||!camOn)return;
  let stop=false;
  let miss=0;
  let multi=0;
  let timer:any=null;
  (async()=>{
   if(!detRef.current)detRef.current=await loadDetector();
   if(stop||!detRef.current)return;
   timer=setInterval(()=>{
    const v=videoRef.current;
    if(!v||v.readyState<2||document.hidden)return;
    try{
     const n=detRef.current.detectForVideo(v,performance.now()).detections.length;
     miss=n===0?miss+1:0;
     multi=n>1?multi+1:0;
     if(miss>=3){setFaceNote('We cannot see your face. Please sit in front of the camera.');snap('no_face');}
     else if(multi>=2){setFaceNote('More than one person is visible.');snap('multiple_faces');}
     else setFaceNote('');
    }catch{}
   },CHECK_EVERY_MS);
  })();
  return()=>{stop=true;if(timer)clearInterval(timer);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[quiz?.participantId,done,camRequired,camOn]);

 async function openCamera():Promise<'ok'|'missing'|'denied'>{
  try{
   if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('no camera');
   // audio:true -> microphone is asked together with the camera
   const st=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:320},height:{ideal:240},frameRate:{ideal:10,max:15},facingMode:'user'},audio:true});
   if(streamRef.current)streamRef.current.getTracks().forEach(t=>t.stop());
   streamRef.current=st;
   st.getVideoTracks()[0].addEventListener('ended',()=>{setCamOn(false);snap('camera_off');});
   setCamOn(true);
   setCamMsg('');
   setNoCamAsk(false);
   return 'ok';
  }catch(e:any){
   setCamOn(false);
   const missing=e?.name==='NotFoundError'||e?.name==='DevicesNotFoundError'||e?.message==='no camera';
   setNoCamAsk(missing);
   setCamMsg(missing?'No camera was found on this device.':'Camera and microphone access is required. Please allow both in your browser and try again.');
   return missing?'missing':'denied';
  }
 }

 function stopCamera(){
  if(streamRef.current)streamRef.current.getTracks().forEach(t=>t.stop());
  streamRef.current=null;
  setCamOn(false);
 }

 function startSegment(pid:number){
  const st=streamRef.current;
  if(!st||!recOnRef.current||typeof MediaRecorder==='undefined')return;
  const mime=pickMime();
  let rec:MediaRecorder;
  try{
   // video only here — voice is recorded separately (small low-quality file)
   const vs=new MediaStream(st.getVideoTracks());
   rec=new MediaRecorder(vs,{...(mime?{mimeType:mime}:{}),videoBitsPerSecond:VIDEO_BPS});
  }catch{return;}
  const chunks:Blob[]=[];
  rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
  rec.onstop=()=>{
   if(segTimerRef.current){clearTimeout(segTimerRef.current);segTimerRef.current=null;}
   const type=(rec.mimeType||mime).includes('mp4')?'video/mp4':'video/webm';
   const p:Promise<void>=uploadSeg(new Blob(chunks,{type}),pid).finally(()=>{pendingRef.current.delete(p);});
   pendingRef.current.add(p);
   if(recRef.current===rec)recRef.current=null;
   if(recOnRef.current&&!doneRef.current&&streamRef.current===st&&st.active)startSegment(pid);
  };
  recRef.current=rec;
  rec.start(10000);
  segTimerRef.current=setTimeout(()=>{if(rec.state!=='inactive')rec.stop();},SEG_MS);
 }

 // Voice recording: low bitrate audio segments, uploaded to /api/audio
 function startAudioSegment(pid:number){
  const st=streamRef.current;
  if(!st||!recOnRef.current||typeof MediaRecorder==='undefined')return;
  const tracks=st.getAudioTracks();
  if(!tracks.length)return;
  const mime=pickAudioMime();
  let rec:MediaRecorder;
  try{
   const as=new MediaStream(tracks);
   rec=new MediaRecorder(as,{...(mime?{mimeType:mime}:{}),audioBitsPerSecond:AUDIO_BPS});
  }catch{return;}
  const chunks:Blob[]=[];
  const seq=aSeqRef.current++;
  rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
  rec.onstop=()=>{
   if(aTimerRef.current){clearTimeout(aTimerRef.current);aTimerRef.current=null;}
   const type=(rec.mimeType||mime).includes('mp4')?'audio/mp4':'audio/webm';
   const p:Promise<void>=uploadAudioSeg(new Blob(chunks,{type}),pid,seq).finally(()=>{pendingRef.current.delete(p);});
   pendingRef.current.add(p);
   if(aRecRef.current===rec)aRecRef.current=null;
   if(recOnRef.current&&!doneRef.current&&streamRef.current===st&&st.active)startAudioSegment(pid);
  };
  aRecRef.current=rec;
  rec.start(10000);
  aTimerRef.current=setTimeout(()=>{if(rec.state!=='inactive')rec.stop();},SEG_MS);
 }

 function stopRecording(){
  recOnRef.current=false;
  const r=recRef.current;
  if(r&&r.state!=='inactive'){try{r.stop();}catch{}}
  const a=aRecRef.current;
  if(a&&a.state!=='inactive'){try{a.stop();}catch{}}
 }

 async function finishRecording(){
  recOnRef.current=false;
  const stopOne=async(r:MediaRecorder|null)=>{
   if(r&&r.state!=='inactive'){
    await new Promise<void>(res=>{
     const old=r.onstop as any;
     r.onstop=(ev:any)=>{if(old)old.call(r,ev);res();};
     try{r.stop();}catch{res();}
    });
   }
  };
  await Promise.all([stopOne(recRef.current),stopOne(aRecRef.current)]);
  await Promise.race([
   Promise.all(Array.from(pendingRef.current)),
   new Promise<void>(res=>setTimeout(res,UPLOAD_WAIT_MS))
  ]);
 }

 async function snap(flag?:string){
  const qz=quizRef.current;
  if(!qz)return;
  try{
   if(flag){
    const now=Date.now();
    if(now-(lastFlagAt.current[flag]||0)<20000)return;
    lastFlagAt.current[flag]=now;
   }
   const v=videoRef.current;
   const c=document.createElement('canvas');
   c.width=240;
   c.height=180;
   const ctx=c.getContext('2d');
   if(!ctx)return;
   if(v&&v.videoWidth)ctx.drawImage(v,0,0,c.width,c.height);
   else{ctx.fillStyle='#000';ctx.fillRect(0,0,c.width,c.height);}
   const image=c.toDataURL('image/jpeg',0.5);
   await fetch('/api/quiz/snapshot',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({participantId:qz.participantId,image,flag:flag||null})
   });
  }catch{}
 }

 async function start(){
  setMsg('');
  if(camRequired&&!consent){
   setMsg('Please tick the camera consent box to continue.');
   return;
  }
  // Must be called right here (inside the click) so the browser allows fullscreen
  if(canFs())enterFs();
  setBusy(true);
  try{
   if(camRequired&&!noCamRef.current){
    const res=await openCamera();
    if(res==='missing'){exitFs();return;}
    if(res==='denied')throw new Error('Camera and microphone access is required to join this competition. Please allow both and try again.');
   }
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
   lastViolRef.current=Date.now();
   setQuiz({...d,questions:qs,endsAt});
   setLeft(d.duration*60);
   setAnswers({});
   setWarns(0);
  }catch(e){
   stopCamera();
   exitFs();
   setMsg(e instanceof Error?e.message:'Unable to start');
  }finally{
   setBusy(false);
  }
 }

 function continueWithoutCamera(){
  noCamRef.current=true;
  setNoCam(true);
  setNoCamAsk(false);
  setCamMsg('');
 }

 async function submit(){
  if(!quiz||busy||done)return;
  setBusy(true);
  setEnding(true);
  try{
   const r=await fetch('/api/quiz/submit',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
     participantId:quiz.participantId,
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
   await finishRecording();
   doneRef.current=true;
   setDone({ok:true});
   setShowWarn(false);
   stopCamera();
   exitFs();
  }catch(e){
   setEnding(false);
   setMsg(e instanceof Error?e.message:'Submit failed');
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

    {camRequired&&<label style={{display:'flex',gap:10,alignItems:'flex-start',marginTop:18}}>
     <input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} style={{width:'auto',marginTop:4}}/>
     <span className="small">I agree to keep my camera and microphone on during the quiz. My camera is recorded as video and my voice is recorded as audio during the quiz, and the recordings are seen only by the organizers to check fairness.</span>
    </label>}

    {camRequired&&noCamAsk&&<div className="notice" style={{marginTop:14}}>
     <p>No camera was found on this device. You can open this website on a phone or another device that has a camera, or continue without a camera. If you continue, the organizers will see that no camera was used.</p>
     <button className="secondary" onClick={()=>{continueWithoutCamera();start();}}>Continue without camera</button>
    </div>}

    {msg&&<p className="notice">{msg}</p>}
    <div className="space"/>
    <button onClick={start} disabled={busy}>
     {busy?'Please wait…':(settings.start_button_text||'Start Competition →')}
    </button>
    <p className="small">{settings.instruction_text||'By starting, you agree to complete the quiz independently. Do not close this page during the competition.'}</p>
   </section>

  </>:done?
   <section className="panel" style={{textAlign:'center',marginTop:70}}>
    {settings.completion_badge&&<div className="pill">{settings.completion_badge}</div>}
    <h1>{settings.completion_heading||'Well done!'}</h1>
    {settings.completion_message&&<p className="muted">{settings.completion_message}</p>}
    {warns>=MAX_WARNINGS&&<p className="notice">Your quiz was submitted automatically because you left the page or the full screen.</p>}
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

  {quiz&&!done&&camRequired&&camOn&&
   <div style={{position:'fixed',right:12,bottom:12,zIndex:50,width:136,background:'rgba(0,0,0,.65)',borderRadius:10,padding:6,textAlign:'center',fontSize:11}}>
    <video ref={videoRef} autoPlay muted playsInline style={{width:'100%',borderRadius:6,transform:'scaleX(-1)'}}/>
    <div>● Camera &amp; mic on</div>
    {faceNote&&<div style={{color:'#ffb74d',marginTop:4}}>{faceNote}</div>}
   </div>}

  {quiz&&!done&&ready&&camRequired&&!camOn&&!noCam&&!ending&&warns<MAX_WARNINGS&&
   <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,.85)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:998,padding:20}}>
    <div className="panel" style={{maxWidth:420,textAlign:'center'}}>
     <h2>Camera required</h2>
     <p>Please turn on your camera and microphone to continue the competition. Your timer is still running.</p>
     {camMsg&&<p className="notice">{camMsg}</p>}
     <div className="space"/>
     <button onClick={()=>openCamera()}>Turn on camera</button>
     {noCamAsk&&<>
      <div className="space"/>
      <button className="secondary" onClick={continueWithoutCamera}>Continue without camera</button>
     </>}
    </div>
   </div>}

  {quiz&&!done&&ending&&
   <div style={{position:'fixed',inset:0,background:'#05070d',display:'flex',alignItems:'center',justifyContent:'center',zIndex:1000,padding:20}}>
    <div className="panel" style={{maxWidth:420,textAlign:'center'}}>
     <h2>Submitting your answers…</h2>
     <p>Please wait. Do not close this page.</p>
    </div>
   </div>}

  <footer className="small" style={{textAlign:'center',padding:30}}>
   {settings.footer_text||'LUGHA QUEST 2026 · Organized by the IT Department'}
  </footer>
 </main>;
}

'use client';
import {useEffect,useState} from 'react';

const CATS=['Senior','Junior','Sub Junior'];
const MEDAL=['🥇','🥈','🥉'];

export default function Leaderboard(){
 const [data,setData]=useState<any>(null);
 const [settings,setSettings]=useState<any>({});

 useEffect(()=>{
  fetch('/api/public/leaderboard',{cache:'no-store'}).then(r=>r.json()).then(setData).catch(()=>setData({published:false,rows:[]}));
  fetch('/api/public/settings',{cache:'no-store'}).then(r=>r.json()).then(setSettings).catch(()=>{});
 },[]);

 useEffect(()=>{
  const b=document.body.style;
  if(settings.background_color)b.backgroundColor=settings.background_color;
  if(settings.text_color)b.color=settings.text_color;
  if(settings.font_family)b.fontFamily=`${settings.font_family}, system-ui, sans-serif`;
 },[settings]);

 const theme:any={
  '--accent':settings.accent_color||'#d7a84b',
  ...(settings.panel_color&&{'--panel':settings.panel_color}),
  ...(settings.text_color&&{'--text':settings.text_color}),
  ...(settings.muted_color&&{'--muted':settings.muted_color})
 };

 return <main className="wrap" style={theme}>
  <header className="top">
   <div className="brand">{settings.brand_text||'✦ LUGHA QUEST 2026'}</div>
   <a href="/" className="small">← Back to website</a>
  </header>

  <section className="hero">
   <h1>Leaderboard</h1>
   <p>{settings.title||'LUGHA QUEST 2026'}</p>
  </section>

  {!data&&<p className="muted" style={{textAlign:'center'}}>Loading…</p>}
  {data&&!data.published&&<section className="panel" style={{textAlign:'center'}}>
   <h2>Results not published yet</h2>
   <p className="muted">Please check again after the organizers announce the results.</p>
  </section>}

  {data?.published&&CATS.map(cat=>{
   const rows=data.rows.filter((r:any)=>r.category===cat).slice(0,10);
   if(!rows.length)return null;
   return <section className="panel" key={cat} style={{marginBottom:20}}>
    <h2>{cat}</h2>
    <div style={{overflowX:'auto'}}>
     <table className="table">
      <thead><tr><th>Rank</th><th>Name</th><th>Institution</th><th>Score</th></tr></thead>
      <tbody>{rows.map((r:any,i:number)=>
       <tr key={i}>
        <td>{MEDAL[i]||i+1}</td>
        <td>{r.name}</td>
        <td>{r.institution}</td>
        <td>{r.score} / {r.total}</td>
       </tr>)}
      </tbody>
     </table>
    </div>
   </section>;
  })}

  <footer className="small" style={{textAlign:'center',padding:30}}>
   {settings.footer_text||'LUGHA QUEST 2026 · Organized by the IT Department'}
  </footer>
 </main>;
}

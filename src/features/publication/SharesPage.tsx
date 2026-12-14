import {PrivateQr} from './PrivateQr';
import {useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {useApp} from '../../app/AppContext';
import {useLoad} from '../../app/useLoad';
import {config} from '../../config';
import {publicationStatus,visitLink} from '../../domain/publicationRecord';
export function SharesPage(){
 const {repo}=useApp();const service=repo.publications;
 const enabled=config.sharingEnabled&&!!service;
 const {data,loading,error,reload}=useLoad(()=>Promise.all([repo.listArchives(),enabled&&service?service.list():Promise.resolve([])]),[repo,enabled,service]);
 const [params]=useSearchParams();
 const [notice,setNotice]=useState('');
 const [id,setId]=useState(params.get('archive')??'');const [days,setDays]=useState('7');const [link,setLink]=useState('');const [busy,setBusy]=useState(false);const [problem,setProblem]=useState('');const [confirm,setConfirm]=useState('');
 const selected=id ? data?.[0].find(a=>a.id===id)?.id??'' : data?.[0][0]?.id??'';
 async function copy(){
   try{await navigator.clipboard.writeText(link);setNotice('Lien copié.');}
   catch{setProblem('Sélectionne le lien pour le copier manuellement.');}
 }
 async function share(){
   try{await navigator.share({title:'Visite privée StudioView',url:link});}
   catch(e){if((e as Error).name!=='AbortError')setProblem('Partage indisponible. Copie le lien pour le transmettre.');}
 }
 async function create(){if(!enabled||!service||!selected)return;setBusy(true);setProblem('');setLink('');setNotice('');try{const result=await service.create(selected,days==='none'?null:new Date(Date.now()+Number(days)*86400000).toISOString());setLink(visitLink(window.location.origin,result.token));reload();}catch(e){setProblem((e as Error).message||'Création impossible.');}finally{setBusy(false);}}
 async function revoke(pid:string){if(!enabled||!service)return;setBusy(true);setProblem('');try{await service.revoke(pid);setConfirm('');setLink('');reload();}catch(e){setProblem((e as Error).message||'Révocation impossible.');}finally{setBusy(false);}}
 return <section className="page"><h1>Partages privés</h1><p>Une publication donne accès à une archive précise, sans accès à ton atelier. Toute personne disposant du lien peut le transmettre et récupérer les fichiers présentés. La révocation bloque les prochains accès, sans effacer les copies déjà téléchargées.</p>
 {!enabled&&<p role="status">Publication externe désactivée dans cet environnement. Les archives restent consultables par toi.</p>}
 <Link to="/archives">Consulter les archives</Link>{loading&&!data&&<p role="status">Chargement…</p>}{error&&<p role="alert">{error}</p>}{problem&&<p role="alert">{problem}</p>}
 {enabled&&data&&<><form className="room-form" onSubmit={e=>{e.preventDefault();void create();}}><label>Archive<select value={selected} disabled={busy} onChange={e=>{setId(e.target.value);setLink('');}}>{!selected&&<option value="">Choisir une archive</option>}{data[0].map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label><label>Durée du lien<select value={days} disabled={busy} onChange={e=>{setDays(e.target.value);setLink('');}}><option value="1">24 heures</option><option value="7">7 jours</option><option value="30">30 jours</option><option value="none">Sans expiration</option></select></label><button className="button button-primary" disabled={busy||!selected}>Créer le lien privé</button></form>
 {enabled && data && !data[0].length && <p>Archive un accrochage pour créer une visite.</p>}
 {link&&<section className="block share-result"><h2>Visite privée · {data?.[0].find(a=>a.id===selected)?.title}</h2>
   <p>Enregistre le lien ou le QR code maintenant. Après avoir quitté cette page, tu pourras révoquer cet accès ou en créer un nouveau.</p>
   <input aria-label="Lien privé" readOnly value={link} onFocus={e=>e.target.select()}/>
   <div className="button-row">
     <button className="button button-primary" onClick={()=>void copy()}>Copier le lien</button>
     {typeof navigator.share==='function'&&<button className="button" onClick={()=>void share()}>Partager…</button>}
     <a className="button" href={'mailto:?subject=Visite%20StudioView&body='+encodeURIComponent(link)}>E-mail</a>
     <a className="button" href={link} target="_blank" rel="noreferrer">Ouvrir la visite</a>
   </div>
   {notice&&<p role="status">{notice}</p>}
   <PrivateQr link={link}/>
 </section>}
 <h2>Autorisations existantes</h2><ul className="resume-list">{data[1].map(p=><li key={p.id}><strong>{data[0].find(a=>a.id===p.archive_id)?.title??'Archive'}</strong> — {publicationStatus(p)} — {p.expires_at?new Date(p.expires_at).toLocaleString('fr-BE'):'Sans expiration'} {publicationStatus(p)==='Actif'&&(confirm===p.id?<><button disabled={busy} className="button" onClick={()=>void revoke(p.id)}>Confirmer la révocation</button><button className="button" onClick={()=>setConfirm('')}>Annuler</button></>:<button className="button" disabled={busy} onClick={()=>setConfirm(p.id)}>Révoquer</button>)}</li>)}</ul></>}
 </section>;
}

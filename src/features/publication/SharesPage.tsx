import {PrivateQr} from './PrivateQr';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useApp} from '../../app/AppContext';
import {useLoad} from '../../app/useLoad';
import {config} from '../../config';
import {publicationStatus,visitLink} from '../../domain/publicationRecord';
export function SharesPage(){
 const {repo}=useApp();const service=repo.publications;
 const enabled=config.sharingEnabled&&!!service;
 const {data,loading,error,reload}=useLoad(()=>Promise.all([repo.listArchives(),enabled&&service?service.list():Promise.resolve([])]),[repo,enabled,service]);
 const [id,setId]=useState('');const [days,setDays]=useState('7');const [link,setLink]=useState('');const [busy,setBusy]=useState(false);const [problem,setProblem]=useState('');const [confirm,setConfirm]=useState('');
 const selected=id||data?.[0][0]?.id||'';
 async function create(){if(!enabled||!service||!selected)return;setBusy(true);setProblem('');setLink('');try{const result=await service.create(selected,days==='none'?null:new Date(Date.now()+Number(days)*86400000).toISOString());setLink(visitLink(window.location.origin,result.token));reload();}catch(e){setProblem((e as Error).message||'Création impossible.');}finally{setBusy(false);}}
 async function revoke(pid:string){if(!enabled||!service)return;setBusy(true);setProblem('');try{await service.revoke(pid);setConfirm('');setLink('');reload();}catch(e){setProblem((e as Error).message||'Révocation impossible.');}finally{setBusy(false);}}
 return <section className="page"><h1>Partages privés</h1><p>Une publication donne accès à une archive précise, sans accès à ton atelier. Toute personne possédant le lien peut le transmettre.</p>
 {!enabled&&<p role="status">Publication externe désactivée dans cet environnement. Les archives restent consultables par toi.</p>}
 <Link to="/archives">Consulter les archives</Link>{loading&&!data&&<p role="status">Chargement…</p>}{error&&<p role="alert">{error}</p>}{problem&&<p role="alert">{problem}</p>}
 {enabled&&data&&<><form className="room-form" onSubmit={e=>{e.preventDefault();void create();}}><label>Archive<select value={selected} onChange={e=>setId(e.target.value)}>{data[0].map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label><label>Durée du lien<select value={days} onChange={e=>setDays(e.target.value)}><option value="1">24 heures</option><option value="7">7 jours</option><option value="30">30 jours</option><option value="none">Sans expiration</option></select></label><button className="button button-primary" disabled={busy||!selected}>Créer le lien privé</button></form>
 {link&&<section className="block"><h2>Lien créé</h2><p>Copie-le maintenant : le jeton n’est pas conservé en clair.</p><input aria-label="Lien privé" readOnly value={link} onFocus={e=>e.target.select()}/><button className="button" onClick={()=>void navigator.clipboard.writeText(link).catch(()=>setProblem('Copie automatique impossible : sélectionne le lien.'))}>Copier le lien</button><a href={link} target="_blank" rel="noreferrer">Ouvrir la visite</a><PrivateQr link={link}/></section>}
 <h2>Autorisations existantes</h2><ul className="resume-list">{data[1].map(p=><li key={p.id}><strong>{data[0].find(a=>a.id===p.archive_id)?.title??'Archive'}</strong> — {publicationStatus(p)} — {p.expires_at?new Date(p.expires_at).toLocaleString('fr-BE'):'Sans expiration'} {publicationStatus(p)==='Actif'&&(confirm===p.id?<><button disabled={busy} className="button" onClick={()=>void revoke(p.id)}>Confirmer la révocation</button><button className="button" onClick={()=>setConfirm('')}>Annuler</button></>:<button className="button" disabled={busy} onClick={()=>setConfirm(p.id)}>Révoquer</button>)}</li>)}</ul></>}
 </section>;
}

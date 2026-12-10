import { useState } from 'react';
import { Link,useNavigate } from 'react-router-dom';
import {useApp} from '../../app/AppContext';
import {useLoad} from '../../app/useLoad';
import {useToast} from '../../components/Toast';
export function PresentationsPage(){
 const {repo}=useApp();const navigate=useNavigate();const toast=useToast();
 const {data,loading,error}=useLoad(()=>Promise.all([repo.listPresentations(),repo.listVariants(),repo.listRooms(),repo.listArtworks()]),[repo]);
 const [title,setTitle]=useState('');const [roomId,setRoomId]=useState('');const [busy,setBusy]=useState(false);
 const chosen=roomId||data?.[2][0]?.id||'';
 async function create(){if(!chosen||!title.trim()||busy)return;setBusy(true);try{const p=await repo.createHanging(chosen,title);const v=await repo.createVariant({presentationId:p.id,name:'A',backgroundAssetId:null,items:[],placements:[]});navigate('/accrochages/'+p.id+'?variant='+v.id);}catch(e){toast('error',(e as Error).message);}finally{setBusy(false);}}
 return <section className="page"><h1>Présentations</h1><p className="muted">Une proposition peut commencer par une intention, sans sélectionner d’œuvre.</p>
 {loading&&!data&&<p role="status">Chargement…</p>}{error&&<p role="alert">{error}</p>}
 {data&&<><section className="block"><h2>Nouvelle présentation spatiale</h2><form className="room-form" onSubmit={e=>{e.preventDefault();void create();}}><label>Intention ou titre<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={200}/></label><label>Espace<select aria-label="Espace" value={chosen} onChange={e=>setRoomId(e.target.value)}>{data[2].map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label><button className="button button-primary" disabled={busy||!chosen||!title.trim()}>Créer la présentation</button></form>{!data[2].length&&<p>Crée d’abord un espace paramétrable.</p>}<Link to="/accrochages">Gérer les espaces</Link></section>
 <div className="button-row"><Link className="button" to="/comparaison">Comparer</Link><Link className="button" to="/variantes">Toutes les variantes</Link><Link className="button" to="/atelier">Créer une présentation photographique</Link></div>
 <ul className="resume-list">{data[0].map(p=><li key={p.id}><Link to={'/'+(p.mode==='room'?'accrochages':'studio')+'/'+p.id}>{p.title}</Link><span className="muted"> — {p.mode==='room'?'Spatiale':'Photographique'} · {data[1].filter(v=>v.presentationId===p.id).length} variante(s)</span></li>)}</ul></>}
 </section>;
}

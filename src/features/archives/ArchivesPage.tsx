import { Link } from 'react-router-dom';
import { config } from '../../config';
import { useRef, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { useLoad } from '../../app/useLoad';
import { useToast } from '../../components/Toast';
import type { SpatialArchive } from '../../domain/archive';
import { RoomView } from '../hanging/RoomView';
import { DEFAULT_ORBIT, type SpatialCameraMode } from '../hanging/cameras';
import { entrancePose, formatCm } from '../hanging/geometry';
import { lightingFromPreset } from '../../domain/spatialV3';

export function ArchivesPage(){
 const {repo}=useApp();
 const toast=useToast();
 const {data,loading,error,reload}=useLoad(()=>repo.listArchives(),[repo]);
 const [selected,setSelected]=useState<string|null>(null);
 const [confirm,setConfirm]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const archive=data?.find(a=>a.id===selected) ?? data?.[0];
 async function remove(id:string){
   setBusy(true);
   try{await repo.deleteArchive(id);setConfirm(null);setSelected(null);reload();}
   catch(e){toast('error',(e as Error).message);}
   finally{setBusy(false);}
 }
 return <section className="page page-wide"><h1>Archives</h1>
   <p className="muted">Propositions conservées en lecture seule. Les médias originaux ne sont pas dupliqués.</p>
   {loading && !data && <p role="status">Chargement…</p>}
   {error && <p role="alert">{error}</p>}
   {data?.length===0 && <p className="empty">Aucune proposition archivée.</p>}
   {archive && <><label>Proposition archivée<select aria-label="Proposition archivée" value={archive.id} onChange={e=>{setSelected(e.target.value);setConfirm(null);}}>{data?.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label>
   {config.sharingEnabled && repo.publications && <Link className="button button-primary" to={"/partages?archive="+archive.id}>Partager cette archive</Link>}
   <ArchiveViewer key={archive.id} archive={archive}/>
   {confirm===archive.id?<div className="button-row"><p>Supprimer définitivement cette archive ?</p><button className="button" disabled={busy} onClick={()=>void remove(archive.id)}>Confirmer la suppression</button><button className="button" onClick={()=>setConfirm(null)}>Annuler</button></div>:<button className="button danger-text" onClick={()=>setConfirm(archive.id)}>Supprimer cette archive</button>}</>}
 </section>;
}
function ArchiveViewer({archive:a}:{archive:SpatialArchive}){
 const [mode,setMode]=useState<SpatialCameraMode>('orbit');
 const pose=useRef(entrancePose(a.room));
 const orbit=useRef({...DEFAULT_ORBIT});
 const [stamp,setStamp]=useState(0);
 return <article>
 <h2>{a.title}</h2><p>{new Date(a.createdAt).toLocaleString('fr-BE')} — {a.room.title} — {a.variant.placements.length} œuvre(s)</p>
 <p>{[a.room.lengthCm,a.room.widthCm,a.room.heightCm].map(formatCm).join(' × ')}</p>
 <div className="tabs" role="tablist" aria-label="Vue de l’archive">{([['room','Salle'],['orbit','Orbitale'],['elevation','Élévation']] as const).map(([m,label])=><button key={m} role="tab" aria-selected={mode===m} className="tab" onClick={()=>setMode(m)}>{label}</button>)}</div>
 <div className="button-row">{a.variant.viewpoints?.filter(v=>v.mode!=='plan').map(v=><button className="button button-small" key={v.id} onClick={()=>{pose.current={...v.pose};orbit.current={...v.orbit};setMode(v.mode==='plan'?'orbit':v.mode);setStamp(s=>s+1);}}>{v.name}</button>)}</div>
 <div className="archive-stage"><RoomView room={a.room} mode={mode} onView={setMode} lighting={a.variant.lighting??lightingFromPreset(a.room.light)} orbitRef={orbit} poseRef={pose} poseStamp={stamp} placements={a.variant.placements} artworks={a.artworks} assets={a.assets} selectedId={null} onSelect={()=>{}} silhouette={null}/></div>
 <ul>{a.artworks.map(w=><li key={w.id}>{w.title} — {w.heightCm===null?'Hauteur inconnue':formatCm(w.heightCm)}</li>)}</ul>
 </article>;
}

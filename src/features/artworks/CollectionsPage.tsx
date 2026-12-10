import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { useLoad } from '../../app/useLoad';
import { useToast } from '../../components/Toast';
import { AssetThumb } from '../../components/AssetThumb';
import { coverFor } from './AtelierPage';
import type { ArtworkCollection } from '../../domain/collections';
export function CollectionsPage(){
 const {repo}=useApp();const toast=useToast();
 const {data,loading,error,reload}=useLoad(()=>Promise.all([repo.listCollections(),repo.listArtworks(),repo.listAssets()]),[repo]);
 const [name,setName]=useState('');const [draft,setDraft]=useState<ArtworkCollection|null>(null);const [busy,setBusy]=useState(false);const [confirm,setConfirm]=useState(false);
 async function perform(action:()=>Promise<void>){setBusy(true);try{await action();reload();}catch(e){toast('error',(e as Error).message);}finally{setBusy(false);}}
 return <section className="page"><h1>Collections</h1><p className="muted">Regroupe tes œuvres par série, recherche ou intention. Une œuvre peut appartenir à plusieurs collections.</p>
 <Link to="/atelier">Retour aux œuvres</Link>
 <form className="inline-form" onSubmit={e=>{e.preventDefault();void perform(async()=>{setDraft(await repo.createCollection(name));setName('');setConfirm(false);});}}><label>Nom de la collection<input value={name} onChange={e=>setName(e.target.value)} maxLength={200}/></label><button className="button button-primary" disabled={busy||!!draft||!name.trim()}>Créer la collection</button></form>
 {loading&&!data&&<p role="status">Chargement…</p>}{error&&<p role="alert">{error}</p>}
 {data&&<><ul>{data[0].map(c=><li key={c.id}><button className="button" disabled={busy||!!draft} onClick={()=>{setDraft({...c,artworkIds:[...c.artworkIds]});setConfirm(false);}}>{c.title}</button> <span className="muted">{c.artworkIds.length} œuvre(s)</span></li>)}</ul>
 {draft&&<section><h2>Modifier la collection</h2><label>Titre<input value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label><ul className="artwork-grid">{data[1].map(a=><li key={a.id}><AssetThumb asset={coverFor(a,data[2])} className="artwork-cover"/><label><input type="checkbox" checked={draft.artworkIds.includes(a.id)} onChange={e=>setDraft({...draft,artworkIds:e.target.checked?[...draft.artworkIds,a.id]:draft.artworkIds.filter(id=>id!==a.id)})}/>{a.title}</label><Link to={'/oeuvres/'+a.id}>Voir l’œuvre</Link></li>)}</ul>
 <div className="button-row"><button className="button button-primary" disabled={busy||!draft.title.trim()} onClick={()=>void perform(async()=>{await repo.updateCollection(draft.id,draft.title,draft.artworkIds);setDraft(null);toast('success','Collection enregistrée.');})}>Enregistrer la collection</button><button className="button" disabled={busy} onClick={()=>{setDraft(null);setConfirm(false);}}>Fermer sans enregistrer</button>{confirm?<button className="button" disabled={busy} onClick={()=>void perform(async()=>{await repo.deleteCollection(draft.id);setDraft(null);setConfirm(false);})}>Confirmer la suppression de la collection</button>:<button className="button" disabled={busy} onClick={()=>setConfirm(true)}>Supprimer la collection</button>}</div><p className="muted small">Supprimer une collection ne supprime aucune œuvre.</p></section>}</>}
 </section>;
}

import { Link } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { useLoad } from '../../app/useLoad';
export function HomePage(){
 const {repo}=useApp();
 const {data,loading,error}=useLoad(()=>Promise.all([repo.listPresentations(),repo.listVariants()]),[repo]);
 const recent=data?[...data[1]].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,5).flatMap(v=>{const p=data[0].find(x=>x.id===v.presentationId);return p?[{v,p}]:[];}):[];
 return <section className="page"><h1>Laboratoire spatial</h1><p className="muted">Documenter les œuvres, éprouver leurs relations dans l’espace et conserver les propositions qui comptent.</p>
 <div className="intent-grid">
 {[
 ['Documenter','Créer une fiche, ajouter une photographie ou un modèle 3D.','/atelier','Mes œuvres'],
 ['Expérimenter','Partir d’une intention de présentation, puis choisir un espace.','/presentations','Mes présentations'],
 ['Observer et comparer','Examiner deux compositions enregistrées.','/comparaison','Comparer'],
 ['Conserver','Retrouver les propositions figées.','/archives','Mes archives']
 ].map(([title,desc,url,label])=><article key={title} className="intent-card"><h2>{title}</h2><p>{desc}</p><Link className="button" to={url}>{label}</Link></article>)}
 </div>
 <section className="resume"><h2>Reprendre une expérimentation</h2>{loading&&!data&&<p role="status">Chargement…</p>}{error&&<p role="alert">{error}</p>}{data&&!recent.length&&<p className="muted">Aucune proposition enregistrée.</p>}<ul className="resume-list">{recent.map(({v,p})=><li key={v.id}><Link to={'/'+(p.mode==='room'?'accrochages':'studio')+'/'+p.id+'?variant='+v.id}>{p.title} — {v.name}</Link></li>)}</ul></section>
 <div className="button-row"><Link to="/collections">Collections</Link><Link to="/ressources">Ressources</Link><Link to="/accrochages">Espaces</Link></div>
 </section>;
}

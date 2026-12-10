import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Artwork, Asset, Presentation, Room, Variant } from '../../domain/types';
import { lightingFromPreset } from '../../domain/spatialV3';
import { RoomView } from '../hanging/RoomView';
import { DEFAULT_ORBIT, type OrbitState } from '../hanging/cameras';
import { entrancePose, formatCm } from '../hanging/geometry';

interface Props { variants: Variant[]; presentations: Presentation[]; rooms: Room[]; artworks: Artwork[]; assets: Asset[] }
export function SpatialCompare({variants,presentations,rooms,artworks,assets}:Props) {
  const [leftId,setLeftId] = useState(variants[0]?.id ?? '');
  const [rightId,setRightId] = useState(variants[1]?.id ?? '');
  const [sync,setSync] = useState(true);
  const [mode,setMode] = useState<'orbit'|'elevation'>('orbit');
  const [shared,setShared] = useState<OrbitState>({...DEFAULT_ORBIT});
  const left=variants.find(v=>v.id===leftId) ?? variants[0];
  const right=variants.find(v=>v.id===rightId) ?? variants.find(v=>v.id!==left?.id);
  if(!left || !right) return <p className="empty">Il faut au moins deux variantes enregistrées d’accrochage.</p>;
  return <>
    <div className="button-row">
      <label className="check"><input type="checkbox" checked={sync} onChange={e=>setSync(e.target.checked)}/>Synchroniser les points de vue</label>
      <label>Mode <select aria-label="Mode" value={mode} onChange={e=>setMode(e.target.value as 'orbit'|'elevation')}><option value="orbit">Orbitale</option><option value="elevation">Élévation</option></select></label>
    </div>
    <div className="compare spatial-compare">
      {([['left',left,setLeftId],['right',right,setRightId]] as const).map(([side,v,setId])=>{
        const p=presentations.find(p=>p.id===v.presentationId);
        const room=rooms.find(r=>r.id===(v.roomId ?? p?.roomId));
        return <article className="compare-side" key={side} aria-label={side==='left'?'Variante spatiale gauche':'Variante spatiale droite'}>
          <label className="compare-select">{side==='left'?'Gauche':'Droite'}<select aria-label={side==='left'?'Gauche':'Droite'} value={v.id} onChange={e=>setId(e.target.value)}>
            {variants.map(x=><option key={x.id} value={x.id}>{presentations.find(p=>p.id===x.presentationId)?.title} — {x.name}</option>)}
          </select></label>
          {room ? <SpatialSide key={v.id+':'+room.id} variant={v} room={room} artworks={artworks} assets={assets} mode={mode} shared={shared} sync={sync} onChange={setShared}/> : <p role="alert">Salle introuvable.</p>}
          <dl className="facts"><div><dt>Salle</dt><dd>{room?.title ?? '—'}</dd></div><div><dt>Dimensions</dt><dd>{room ? [room.lengthCm,room.widthCm,room.heightCm].map(formatCm).join(' × ') : '—'}</dd></div><div><dt>Œuvres placées</dt><dd>{v.placements.length}</dd></div></dl>
          <Link className="button" to={'/accrochages/'+v.presentationId+'?variant='+v.id}>Ouvrir l’accrochage</Link>
        </article>;
      })}
    </div>
    <p className="muted small">Comparaison en lecture seule des états enregistrés. La synchronisation transmet l’angle et le zoom relatif au cadrage de chaque salle, pas une échelle absolue commune.</p>
  </>;
}
function SpatialSide({variant,room,artworks,assets,mode,shared,sync,onChange}:{variant:Variant;room:Room;artworks:Artwork[];assets:Asset[];mode:'orbit'|'elevation';shared:OrbitState;sync:boolean;onChange:(o:OrbitState)=>void}) {
  const orbit=useRef({...DEFAULT_ORBIT});
  const pose=useRef(entrancePose(room));
  if(sync) orbit.current={...shared};
  return <div className="spatial-compare-stage"><RoomView room={room} mode={mode} lighting={variant.lighting ?? lightingFromPreset(room.light)} orbitRef={orbit} poseRef={pose} poseStamp={sync?shared:mode} onOrbitChange={sync?onChange:undefined} placements={variant.placements} artworks={artworks} assets={assets} selectedId={null} onSelect={()=>{}} silhouette={null}/></div>;
}

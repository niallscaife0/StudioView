import { useRef,useState } from 'react';
import type { VisitorScene } from '../../domain/publication';
import type { MediaReader } from '../../data/mediaReader';
import { SpatialRenderer } from '../hanging/RoomView';
import { entrancePose } from '../hanging/geometry';
import { DEFAULT_ORBIT } from '../hanging/cameras';
import { lightingFromPreset } from '../../domain/spatialV3';
/** Composant de consultation ; aucun bouton de mutation. Pas encore de route publique. */
export function VisitorViewer({scene,mediaReader}:{scene:VisitorScene;mediaReader:MediaReader}){
 const [mode,setMode]=useState<'room'|'orbit'>('room');
 const pose=useRef(entrancePose(scene.room));const orbit=useRef({...DEFAULT_ORBIT});const [stamp,setStamp]=useState(0);
 return <section className="page page-wide"><h1>{scene.title}</h1>
 <div role="tablist" aria-label="Mode de visite" className="tabs"><button className="tab" role="tab" aria-selected={mode==='room'} onClick={()=>setMode('room')}>Immersive</button><button className="tab" role="tab" aria-selected={mode==='orbit'} onClick={()=>setMode('orbit')}>Orbitale</button></div>
 <div className="button-row">{scene.viewpoints.map(v=><button key={v.id} className="button" onClick={()=>{pose.current={...v.pose};orbit.current={...v.orbit};setMode(v.mode==='room'?'room':'orbit');setStamp(s=>s+1);}}>{v.name}</button>)}</div>
 <div className="archive-stage"><SpatialRenderer mediaReader={mediaReader} room={scene.room} mode={mode} lighting={scene.lighting??lightingFromPreset(scene.room.light)} orbitRef={orbit} poseRef={pose} poseStamp={stamp} placements={scene.placements} artworks={scene.artworks} assets={scene.assets} selectedId={null} onSelect={()=>{}} silhouette={null}/></div>
 </section>;
}

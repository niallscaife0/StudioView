import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useBlocker, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../../app/AppContext';
import { useLoad } from '../../app/useLoad';
import { AssetThumb } from '../../components/AssetThumb';
import { InlineRename } from '../../components/InlineRename';
import { Modal } from '../../components/Modal';
import { SaveIndicator, type SaveState } from '../../components/SaveIndicator';
import { useToast } from '../../components/Toast';
import type { Artwork, Asset, Placement, Room, Variant } from '../../domain/types';
import { safeFilename } from '../exports/ExportDialog';
import { nextVariantName } from '../studio2d/StudioPage';
import {
  EYE_HEIGHT_DEFAULT, MAX_PLACEMENTS, SILHOUETTE_HEIGHT_DEFAULT, assetForPlacement, clampPlacement, distanceCm, entrancePose,
  formatCm, newPlacement, parseHeightCm, samePlacements, type CameraPose,
} from './geometry';
import { DEFAULT_ORBIT, type SpatialCameraMode } from './cameras';
import { MAX_VIEWPOINTS, parseViewpoints } from '../../domain/viewpoints';
import type { NamedViewpoint } from '../../domain/types';
import { lightingFromPreset, normalizeLighting, sameLighting } from '../../domain/spatialV3';
import type { SceneLighting } from '../../domain/types';
import { PlanView } from './PlanView';
import { RoomView, type RoomViewHandle } from './RoomView';

export function HangingPage() {
  const { presentationId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const { repo } = useApp();
  const toast = useToast();
  const { data, loading, error, reload } = useLoad(async () => {
    const presentation = await repo.getPresentation(presentationId);
    if (!presentation) return null;
    const [rooms, artworks, assets, variants] = await Promise.all([
      repo.listRooms(),
      repo.listArtworks(),
      repo.listAssets(),
      repo.listVariants(),
    ]);
    return { presentation, rooms, artworks, assets, variants: variants.filter((v) => v.presentationId === presentationId) };
  }, [repo, presentationId]);

  if (loading && !data) return <p className="page-state" role="status">Ouverture de l’accrochage…</p>;
  if (error)
    return (
      <section className="page">
        <p className="error-box" role="alert">L’accrochage n’a pas pu s’ouvrir : {error}</p>
        <button type="button" className="button" onClick={reload}>Réessayer</button>
      </section>
    );
  if (!data)
    return (
      <section className="page">
        <h1>Accrochage introuvable</h1>
        <p><Link to="/accrochages">Retour aux accrochages</Link></p>
      </section>
    );
  if (data.presentation.mode !== 'room') return <Navigate to={`/studio/${presentationId}`} replace />;
  if (!data.rooms.some((r) => r.id === data.presentation.roomId))
    return (
      <section className="page">
        <h1>Salle introuvable</h1>
        <p><Link to="/accrochages">Retour aux accrochages</Link></p>
      </section>
    );

  const requested = params.get('variant');
  if (requested && loading && !data.variants.some((v) => v.id === requested)) {
    return <p className="page-state" role="status">Ouverture de la variante…</p>;
  }
  const active = data.variants.find((v) => v.id === requested) ?? data.variants[0] ?? null;
  if (!active)
    return (
      <section className="page">
        <p className="empty">Cet accrochage n’a plus de variante.</p>
        <button
          type="button"
          className="button button-primary"
          onClick={async () => {
            try {
              const v = await repo.createVariant({ presentationId, name: 'A', backgroundAssetId: null, items: [], placements: [] });
              setParams({ variant: v.id });
              reload();
            } catch (e) {
              toast('error', (e as Error).message);
            }
          }}
        >
          Créer la variante A
        </button>
      </section>
    );

  const initialRoom = data.rooms.find((r) => r.id === (active.roomId ?? data.presentation.roomId));
  if (!initialRoom) return <p role="alert">Salle de variante introuvable.</p>;
  return (
    <HangingEditor
      key={active.id}
      variant={active}
      variants={data.variants}
      initialRoom={initialRoom}
      rooms={data.rooms}
      artworks={data.artworks}
      assets={data.assets}
      title={data.presentation.title}
      presentationId={presentationId}
      reload={reload}
    />
  );
}

interface EditorProps {
  variant: Variant;
  variants: Variant[];
  initialRoom: Room;
  rooms: Room[];
  artworks: Artwork[];
  assets: Asset[];
  title: string;
  presentationId: string;
  reload: () => void;
}

function HangingEditor({ variant, variants, initialRoom, rooms, artworks, assets, title, presentationId, reload }: EditorProps) {
  const [mobilePanel, setMobilePanel] = useState<'all' | 'observe' | 'place' | 'adjust'>('all');
  const { repo } = useApp();
  const toast = useToast();
  const [, setParams] = useSearchParams();
  const [roomId, setRoomId] = useState(initialRoom.id);
  const [savedRoomId, setSavedRoomId] = useState(initialRoom.id);
  const room = rooms.find((r) => r.id === roomId) ?? initialRoom;
  const [lighting, setLighting] = useState<SceneLighting | null>(normalizeLighting(variant.lighting));
  const [savedLighting, setSavedLighting] = useState<SceneLighting | null>(normalizeLighting(variant.lighting));
  const effectiveLighting = lighting ?? lightingFromPreset(room.light);
  const [viewpoints, setViewpoints] = useState(()=>parseViewpoints(variant.viewpoints));
  const [savedViewpoints, setSavedViewpoints] = useState(()=>parseViewpoints(variant.viewpoints));
  const [viewName,setViewName] = useState('');
  const [placements, setPlacements] = useState<Placement[]>(variant.placements);
  const [saved, setSaved] = useState<Placement[]>(variant.placements);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<'plan' | SpatialCameraMode>('plan');
  const [showFigure, setShowFigure] = useState(false);
  const [figure, setFigure] = useState({ xCm: Math.round(room.lengthCm / 2 - 150), zCm: Math.round(room.widthCm / 2), heightCm: SILHOUETTE_HEIGHT_DEFAULT });
  const orbitRef = useRef({ ...DEFAULT_ORBIT });
  const poseRef = useRef<CameraPose>(entrancePose(room));
  const [pose, setPose] = useState<CameraPose>(poseRef.current);
  const [pendingLeave, setPendingLeave] = useState<{ kind: 'variant'; id: string } | { kind: 'route' } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [archiveTitle,setArchiveTitle]=useState('');
  const [archiving,setArchiving]=useState(false);
  const [exporting, setExporting] = useState(false);
  const roomView = useRef<RoomViewHandle>(null);

  const dirty = JSON.stringify(parseViewpoints(viewpoints)) !== JSON.stringify(parseViewpoints(savedViewpoints)) || !sameLighting(lighting, savedLighting) || roomId !== savedRoomId || !samePlacements(placements, saved);
  const effective: SaveState = saveState === 'saving' || saveState === 'error' ? saveState : dirty ? 'dirty' : 'saved';
  const selected = placements.find((p) => p.id === selectedId) ?? null;
  const selectedArtwork = selected ? artworks.find((a) => a.id === selected.artworkId) ?? null : null;

  const save = useCallback(async (): Promise<boolean> => {
    setSaveState('saving');
    try {
      const v = await repo.updateVariant(variant.id, { placements, roomId, lighting, viewpoints });
      const persistedViewpoints = parseViewpoints(v.viewpoints);
      setSavedViewpoints(persistedViewpoints);
      setViewpoints(persistedViewpoints);
      setSavedLighting(normalizeLighting(v.lighting));
      setSavedRoomId(roomId);
      setSaved(v.placements);
      setPlacements(v.placements);
      setSaveState('saved');
      return true;
    } catch (e) {
      setSaveState('error');
      toast('error', `Non enregistré : ${(e as Error).message}`);
      return false;
    }
  }, [repo, variant.id, placements, roomId, lighting, viewpoints, toast]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  const blockerState = blocker.state;
  useEffect(() => {
    if (blockerState === 'blocked') setPendingLeave({ kind: 'route' });
  }, [blockerState]);

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); void saveRef.current(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const patch = (id: string, p: Partial<Placement>) =>
    setPlacements((list) => list.map((x) => (x.id === id ? clampPlacement({ ...x, ...p }, room) : x)));
  const remove = (id: string) => {
    setPlacements((list) => list.filter((x) => x.id !== id));
    if (selectedId === id) setSelectedId(null);
  };
  function place(a: Artwork) {
    if (placements.length >= MAX_PLACEMENTS) {
      toast('error', `Un accrochage contient au maximum ${MAX_PLACEMENTS} œuvres.`);
      return;
    }
    const p = newPlacement(a.id, room, placements.length);
    setPlacements((list) => [...list, p]);
    setSelectedId(p.id);
  }

  function switchView(next: 'plan' | SpatialCameraMode) {
    setPose({ ...poseRef.current }); // la position atteinte en marchant est reportée sur le plan
    setView(next);
  }

  async function resolveLeave(action: 'save' | 'discard' | 'cancel') {
    const p = pendingLeave;
    setPendingLeave(null);
    if (!p) return;
    const resetBlock = () => { if (p.kind === 'route' && blocker.state === 'blocked') blocker.reset(); };
    if (action === 'cancel') return resetBlock();
    if (action === 'save' && !(await save())) return resetBlock();
    if (p.kind === 'route') {
      if (blocker.state === 'blocked') blocker.proceed();
    } else {
      setParams({ variant: p.id });
      reload();
    }
  }

  async function duplicate() {
    try {
      const v = await repo.createVariant({
        presentationId,
        roomId,
        lighting,
        viewpoints: viewpoints.map(v=>({...v,id:crypto.randomUUID()})),
        name: nextVariantName(variants.map((x) => x.name)),
        backgroundAssetId: null,
        items: [],
        placements: placements.map((p) => ({ ...p, id: crypto.randomUUID() })),
      });
      toast('success', dirty ? `Variante « ${v.name} » créée à partir de l’état affiché. « ${variant.name} » garde sa dernière version enregistrée.` : `Variante « ${v.name} » créée.`);
      setSavedViewpoints(viewpoints);
      setSavedLighting(lighting);
      setSavedRoomId(roomId);
      setSaved(placements);
      setParams({ variant: v.id });
      reload();
    } catch (e) {
      toast('error', `Variante non créée : ${(e as Error).message}`);
    }
  }

  async function deleteVariant() {
    setConfirmDelete(false);
    try {
      await repo.deleteVariant(variant.id);
      setSaved(placements);
      const other = variants.find((v) => v.id !== variant.id);
      setParams(other ? { variant: other.id } : {});
      reload();
    } catch (e) {
      toast('error', `Suppression impossible : ${(e as Error).message}`);
    }
  }

  async function archiveSaved() {
    if(dirty || archiving) return;
    setArchiving(true);
    try { await repo.createArchive(variant.id,archiveTitle.trim() || `${title} — ${variant.name}`); setArchiveTitle(''); toast('success','Proposition archivée.'); }
    catch(e){toast('error',`Archivage impossible : ${(e as Error).message}`);}
    finally{setArchiving(false);}
  }
  async function exportView() {
    if (!roomView.current) return;
    setExporting(true);
    try {
      const blob = await roomView.current.capture(1920);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeFilename(`${title}-${variant.name}`)}-vue.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast('success', 'Vue exportée en PNG.');
    } catch (e) {
      toast('error', `Export impossible : ${(e as Error).message}`);
    } finally {
      setExporting(false);
    }
  }

  const silhouette = showFigure ? figure : null;
  const photosOf = (artworkId: string) => assets.filter((a) => a.artworkId === artworkId && (a.kind === 'cutout' || a.kind === 'photo' || a.kind === 'model3d'));

  return (
    <div className="studio hanging-editor" data-mobile-panel={mobilePanel}>
      <div className="studio-bar">
        <p className="breadcrumb">
          <Link to="/accrochages">Accrochages</Link> / {room.title} /{' '}
          <InlineRename value={title} label="Renommer l’accrochage" onSave={async (t) => { await repo.renamePresentation(presentationId, t); reload(); }} />
        </p>
        <div className="view-switch" role="tablist" aria-label="Type de vue">
          <button type="button" role="tab" aria-selected={view === 'plan'} className={`tab${view === 'plan' ? ' is-active' : ''}`} onClick={() => switchView('plan')}>Plan</button>
          <button type="button" role="tab" aria-selected={view === 'room'} className={`tab${view === 'room' ? ' is-active' : ''}`} onClick={() => switchView('room')}>Salle</button>
          <button type="button" role="tab" aria-selected={view === 'orbit'} className={`tab${view === 'orbit' ? ' is-active' : ''}`} onClick={() => switchView('orbit')}>Orbitale</button>
          <button type="button" role="tab" aria-selected={view === 'elevation'} className={`tab${view === 'elevation' ? ' is-active' : ''}`} onClick={() => switchView('elevation')}>Élévation</button>
        </div>
        <div className="studio-actions">
          <SaveIndicator state={effective} onRetry={() => void save()} />
          <button type="button" className="button button-primary" onClick={() => void save()} disabled={!dirty || saveState === 'saving'}>Enregistrer</button>
          <button type="button" className="button" onClick={duplicate}>Dupliquer comme variante</button>
        </div>
      </div>

      <nav className="mobile-workspace-switch" aria-label="Espace de travail mobile">
        {([{id:"all",label:"Tout"},{id:"observe",label:"Observer"},{id:"place",label:"Placer"},{id:"adjust",label:"Régler"}] as const).map(item=><button type="button" className="button" key={item.id} aria-pressed={mobilePanel===item.id} onClick={()=>setMobilePanel(item.id)}>{item.label}</button>)}
      </nav>
      <div className="studio-body">
        <aside className="studio-panel studio-left" aria-label="Œuvres à placer">
          <h2>Œuvres</h2>
          {artworks.length === 0 && <p className="muted small">Aucune œuvre. Crée-en une depuis l’atelier.</p>}
          <ul className="place-list">
            {artworks.map((a) => (
              <ArtworkRow key={a.id} artwork={a} cover={assetForPlacement({ artworkId: a.id, assetId: null }, assets)} onPlace={() => place(a)} onHeightSaved={reload} />
            ))}
          </ul>

          <h2>Espace de la variante</h2>
          <label className="small-field">Salle de la variante
            <select value={roomId} onChange={(e) => {
              const next = rooms.find((r) => r.id === e.target.value);
              if (!next) return;
              setRoomId(next.id);
              setPlacements((list) => list.map((p) => clampPlacement(p, next)));
              orbitRef.current = { ...DEFAULT_ORBIT };
              poseRef.current = entrancePose(next, pose.eyeCm);
              setPose({ ...poseRef.current });
              setFigure((f) => ({ ...f, xCm: next.lengthCm / 2, zCm: next.widthCm / 2 }));
            }}>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </label>
          <p className="muted small">Les positions hors limites sont ramenées dans la nouvelle salle. Enregistre pour conserver ce changement.</p>
          <h2>Éclairage de la variante</h2>
          {([{key:'ambientIntensity', label:'Ambiance',min:0,max:3,step:0.1},{key:'directionalIntensity',label:'Lumière directionnelle',min:0,max:5,step:0.1},{key:'azimuthDeg',label:'Azimut (°)',min:-180,max:180,step:5},{key:'elevationDeg',label:'Inclinaison (°)',min:0,max:90,step:5}] as const).map((field) => <label key={field.key} className="small-number">{field.label}<input type="range" min={field.min} max={field.max} step={field.step} value={effectiveLighting[field.key]} onChange={(e) => setLighting({...effectiveLighting,[field.key]:Number(e.target.value)})} /><output>{effectiveLighting[field.key]}</output></label>)}
          <button type="button" className="button button-small" onClick={() => setLighting(null)}>Éclairage de la salle</button>
          <h2>Points de vue</h2>
          <label>Nom du point de vue<input value={viewName} maxLength={100} onChange={e=>setViewName(e.target.value)}/></label>
          <button type="button" className="button button-small" disabled={!viewName.trim() || viewpoints.length>=MAX_VIEWPOINTS} onClick={()=>{
            const v: NamedViewpoint = {id:crypto.randomUUID(),name:viewName.trim(),roomId,mode:view,pose:{...poseRef.current},orbit:{...orbitRef.current}};
            setViewpoints(list=>[...list,v]);setViewName('');
          }}>Conserver ce point de vue</button>
          <ul className="item-list">{viewpoints.map(v=><li key={v.id}>
            <button type="button" className="button button-small" disabled={v.roomId!==roomId} onClick={()=>{
              poseRef.current={...v.pose,xCm:Math.min(room.lengthCm-25,Math.max(25,v.pose.xCm)),zCm:Math.min(room.widthCm-25,Math.max(25,v.pose.zCm))};
              orbitRef.current={...v.orbit};setPose({...poseRef.current});setView(v.mode);
            }}>{v.name}</button>
            {v.roomId!==roomId && <span className="muted small">Autre salle</span>}
            <button type="button" className="link-button" aria-label={'Supprimer le point de vue '+v.name} onClick={()=>setViewpoints(list=>list.filter(x=>x.id!==v.id))}>Supprimer</button>
          </li>)}</ul>
          <p className="muted small">Enregistre la variante pour conserver tes points de vue.</p>
          <h2>Repères</h2>
          <label className="check"><input type="checkbox" checked={showFigure} onChange={(e) => setShowFigure(e.target.checked)} /> Silhouette humaine</label>
          {showFigure && (
            <label className="small-number">Taille (cm)
              <input type="number" min={100} max={220} value={figure.heightCm} onChange={(e) => setFigure({ ...figure, heightCm: Math.min(220, Math.max(100, Number(e.target.value) || SILHOUETTE_HEIGHT_DEFAULT)) })} />
            </label>
          )}
          <label className="small-number">Hauteur des yeux (cm)
            <input
              type="number" min={80} max={220} value={pose.eyeCm}
              onChange={(e) => {
                const eyeCm = Math.min(220, Math.max(80, Number(e.target.value) || EYE_HEIGHT_DEFAULT));
                poseRef.current = { ...poseRef.current, eyeCm };
                setPose({ ...poseRef.current });
              }}
            />
          </label>
          <button type="button" className="button button-small" onClick={() => { poseRef.current = entrancePose(room, pose.eyeCm); setPose({ ...poseRef.current }); }}>
            Revenir à l’entrée
          </button>
        </aside>

        <section className="studio-center" aria-label={view === 'plan' ? 'Vue en plan' : 'Vue de la salle'}>
          {view === 'plan' ? (
            <PlanView
              room={room} placements={placements} artworks={artworks} assets={assets}
              selectedId={selectedId} onSelect={setSelectedId} onChange={patch} onRemove={remove}
              silhouette={silhouette} onMoveSilhouette={(xCm, zCm) => setFigure((f) => ({ ...f, xCm, zCm }))}
              pose={pose} onMoveCamera={(xCm, zCm) => { poseRef.current = { ...poseRef.current, xCm, zCm }; setPose({ ...poseRef.current }); }}
            />
          ) : (
            <RoomView
              ref={roomView} onView={switchView} lighting={effectiveLighting} mode={view} orbitRef={orbitRef} poseStamp={pose} room={room} placements={placements} artworks={artworks} assets={assets}
              selectedId={selectedId} onSelect={setSelectedId} silhouette={silhouette} poseRef={poseRef}
            />
          )}
        </section>

        <aside className="studio-panel studio-right" aria-label="Œuvres placées et réglages">
          <h2>Placées ({placements.length})</h2>
          {placements.length === 0 && <p className="muted small">Clique « Placer » à côté d’une œuvre. Elle arrive au centre de la salle.</p>}
          <ul className="item-list">
            {placements.map((p) => {
              const a = artworks.find((x) => x.id === p.artworkId);
              return (
                <li key={p.id} className={`item-row${p.id === selectedId ? ' is-selected' : ''}`}>
                  <button type="button" className="item-name" aria-pressed={p.id === selectedId} onClick={() => setSelectedId(p.id)}>
                    <AssetThumb asset={assetForPlacement(p, assets)} className="item-thumb" />
                    <span>{a?.title ?? 'Œuvre supprimée'}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {selected && selectedArtwork && (
            <>
              <h2>{selectedArtwork.title}</h2>
              <p className="muted small">Hauteur déclarée : {selectedArtwork.heightCm ? formatCm(selectedArtwork.heightCm) : 'non renseignée'}</p>
              {photosOf(selected.artworkId).length > 1 && (
                <label className="small-field">Représentation
                  <select value={assetForPlacement(selected, assets)?.id ?? ''} onChange={(e) => patch(selected.id, { assetId: e.target.value })}>
                    {photosOf(selected.artworkId).map((ph) => <option key={ph.id} value={ph.id}>{ph.title}</option>)}
                  </select>
                </label>
              )}
              {assetForPlacement(selected, assets)?.transparency === false && (
                <p className="warn-text" role="note">Photo non détourée : elle apparaît comme un panneau rectangulaire dans la salle.</p>
              )}
              <div className="num-grid">
                <label>Depuis le mur gauche (cm)<input type="number" step={5} value={selected.xCm} onChange={(e) => patch(selected.id, { xCm: Number(e.target.value) })} /></label>
                <label>Depuis le mur d’entrée (cm)<input type="number" step={5} value={selected.zCm} onChange={(e) => patch(selected.id, { zCm: Number(e.target.value) })} /></label>
                <label>Base au-dessus du sol (cm)<input type="number" step={5} min={0} value={selected.elevationCm} onChange={(e) => patch(selected.id, { elevationCm: Number(e.target.value) })} /></label>
              </div>
              <div className="slider">
                <label htmlFor="rot">Orientation <output htmlFor="rot">{selected.rotationDeg}°</output></label>
                <input id="rot" type="range" min={-180} max={180} step={5} value={selected.rotationDeg} onChange={(e) => patch(selected.id, { rotationDeg: Number(e.target.value) })} />
              </div>
              {assetForPlacement(selected, assets)?.kind === 'model3d' && <>
                <label className="small-number">Rotation X (°)<input type="number" min={-180} max={180} step={5} value={selected.rotationXDeg ?? 0} onChange={(e) => patch(selected.id, { rotationXDeg: e.target.valueAsNumber })} /></label>
                <label className="small-number">Rotation Z (°)<input type="number" min={-180} max={180} step={5} value={selected.rotationZDeg ?? 0} onChange={(e) => patch(selected.id, { rotationZDeg: e.target.valueAsNumber })} /></label>
                <button type="button" className="button button-small" onClick={() => patch(selected.id, { rotationDeg: 0, rotationXDeg: 0, rotationZDeg: 0 })}>Réinitialiser les rotations</button>
              </>}
              <div className="slider">
                <label htmlFor="placement-scale">Échelle du placement <output>{(selected.scale ?? 1).toFixed(2)}×</output></label>
                <input id="placement-scale" type="number" min={0.1} max={10} step={0.05} value={selected.scale ?? 1} onChange={(e) => { if (e.target.valueAsNumber > 0) patch(selected.id, { scale: e.target.valueAsNumber }); }} />
                <button type="button" className="button button-small" onClick={() => patch(selected.id, { scale: 1 })}>Échelle réelle</button>
                {selectedArtwork.heightCm && <p className="muted small">Hauteur représentée : {formatCm(selectedArtwork.heightCm * (selected.scale ?? 1))}</p>}
              </div>
              {placements.length > 1 && (
                <ul className="distances" aria-label="Distances aux autres œuvres">
                  {placements.filter((p) => p.id !== selected.id).map((p) => (
                    <li key={p.id}>{formatCm(distanceCm(selected, p))} de {artworks.find((a) => a.id === p.artworkId)?.title ?? 'une œuvre'}</li>
                  ))}
                </ul>
              )}
              <button type="button" className="button button-small danger-text" onClick={() => remove(selected.id)}>Retirer de la salle</button>
            </>
          )}
          <p className="muted small">Dimensions déclarées par toi. Les photos restent des panneaux ; les GLB sont des volumes.</p>
        </aside>
      </div>

      <div className="variant-bar">
        <div className="variant-tabs" role="tablist" aria-label="Variantes de l’accrochage">
          {variants.map((v) => (
            <button
              key={v.id} type="button" role="tab" aria-selected={v.id === variant.id}
              className={`variant-tab${v.id === variant.id ? ' is-active' : ''}`}
              onClick={() => { if (v.id === variant.id) return; if (dirty) setPendingLeave({ kind: 'variant', id: v.id }); else setParams({ variant: v.id }); }}
            >
              {v.name}
            </button>
          ))}
        </div>
        <div className="variant-current">
          <span className="variant-current-label">Nom de la variante :</span>
          <InlineRename value={variant.name} label="Renommer la variante" onSave={async (t) => { await repo.updateVariant(variant.id, { name: t }); reload(); }} />
          <button type="button" className="link-button danger-text" onClick={() => setConfirmDelete(true)}>Supprimer</button>
        </div>
        <div className="variant-actions">
          <Link className="button" to="/comparaison?mode=spatial">Comparer les variantes</Link>
          <label>Nom de l’archive<input value={archiveTitle} maxLength={100} onChange={e=>setArchiveTitle(e.target.value)} placeholder={`${title} — ${variant.name}`}/></label>
          <button type="button" className="button" disabled={dirty || archiving || saveState==='saving'} onClick={()=>void archiveSaved()}>{archiving?'Archivage…':'Archiver la variante enregistrée'}</button>
          <Link className="button" to="/archives">Consulter les archives</Link>
          {view !== 'plan' ? (
            <button type="button" className="button" onClick={exportView} disabled={exporting}>{exporting ? 'Rendu…' : 'Exporter la vue (PNG)'}</button>
          ) : (
            <span className="muted small">Passe en vue « Salle » pour exporter une image.</span>
          )}
        </div>
      </div>

      {pendingLeave && (
        <Modal
          title="Modifications non enregistrées"
          onClose={() => void resolveLeave('cancel')}
          actions={
            <>
              <button type="button" className="button" onClick={() => void resolveLeave('cancel')}>Rester ici</button>
              <button type="button" className="button button-danger" onClick={() => void resolveLeave('discard')}>Abandonner les modifications</button>
              <button type="button" className="button button-primary" onClick={() => void resolveLeave('save')}>Enregistrer puis continuer</button>
            </>
          }
        >
          <p>L’accrochage « {variant.name} » a été modifié depuis le dernier enregistrement.</p>
        </Modal>
      )}
      {confirmDelete && (
        <Modal
          title={`Supprimer la variante « ${variant.name} » ?`}
          onClose={() => setConfirmDelete(false)}
          actions={
            <>
              <button type="button" className="button" onClick={() => setConfirmDelete(false)}>Annuler</button>
              <button type="button" className="button button-danger" onClick={deleteVariant}>Supprimer la variante</button>
            </>
          }
        >
          <p>Les autres variantes de l’accrochage ne sont pas touchées.</p>
        </Modal>
      )}
    </div>
  );
}

function ArtworkRow({ artwork, cover, onPlace, onHeightSaved }: { artwork: Artwork; cover: Asset | null; onPlace: () => void; onHeightSaved: () => void }) {
  const { repo } = useApp();
  const toast = useToast();
  const [height, setHeight] = useState('');
  const canPlace = !!artwork.heightCm && !!cover;
  return (
    <li className="place-row">
      <AssetThumb asset={cover} className="item-thumb" />
      <div className="place-info">
        <span className="place-title">{artwork.title}</span>
        {artwork.heightCm ? (
          <span className="muted small">{formatCm(artwork.heightCm)}</span>
        ) : (
          <form
            className="height-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const h = parseHeightCm(height);
              if (!h) { toast('error', 'Indique une hauteur entre 1 et 2000 cm.'); return; }
              try { await repo.setArtworkHeight(artwork.id, h); onHeightSaved(); } catch (err) { toast('error', (err as Error).message); }
            }}
          >
            <label className="sr-only" htmlFor={`h-${artwork.id}`}>Hauteur réelle de {artwork.title} en centimètres</label>
            <input id={`h-${artwork.id}`} inputMode="decimal" placeholder="Hauteur (cm)" value={height} onChange={(e) => setHeight(e.target.value)} />
            <button type="submit" className="button button-small">OK</button>
          </form>
        )}
        {!cover && <span className="warn-text">Aucune représentation importée.</span>}
      </div>
      <button type="button" className="button button-small" onClick={onPlace} disabled={!canPlace} aria-label={`Placer ${artwork.title} dans la salle`}>Placer</button>
    </li>
  );
}

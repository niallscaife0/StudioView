import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { useApp } from '../../app/AppContext';
import type { MediaReader } from '../../data/mediaReader';
import type { Artwork, Asset, Placement, Room, SceneLighting } from '../../domain/types';
import { displayModel, addLevels } from '../assets/displayModel';
import { fitModelToHeight, disposeModel } from '../assets/glbLoader';
import { configureRenderer, createStudioEnvironment, fitRoomShadow, prepareModelShadows, improveTextureSampling, updateBounceLighting } from './renderQuality';
import { renderExportFrame } from './progressiveRenderer';
import { createAmbientOcclusion } from './ambientOcclusion';
import { pinchZoom, stickVector } from './touch';
import { DEFAULT_ORBIT, orbitFrame, type OrbitState, type SpatialCameraMode } from './cameras';
import { useBitmaps } from '../assets/imageCache';
import { assetForPlacement, look, panelSizeCm, walk, type CameraPose } from './geometry';

export interface RoomViewHandle {
  /** Rendu PNG de la vue courante, à la largeur demandée, avec la mention « Simulation 2,5D ». */
  capture(width: number): Promise<Blob>;
}

interface Props {
  mediaReader: MediaReader;
  room: Room;
  mode: SpatialCameraMode;
  onView?: (mode:'room'|'orbit')=>void;
  lighting: SceneLighting;
  orbitRef: MutableRefObject<OrbitState>;
  onOrbitChange?: (orbit: OrbitState) => void;
  placements: Placement[];
  artworks: Artwork[];
  assets: Asset[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  silhouette: { xCm: number; zCm: number; heightCm: number } | null;
  /** Pose de la caméra, conservée par le parent pour survivre à la bascule plan / salle. */
  poseRef: MutableRefObject<CameraPose>;
  /** Change quand le parent modifie la pose (hauteur des yeux, retour à l'entrée) : déclenche un nouveau rendu. */
  poseStamp: unknown;
}

const M = 0.01; // centimètres → mètres
const LIGHT = {
  bright: { room: 1, panel: 1, tint: 0xffffff },
  day: { room: 0.97, panel: 1, tint: 0xfff4e6 },
  dark: { room: 0.3, panel: 0.82, tint: 0xfff0dc },
} as const;

function shade(hex: string, factor: number, tint = 0xffffff): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(factor).multiply(new THREE.Color(tint));
}

function bitmapTexture(bitmap: ImageBitmap, max = 4096): THREE.Texture {
  const s = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bitmap.width * s));
  c.height = Math.max(1, Math.round(bitmap.height * s));
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function shadowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.42)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** Silhouette humaine schématique (repère d'échelle), dessinée par programme. */
function silhouetteTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 480;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(70,74,78,0.78)';
  ctx.beginPath(); ctx.arc(80, 34, 26, 0, Math.PI * 2); ctx.fill(); // tête
  ctx.beginPath(); ctx.roundRect(38, 68, 84, 190, 30); ctx.fill(); // torse
  ctx.beginPath(); ctx.roundRect(14, 76, 24, 170, 12); ctx.fill(); // bras
  ctx.beginPath(); ctx.roundRect(122, 76, 24, 170, 12); ctx.fill();
  ctx.beginPath(); ctx.roundRect(44, 240, 32, 240, 14); ctx.fill(); // jambes
  ctx.beginPath(); ctx.roundRect(84, 240, 32, 240, 14); ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function disposeObject(o: THREE.Object3D) {
  o.traverse((n) => {
    const m = n as THREE.Mesh;
    m.geometry?.dispose?.();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) mat.dispose();
  });
}

/** Vue immersive à la première personne (Simulation 2,5D) : les photographies sont des panneaux à l'échelle déclarée. */
export const SpatialRenderer = forwardRef<RoomViewHandle, Props>(function SpatialRenderer(
  { mediaReader, room, mode, onView, lighting, orbitRef, onOrbitChange, placements, artworks, assets, selectedId, onSelect, silhouette, poseRef, poseStamp },
  ref,
) {
  const repo = mediaReader;
  const host = useRef<HTMLDivElement>(null);
  const [expanded,setExpanded]=useState(false);
  useEffect(()=>{
    if(!expanded || !host.current) return;
    const element=host.current;
    element.focus({preventScroll:true});
    const restore:HTMLElement[]=[];
    for(let n:HTMLElement|null=element;n?.parentElement && n!==document.body;n=n.parentElement){
      for(const child of Array.from(n.parentElement.children)){
        if(child!==n && child instanceof HTMLElement && !child.inert){
          child.inert=true;
          restore.push(child);
        }
      }
    }
    function sync(){if(document.fullscreenElement!==element)setExpanded(false);}
    function escape(e:KeyboardEvent){
      if(e.key==='Escape'){
        e.stopPropagation();
        if(document.fullscreenElement===element) void document.exitFullscreen().catch(sync);
        else setExpanded(false);
      }
    }
    document.addEventListener('fullscreenchange',sync);
    document.addEventListener('keydown',escape,true);
    return ()=>{
      document.removeEventListener('fullscreenchange',sync);
      document.removeEventListener('keydown',escape,true);
      restore.forEach(child=>{child.inert=false;});
      element.focus({preventScroll:true});
    };
  },[expanded]);

  function toggleScreen(){
    const el=host.current;
    if(!el)return;
    if(expanded){
      if(document.fullscreenElement===el) void document.exitFullscreen().catch(()=>setExpanded(false));
      else setExpanded(false);
    }else{
      setExpanded(true);
      // Fixed viewport fallback for browsers without element fullscreen.
      if(document.fullscreenEnabled) void el.requestFullscreen?.().catch(()=>{});
    }
  }
  const three = useRef<{
    renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
    ambient: THREE.HemisphereLight; light: THREE.DirectionalLight; bounce: THREE.HemisphereLight;
    shell: THREE.Group; overview: THREE.Group; panels: THREE.Group; models: THREE.Group; figure: THREE.Mesh | null; dirty: boolean;
    textures: Map<string, THREE.Texture>; shadow: THREE.Texture; figureTex: THREE.Texture;
    renderFrame: () => void;
  } | null>(null);
  const aoEnabledRef = useRef(!window.matchMedia('(pointer: coarse)').matches);
  const [error, setError] = useState<string | null>(null);
  const [modelErrors, setModelErrors] = useState<string[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [active, setActive] = useState(false);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const keys = useRef(new Set<string>());
  const stick = useRef({ f: 0, s: 0 });
  const stickId=useRef<number|null>(null);
  const pointers=useRef(new Map<number,{x:number;y:number}>());
  const [stickVisual,setStickVisual]=useState({f:0,s:0});
  const [controlsHidden,setControlsHidden]=useState(false);

  const used = useMemo(
    () => placements.map((p) => assetForPlacement(p, assets)).filter((a): a is Asset => !!a && a.kind !== 'model3d'),
    [placements, assets],
  );
  const bitmaps = useBitmaps(repo, used);

  // ---- Initialisation du rendu (une fois) ----
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      setError('L’affichage 3D (WebGL) n’est pas disponible dans ce navigateur. La vue en plan reste utilisable.');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.matchMedia('(pointer: coarse)').matches ? 1.25 : 1.5));
    configureRenderer(renderer);
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    el.appendChild(renderer.domElement);
    renderer.domElement.className = 'room-canvas';
    const scene = new THREE.Scene();
    let environment: THREE.WebGLRenderTarget | null = null;
    try { environment = createStudioEnvironment(renderer); scene.environment = environment.texture; scene.environmentIntensity = 0.65; } catch { /* Direct lights remain available on limited GPUs. */ }
    const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
    const ortho = new THREE.OrthographicCamera(-1,1,1,-1,0.01,400);
    let aspect = 1;
    // Visible depuis l'extérieur : sol et arêtes, sans plafond ni murs occultants.
    const overview = new THREE.Group();
    scene.add(overview);
    const shell = new THREE.Group();
    const panels = new THREE.Group();
    const models = new THREE.Group();
    const ambient = new THREE.HemisphereLight(0xffffff, 0x777777, 1.5);
    const light = new THREE.DirectionalLight(0xffffff, 2);
    const bounce = new THREE.HemisphereLight(0xffffff, 0xffffff, 0);
    light.castShadow = true;
    const shadowSize = Math.min(renderer.capabilities.maxTextureSize, window.matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
    light.shadow.mapSize.set(shadowSize, shadowSize);
    scene.add(shell, panels, models, ambient, bounce, light, light.target);
    let ao: ReturnType<typeof createAmbientOcclusion> | null = null;
    let aoFailed = false;
    let width = 1, height = 1;
    let interactiveMotion = false;
    let lastShadowMode: string | null = null;
    const renderFrame = () => {
      if (lastShadowMode !== modeRef.current) { renderer.shadowMap.needsUpdate = true; lastShadowMode = modeRef.current; }
      // Photo panels use transparency: avoid false solid-plane occlusion.
      if (!interactiveMotion && aoEnabledRef.current && modeRef.current !== 'elevation' && models.children.length > 0 && panels.children.length === 0 && !aoFailed) {
        try {
          if (!ao) { ao = createAmbientOcclusion(renderer, scene, state.camera); ao.resize(width,height); }
          ao.render(state.camera); return;
        } catch { ao?.dispose(); ao = null; aoFailed = true; renderer.setRenderTarget(null); }
      }
      renderer.render(scene, state.camera);
    };
    let dirty = true;
    const state = { renderFrame, renderer, scene, camera: camera as THREE.PerspectiveCamera | THREE.OrthographicCamera, shell, overview, panels, models, ambient, bounce, light, figure: null as THREE.Mesh | null, get dirty() { return dirty; }, set dirty(value: boolean) { dirty = value; if (value) wake(); }, textures: new Map<string, THREE.Texture>(), shadow: shadowTexture(), figureTex: silhouetteTexture() };
    three.current = state;

    const ro = new ResizeObserver(([entry]) => {
      const { width: nextWidth, height: nextHeight } = entry.contentRect;
      width = nextWidth; height = nextHeight;
      if (width < 2 || height < 2) return;
      renderer.setSize(width, height, false);
      ao?.resize(width,height);
      aspect = width / height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      state.dirty = true;
    });
    ro.observe(el);

    let contextLost = false;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      keys.current.clear();
      stick.current = { f: 0, s: 0 };
      setError('Contexte graphique interrompu. La vue en plan reste utilisable.');
    };
    const onContextRestored = () => {
      contextLost = false;
      renderer.shadowMap.needsUpdate = true;
      ao?.dispose(); ao = null; aoFailed = false;
      state.dirty = true;
      setError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);
    let raf = 0;
    let disposed = false;
    let inFrame = false;
    let last = performance.now();
    let lastMotion = -Infinity;
    let renderedFrames = 0;
    let totalRenderMs = 0;
    const fullRatio = renderer.getPixelRatio();
    const motionRatio = Math.min(fullRatio, 1);
    let currentRatio = fullRatio;
    function wake() {
      if (disposed || inFrame || raf || contextLost || document.visibilityState === 'hidden') return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    const onVisibility = () => { if (document.visibilityState === 'visible') { state.dirty = true; wake(); } };
    document.addEventListener('visibilitychange', onVisibility);
    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (disposed || contextLost || document.visibilityState === 'hidden') return;
      inFrame = true;
      const k = keys.current;
      const f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + stick.current.f;
      const s = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + stick.current.s;
      const turn = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0);
      if (modeRef.current === 'room' && (f !== 0 || s !== 0 || turn !== 0)) {
        let pose = poseRef.current;
        if (turn !== 0) pose = look(pose, turn * 1.6 * dt, 0);
        pose = walk(pose, f, s, dt, roomRef.current, k.has('ShiftLeft') || k.has('ShiftRight'));
        poseRef.current = pose;
        state.dirty = true;
      }
      if (state.dirty) lastMotion = now;
      const moving = now - lastMotion < 180;
      if (interactiveMotion !== moving) { interactiveMotion = moving; state.dirty = true; }
      const desiredRatio = moving ? motionRatio : fullRatio;
      if (desiredRatio !== currentRatio && width >= 2 && height >= 2) {
        currentRatio = desiredRatio;
        renderer.setPixelRatio(currentRatio);
        renderer.setSize(width, height, false);
        ao?.resize(width, height);
        state.dirty = true;
      }
      if (state.dirty) {
        const p = poseRef.current;
        camera.position.set(p.xCm * M, p.eyeCm * M, p.zCm * M);
        camera.lookAt(
          p.xCm * M + Math.sin(p.yaw) * Math.cos(p.pitch),
          p.eyeCm * M + Math.sin(p.pitch),
          p.zCm * M + Math.cos(p.yaw) * Math.cos(p.pitch),
        );
        const currentMode = modeRef.current;
        shell.visible = currentMode === 'room';
        overview.visible = currentMode !== 'room';
        if (currentMode === 'room') state.camera = camera;
        else {
          const frame = orbitFrame(roomRef.current, aspect, orbitRef.current, currentMode);
          Object.assign(ortho, { left: frame.left, right: frame.right, top: frame.top, bottom: frame.bottom, far: frame.far });
          ortho.position.set(...frame.position); ortho.lookAt(...frame.target); ortho.updateProjectionMatrix();
          state.camera = ortho;
        }
        if (state.figure) state.figure.rotation.y = Math.atan2(state.camera.position.x - state.figure.position.x, state.camera.position.z - state.figure.position.z);
        try {
          const started = performance.now();
          state.renderFrame();
          totalRenderMs += performance.now() - started;
          renderedFrames++;
          if (import.meta.env.DEV || new URLSearchParams(window.location.search).has('renderDiagnostics')) {
            renderer.domElement.dataset.renderFrames = String(renderedFrames);
            renderer.domElement.dataset.meanSubmitMs = (totalRenderMs / renderedFrames).toFixed(2);
            renderer.domElement.dataset.triangles = String(renderer.info.render.triangles);
            renderer.domElement.dataset.geometries = String(renderer.info.memory.geometries);
            renderer.domElement.dataset.textures = String(renderer.info.memory.textures);
          }
          setError(null);
        } catch {
          setError('Le rendu 3D a échoué. Utilise la vue en plan ou rouvre la scène.');
        }
        state.dirty = false;
      }
      inFrame = false;
      if (state.dirty || interactiveMotion || (modeRef.current === 'room' && (f !== 0 || s !== 0 || turn !== 0))) raf = requestAnimationFrame(frame);
    };
    wake();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      ro.disconnect();
      disposeModel(models);
      models.clear();
      disposeObject(scene);
      for (const t of state.textures.values()) t.dispose();
      state.shadow.dispose();
      state.figureTex.dispose();
      ao?.dispose();
      environment?.dispose();
      light.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      three.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const roomRef = useRef(room);
  roomRef.current = room;

  useEffect(() => {
    if (three.current) three.current.dirty = true;
    keys.current.clear(); stick.current = { f: 0, s: 0 };
  }, [poseStamp, mode]);
  useEffect(()=>{
    const reset=()=>{keys.current.clear();stick.current={f:0,s:0};stickId.current=null;pointers.current.clear();drag.current=null;setStickVisual({f:0,s:0});};
    window.addEventListener('blur',reset);document.addEventListener('visibilitychange',reset);
    return ()=>{window.removeEventListener('blur',reset);document.removeEventListener('visibilitychange',reset);};
  },[]);
  useEffect(()=>{pointers.current.clear();drag.current=null;stickId.current=null;setStickVisual({f:0,s:0});},[mode]);

  useEffect(() => {
    const st = three.current;
    if (!st) return;
    st.ambient.intensity = lighting.ambientIntensity;
    st.light.intensity = lighting.directionalIntensity;
    const a = lighting.azimuthDeg * Math.PI / 180, e = lighting.elevationDeg * Math.PI / 180;
    fitRoomShadow(st.light, room.lengthCm*M, room.widthCm*M, room.heightCm*M, a, e);
    st.renderer.shadowMap.needsUpdate = true;
    st.scene.environmentIntensity = lighting.ambientIntensity * 0.45;
    updateBounceLighting(st.bounce, room.wallColor, room.floorColor, lighting.ambientIntensity, lighting.directionalIntensity);
    st.dirty = true;
  }, [lighting.ambientIntensity, lighting.directionalIntensity, lighting.azimuthDeg, lighting.elevationDeg, room.lengthCm, room.widthCm, room.heightCm, room.wallColor, room.floorColor]);

  // ---- Coque de la salle : sol, murs, plafond ----
  useEffect(() => {
    const st = three.current;
    if (!st) return;
    disposeObject(st.shell);
    st.shell.clear();
    disposeObject(st.overview); st.overview.clear();
    const L = room.lengthCm * M, W = room.widthCm * M, H = room.heightCm * M;
    const l = LIGHT[room.light];
    const mat = (hex: string, f: number) => new THREE.MeshStandardMaterial({ color: shade(hex, l.room * f, l.tint), roughness: 0.88, metalness: 0, side: THREE.BackSide });
    // Ordre des faces d'une boîte : +x, -x, +y (plafond), -y (sol), +z, -z. Teintes légèrement différentes pour lire les angles.
    const box = new THREE.Mesh(new THREE.BoxGeometry(L, H, W), [
      mat(room.wallColor, 0.9), mat(room.wallColor, 0.94), mat('#ffffff', room.light === 'dark' ? 0.55 : 0.98),
      mat(room.floorColor, 1), mat(room.wallColor, 1), mat(room.wallColor, 0.86),
    ]);
    box.position.set(L / 2, H / 2, W / 2);
    box.receiveShadow = true;
    st.shell.add(box);
    // Plinthes verticales uniquement : aucune face coplanaire avec le sol.
    const trimMaterial = new THREE.MeshStandardMaterial({ color: shade(room.wallColor, l.room * 0.78, l.tint), roughness: 0.9, side: THREE.DoubleSide });
    for (const [width, x, z, angle] of [[L,L/2,0.002,0],[L,L/2,W-0.002,0],[W,0.002,W/2,Math.PI/2],[W,L-0.002,W/2,Math.PI/2]]) {
      const trim = new THREE.Mesh(new THREE.PlaneGeometry(width,0.08), trimMaterial);
      trim.position.set(x,0.04,z); trim.rotation.y=angle;
      st.shell.add(trim);
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(L,W), new THREE.MeshStandardMaterial({ color: room.floorColor, roughness: 0.82, metalness: 0, side: THREE.DoubleSide }));
    floor.receiveShadow = true;
    floor.rotation.x = -Math.PI / 2; floor.position.set(L/2, -0.01, W/2); st.overview.add(floor);
    const geom = new THREE.BoxGeometry(L,H,W);
    const edges = new THREE.EdgesGeometry(geom); geom.dispose();
    const outline = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x929292, transparent:true, opacity:0.65 }));
    outline.position.set(L/2,H/2,W/2); st.overview.add(outline);
    st.renderer.shadowMap.needsUpdate = true;
    st.scene.background = shade(room.wallColor, l.room * 0.8);
    st.dirty = true;
  }, [room.lengthCm, room.widthCm, room.heightCm, room.wallColor, room.floorColor, room.light]);

  // ---- Panneaux des œuvres, ombres de contact, silhouette ----
  useEffect(() => {
    const st = three.current;
    if (!st) return;
    disposeObject(st.panels);
    st.panels.clear();
    st.figure = null;
    const activeAssets = new Set(placements.map(p => assetForPlacement(p, assets)?.id));
    for (const [id, texture] of st.textures) {
      if (!activeAssets.has(id)) { texture.dispose(); st.textures.delete(id); }
    }
    const l = LIGHT[room.light];
    for (const p of placements) {
      const artwork = artworks.find((a) => a.id === p.artworkId);
      const asset = assetForPlacement(p, assets);
      if (asset?.kind === 'model3d') continue;
      const size = artwork ? panelSizeCm(artwork, asset, p.scale) : null;
      if (!size) continue;
      const w = size.widthCm * M, h = size.heightCm * M;
      let map: THREE.Texture | null = null;
      const bm = asset ? bitmaps.bitmaps.get(asset.id) : undefined;
      if (asset && bm) {
        map = st.textures.get(asset.id) ?? bitmapTexture(bm, Math.min(st.renderer.capabilities.maxTextureSize, window.matchMedia('(pointer: coarse)').matches ? 2048 : 4096));
        st.textures.set(asset.id, map);
      }
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ toneMapped: false, map, color: map ? shade('#ffffff', l.panel, l.tint) : 0x9a9d9c, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide }),
      );
      panel.position.set(p.xCm * M, (p.elevationCm + size.heightCm / 2) * M, p.zCm * M);
      panel.rotation.y = Math.PI + (p.rotationDeg * Math.PI) / 180;
      panel.userData.placementId = p.id;
      st.panels.add(panel);
      if (p.id === selectedId) {
        const edge = new THREE.LineSegments(new THREE.EdgesGeometry(panel.geometry), new THREE.LineBasicMaterial({ color: 0x3fa392 }));
        edge.position.copy(panel.position);
        edge.rotation.copy(panel.rotation);
        st.panels.add(edge);
      }
      const r = Math.max(w * 0.75, 0.25);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 1.3), new THREE.MeshBasicMaterial({ map: st.shadow, transparent: true, depthWrite: false, opacity: p.elevationCm > 0 ? 0.45 : 1 }));
      sh.rotation.x = -Math.PI / 2;
      sh.rotation.z = -(p.rotationDeg * Math.PI) / 180;
      sh.position.set(p.xCm * M, 0.006, p.zCm * M);
      st.panels.add(sh);
    }
    if (silhouette) {
      const h = silhouette.heightCm * M;
      const fig = new THREE.Mesh(new THREE.PlaneGeometry(h / 3, h), new THREE.MeshBasicMaterial({ map: st.figureTex, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, color: shade('#ffffff', Math.max(0.6, l.room)) }));
      fig.position.set(silhouette.xCm * M, h / 2, silhouette.zCm * M);
      st.panels.add(fig);
      st.figure = fig;
    }
    st.dirty = true;
  }, [placements, artworks, assets, bitmaps.bitmaps, selectedId, silhouette, room.light]);

  // Les volumes sont isolés des panneaux ; chaque chargement possède ses ressources.
  useEffect(() => {
    const st = three.current;
    if (!st) return;
    let cancelled = false;
    const entries = placements.flatMap((p) => {
      const a = assetForPlacement(p, assets);
      const artwork = artworks.find((w) => w.id === p.artworkId);
      return a?.kind === 'model3d' && artwork?.heightCm ? [{ p, a, height: artwork.heightCm }] : [];
    });
    const modelKey = ({ p, a, height }: typeof entries[number]) => JSON.stringify([p.id, a.id, height, p.scale ?? 1]);
    st.renderer.shadowMap.needsUpdate = true;
    const wanted = new Set(entries.map(modelKey));
    const existing = new Map<string, THREE.Object3D>();
    for (const root of [...st.models.children]) {
      const key = root.userData.modelKey as string;
      if (!wanted.has(key)) { st.models.remove(root); disposeModel(root); }
      else existing.set(key, root);
    }
    const positionModel = (root: THREE.Object3D, p: Placement) => {
      root.position.set(p.xCm * M, p.elevationCm * M, p.zCm * M);
      root.rotation.set((p.rotationXDeg ?? 0)*Math.PI/180, Math.PI + p.rotationDeg*Math.PI/180, (p.rotationZDeg ?? 0)*Math.PI/180, 'YXZ');
      root.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(root);
      root.position.y += p.elevationCm * M - bounds.min.y;
      root.updateMatrixWorld(true);
      st.dirty = true;
    };
    setModelsLoading(entries.some(entry => !existing.has(modelKey(entry))));
    setModelErrors([]);
    void Promise.allSettled(entries.map(async (entry) => {
      const { p, a, height } = entry;
      const key = modelKey(entry);
      const cached = existing.get(key);
      if (cached) { positionModel(cached, p); return; }
      const model = await displayModel(await repo.getAssetBlob(a, 'original'), st.renderer);
      if (cancelled) { disposeModel(model); return; }
      try {
        const root = fitModelToHeight(model, height * M * (p.scale ?? 1));
        if (!new URLSearchParams(location.search).has('originalModels')) await addLevels(root).catch(()=>undefined);
        if (cancelled) { disposeModel(root); return; }
        positionModel(root, p);
        prepareModelShadows(root);
        improveTextureSampling(root, st.renderer.capabilities.getMaxAnisotropy());
        root.traverse((n) => { n.userData.placementId = p.id; });
        root.userData.modelKey = key;
        st.models.add(root);
        st.renderer.shadowMap.needsUpdate = true;
        st.dirty = true;
      } catch (error) {
        disposeModel(model);
        throw error;
      }
    })).then((results) => {
      if (cancelled) return;
      setModelsLoading(false);
      setModelErrors(results.flatMap((r,i) => r.status === 'rejected' ? [`Modèle « ${entries[i].a.title} » indisponible : ${String(r.reason)}`] : []));
    });
    st.dirty = true;
    return () => { cancelled = true; };
  }, [repo, placements, assets, artworks]);

  useImperativeHandle(ref, () => ({
    async capture(width: number) {
      const st = three.current;
      if (!st || st.renderer.getContext().isContextLost()) throw new Error('La vue 3D n’est pas disponible.');
      const el = st.renderer.domElement;
      const aspect = el.clientWidth / Math.max(1, el.clientHeight);
      const prevRatio = st.renderer.getPixelRatio();
      const w = Math.round(width), h = Math.round(width / aspect);
      const previousSize = st.renderer.getSize(new THREE.Vector2());
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('Export PNG indisponible.');
      try {
        st.renderer.setPixelRatio(1);
        st.renderer.setSize(w, h, false);
        const eligible = modeRef.current === 'room' && st.models.children.length > 0 && st.panels.children.length === 0 && !st.figure && !window.matchMedia('(pointer: coarse)').matches;
        renderExportFrame(st.renderer, st.scene, st.camera, eligible);
        ctx.drawImage(el, 0, 0, w, h);
      } finally {
        st.renderer.setRenderTarget(null);
        st.renderer.setPixelRatio(prevRatio);
        st.renderer.setSize(previousSize.x, previousSize.y, false);
        st.dirty = true;
      }
      const size = Math.max(12, Math.round(w / 90));
      ctx.font = `500 ${size}px "Archivo Variable", system-ui, sans-serif`;
      const text = 'Simulation StudioView';
      const pad = Math.round(size * 0.6);
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(w - tw - pad * 3, h - size - pad * 3, tw + pad * 2, size + pad * 1.6);
      ctx.fillStyle = '#fff';
      ctx.textBaseline = 'top';
      ctx.fillText(text, w - tw - pad * 2, h - size - pad * 2.2);
      return new Promise<Blob>((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('Export impossible : réduis la largeur.'))), 'image/png'));
    },
  }), []);

  // ---- Interactions : regarder (glisser), marcher (clavier, joystick), sélectionner (clic) ----
  const drag = useRef<{ x: number; y: number; moved: number; pointerId: number } | null>(null);
  function onPointerDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('.joystick, .camera-controls, .touch-controls-toggle')) return;
    if(mode==='room' && drag.current)return;
    if(pointers.current.size>=2)return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.current.size===2){if(drag.current)drag.current.moved=Infinity;return;}
    drag.current = { x: e.clientX, y: e.clientY, moved: 0, pointerId: e.pointerId };
    host.current?.focus();
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    const st = three.current;
    if(!st || !pointers.current.has(e.pointerId))return;
    if(mode!=='room' && pointers.current.size===2){
      const a=[...pointers.current.values()];const before=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
      pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});const b=[...pointers.current.values()];
      orbitRef.current={...orbitRef.current,zoom:pinchZoom(orbitRef.current.zoom,before,Math.hypot(b[0].x-b[1].x,b[0].y-b[1].y))};
      onOrbitChange?.({...orbitRef.current});st.dirty=true;return;
    }
    pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
    if (mode === 'room') poseRef.current = look(poseRef.current, -dx * 0.0042, -dy * 0.0042);
    else if (mode === 'orbit') orbitRef.current = { ...orbitRef.current, yaw: orbitRef.current.yaw - dx * 0.008, pitch: Math.max(0.08,Math.min(Math.PI/2-0.08,orbitRef.current.pitch + dy * 0.008)) };
    if (mode === 'orbit') onOrbitChange?.({...orbitRef.current});
    st.dirty = true;
  }
  function onPointerUp(e: React.PointerEvent) {
    const d = drag.current;
    const multi=pointers.current.size>1;
    pointers.current.delete(e.pointerId);
    if(multi){const remaining=[...pointers.current.entries()][0];drag.current=remaining?{...remaining[1],pointerId:remaining[0],moved:Infinity}:null;return;}
    if (d?.pointerId !== e.pointerId) return;
    drag.current = null;
    const st = three.current;
    if (!d || !st || d.moved > 5) return;
    // Clic sans glisser : sélection de l'œuvre visée.
    const rect = st.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, st.camera);
    const hit = ray.intersectObjects([...st.panels.children, ...st.models.children], true).find((h) => h.object.userData.placementId);
    if(expanded)return;
    onSelect(hit ? (hit.object.userData.placementId as string) : null);
  }

  function joystick(e: React.PointerEvent<HTMLDivElement>, on: boolean) {
    if(stickId.current!==e.pointerId)return;
    if (!on) { stickId.current=null;stick.current = { f: 0, s: 0 };setStickVisual(stick.current); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = ((e.clientY - r.top) / r.height) * 2 - 1;
    stick.current = stickVector(x,y);setStickVisual(stick.current);
    if (three.current) three.current.dirty = true;
  }


  return (
    <div
      className={expanded ? "room-view room-expanded" : "room-view"}
      ref={host}
      tabIndex={0}
      role="application"
      aria-roledescription="salle d’exposition simulée"
      aria-label={`${room.title}, ${placements.length} œuvre${placements.length > 1 ? 's' : ''} placée${placements.length > 1 ? 's' : ''}. Flèches haut et bas ou touches Z et S : avancer et reculer. Q et D : pas de côté. Flèches gauche et droite : tourner. Maj : plus vite.`}
      onFocus={() => setActive(true)}
      onBlur={() => { setActive(false); keys.current.clear(); }}
      onKeyDown={(e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
          if (e.code.startsWith('Arrow')) e.preventDefault();
          keys.current.add(e.code);
          if (three.current) three.current.dirty = true;
        }
      }}
      onKeyUp={(e) => keys.current.delete(e.code)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={(e) => { pointers.current.delete(e.pointerId); if (drag.current?.pointerId === e.pointerId) drag.current = null; }}
      onLostPointerCapture={(e)=>{pointers.current.delete(e.pointerId);if(drag.current?.pointerId===e.pointerId)drag.current=null;}}
      onWheel={(e) => { if (mode !== 'room') { orbitRef.current = { ...orbitRef.current, zoom: Math.max(0.2,Math.min(5,orbitRef.current.zoom * Math.exp(-e.deltaY*0.001))) }; onOrbitChange?.({...orbitRef.current}); if (three.current) three.current.dirty = true; } }}
    >
      <span className="stage-tag">{mode === 'room' ? 'Simulation spatiale' : mode === 'orbit' ? 'Orbitale orthographique' : 'Élévation depuis l’entrée'}</span>
      <div className="camera-controls room-tools">
        {expanded && onView && <button type="button" className="button button-small" onClick={()=>{onView(mode==='room'?'orbit':'room');host.current?.focus();}}>{mode==='room'?'Orbitale':'Salle'}</button>}
        {onView && mode!=='elevation' && <button type="button" className="button button-small screen-toggle" onClick={toggleScreen} aria-label={expanded?'Quitter le plein écran':'Plein écran'} title={expanded?'Quitter (Échap)':'Plein écran'}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d={expanded?'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6':'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6'}/></svg>
          {expanded && 'Quitter'}
        </button>}
      </div>
      {mode !== 'room' && <div className="camera-controls room-zoom">
        {[-1,1].map((d) => <button key={d} type="button" className="button button-small" aria-label={d > 0 ? 'Zoom avant' : 'Zoom arrière'} onClick={() => { orbitRef.current = { ...orbitRef.current, zoom: Math.max(0.2,Math.min(5,orbitRef.current.zoom * (d > 0 ? 1.2 : 1/1.2))) }; onOrbitChange?.({...orbitRef.current}); if (three.current) three.current.dirty = true; }}>{d > 0 ? '+' : '−'}</button>)}
        <button type="button" className="button button-small" onClick={() => { orbitRef.current = { ...DEFAULT_ORBIT }; onOrbitChange?.({...orbitRef.current}); if (three.current) three.current.dirty = true; }}>Recadrer</button>
      </div>}
      {error && <span className="stage-status stage-error" role="alert">{error}</span>}
      {modelsLoading && <span className="stage-status" role="status">Chargement des modèles…</span>}
      {modelErrors[0] && <span className="stage-status stage-error" role="alert">{modelErrors[0]}</span>}
      {mode === 'room' && !active && <span className="room-hint">Clique dans la salle, puis flèches ou ZQSD pour te déplacer ; glisse pour regarder autour.</span>}
      {bitmaps.loading && <span className="stage-status" role="status">Chargement des images…</span>}
      {bitmaps.errors[0] && <span className="stage-status stage-error" role="alert">{bitmaps.errors[0]}</span>}
      {mode === 'room' && <button type="button" className="touch-controls-toggle button button-small" onClick={()=>{setControlsHidden(v=>!v);stickId.current=null;stick.current={f:0,s:0};setStickVisual({f:0,s:0});}}>{controlsHidden?'Afficher les commandes':'Masquer les commandes'}</button>}
      {mode === 'room' && !controlsHidden && <div
        className="joystick"
        aria-hidden="true"
        onPointerDown={(e) => { e.stopPropagation();if(stickId.current!==null)return;stickId.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId); joystick(e, true); }}
        onPointerMove={(e) => e.buttons > 0 || e.pointerType === 'touch' ? joystick(e, true) : undefined}
        onPointerUp={(e) => joystick(e, false)}
        onPointerCancel={(e) => joystick(e, false)}
        onLostPointerCapture={(e)=>joystick(e,false)}
      ><span style={{transform:'translate('+stickVisual.s*28+'px,'+(-stickVisual.f*28)+'px)'}} /></div>}
      {mode==='room' && !controlsHidden && <span className="touch-look-hint">Glisser pour regarder</span>}
    </div>
  );
});

/** Adaptateur auteur : le moteur visiteur n’utilise pas ce wrapper. */
export const RoomView = forwardRef<RoomViewHandle, Omit<Props,'mediaReader'>>(function RoomView(props,ref){const {repo}=useApp();return <SpatialRenderer {...props} mediaReader={repo} ref={ref}/>;});

import type { NamedViewpoint } from './types';
export const MAX_VIEWPOINTS = 30;
export function parseViewpoints(raw: unknown): NamedViewpoint[] {
  if (!Array.isArray(raw)) return [];
  const out: NamedViewpoint[] = [];
  const ids = new Set<string>();
  for (const x of raw) {
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || ids.has(x.id) || typeof x.name !== 'string' || !x.name.trim() || typeof x.roomId !== 'string' || !['room','orbit','elevation','plan'].includes(x.mode)) continue;
    const p=x.pose, o=x.orbit;
    if (!p || !o || ![p.xCm,p.zCm,p.eyeCm,p.yaw,p.pitch,o.yaw,o.pitch,o.zoom].every(v=>typeof v==='number' && Number.isFinite(v))) continue;
    ids.add(x.id);
    out.push({id:x.id,name:x.name.trim().slice(0,100),roomId:x.roomId,mode:x.mode,pose:{xCm:p.xCm,zCm:p.zCm,eyeCm:Math.min(220,Math.max(80,p.eyeCm)),yaw:p.yaw,pitch:Math.min(Math.PI/2-.15,Math.max(-Math.PI/2+.15,p.pitch))},orbit:{yaw:o.yaw,pitch:Math.min(Math.PI/2-.08,Math.max(.08,o.pitch)),zoom:Math.min(5,Math.max(.2,o.zoom))}});
    if(out.length>=MAX_VIEWPOINTS) break;
  }
  return out;
}

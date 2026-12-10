import type { Room } from '../../domain/types';
export type SpatialCameraMode = 'room' | 'orbit' | 'elevation';
export interface OrbitState { yaw: number; pitch: number; zoom: number }
export const DEFAULT_ORBIT: Readonly<OrbitState> = { yaw: Math.PI / 4, pitch: Math.PI / 5, zoom: 1 };
export function orbitFrame(room: Pick<Room,'lengthCm'|'widthCm'|'heightCm'>, aspect: number, orbit: OrbitState, mode: 'orbit'|'elevation') {
  const l = room.lengthCm / 100, w = room.widthCm / 100, h = room.heightCm / 100;
  const target: [number,number,number] = [l / 2, h / 2, w / 2];
  const distance = Math.hypot(l,w,h) * 2 + 1;
  const yaw = mode === 'elevation' ? Math.PI : orbit.yaw;
  const pitch = mode === 'elevation' ? 0 : Math.max(0.08, Math.min(Math.PI / 2 - 0.08, orbit.pitch));
  const position: [number,number,number] = [target[0] + distance * Math.sin(yaw) * Math.cos(pitch), target[1] + distance * Math.sin(pitch), target[2] + distance * Math.cos(yaw) * Math.cos(pitch)];
  const a = Math.max(0.1, aspect);
  const half = (mode === 'elevation' ? Math.max(h,l/a) : Math.hypot(l,w,h)*Math.max(1,1/a)) * 0.6 / Math.max(0.2,Math.min(5,orbit.zoom));
  return { target, position, left:-half*a,right:half*a,top:half,bottom:-half,far:distance*3 };
}

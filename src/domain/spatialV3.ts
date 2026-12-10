/** Contrat spatial V3 indépendant du moteur et de la persistance V2.
 * Positions en cm, rotations de placement en degrés, échelle multiplicative.
 * Les angles de caméra sont en radians. Aucun effet de bord.
 */
import type { Placement, Room, Presentation, SceneLighting } from './types';

export type ViewMode = 'pov' | 'orbit' | 'plan' | 'elevation';
export type VisitorViewMode = Extract<ViewMode, 'pov' | 'orbit'>;
export const AUTHOR_VIEWS: readonly ViewMode[] = ['pov', 'orbit', 'plan', 'elevation'];
export const VISITOR_VIEWS: readonly VisitorViewMode[] = ['pov', 'orbit'];

export interface PhysicalDimensions {
  heightCm: number | null;
  widthCm: number | null;
  depthCm: number | null;
}
export interface SpatialPlacement extends Placement {
  scale: number;
  rotationXDeg: number;
  rotationZDeg: number;
}
export type { SceneLighting } from './types';
export interface PovView {
  mode: 'pov';
  xCm: number;
  zCm: number;
  eyeCm: number;
  yaw: number;
  pitch: number;
}
export interface OrthographicView {
  mode: 'orbit' | 'plan' | 'elevation';
  targetCm: [number, number, number];
  yaw: number;
  pitch: number;
  zoom: number;
}
export type SavedView = PovView | OrthographicView;
export interface SpatialVariantState {
  schemaVersion: 3;
  roomId: string;
  lighting: SceneLighting;
  placements: SpatialPlacement[];
  viewpoints: SavedView[];
}
export const DEFAULT_LIGHTING: Readonly<SceneLighting> = {
  ambientIntensity: 0.6, directionalIntensity: 1, azimuthDeg: 45, elevationDeg: 45,
};
const finite = (n: unknown, fallback: number): number =>
  typeof n === 'number' && Number.isFinite(n) ? n : fallback;
const positive = (n: unknown, fallback: number): number => {
  const v = finite(n, fallback);
  return v > 0 ? v : fallback;
};
const angle = (n: unknown): number => ((finite(n, 0) % 360 + 540) % 360) - 180;

/** V2 n'est pas réécrit ; les valeurs absentes sont complétées lors de la lecture V3. */
export function upgradePlacement(p: Placement & Partial<SpatialPlacement>): SpatialPlacement {
  return { ...p, scale: positive(p.scale, 1), rotationXDeg: angle(p.rotationXDeg), rotationZDeg: angle(p.rotationZDeg) };
}
export function cmToMeters(cm: number): number { return cm / 100; }
export function lightingFromPreset(preset: Room['light']): SceneLighting {
  if (preset === 'dark') return { ...DEFAULT_LIGHTING, ambientIntensity: 0.2, directionalIntensity: 0.3 };
  if (preset === 'day') return { ...DEFAULT_LIGHTING, ambientIntensity: 0.7, directionalIntensity: 1.2 };
  return { ...DEFAULT_LIGHTING };
}
export function normalizeLighting(raw: unknown): SceneLighting | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<SceneLighting>;
  const clamp = (n: unknown, fallback: number, min: number, max: number) => Math.min(max, Math.max(min, finite(n, fallback)));
  return { ambientIntensity: clamp(r.ambientIntensity, 0.6, 0, 3), directionalIntensity: clamp(r.directionalIntensity, 1, 0, 5), azimuthDeg: clamp(r.azimuthDeg,45,-180,180), elevationDeg: clamp(r.elevationDeg,45,0,90) };
}
export function sameLighting(a: SceneLighting | null, b: SceneLighting | null): boolean {
  return JSON.stringify(normalizeLighting(a)) === JSON.stringify(normalizeLighting(b));
}
/** La salle de variante prend priorité ; le lien historique est conservé comme repli. */
export function resolveRoomId(presentation: Pick<Presentation, 'roomId'>, variantRoomId?: string | null): string | null {
  return variantRoomId ?? presentation.roomId;
}
export function upgradeSpatialState(room: Room, placements: readonly Placement[]): SpatialVariantState {
  return { schemaVersion: 3, roomId: room.id, lighting: lightingFromPreset(room.light), placements: placements.map(upgradePlacement), viewpoints: [] };
}
export function isVisitorView(mode: ViewMode): mode is VisitorViewMode {
  return mode === 'pov' || mode === 'orbit';
}

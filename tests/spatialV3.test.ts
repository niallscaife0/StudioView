import { describe, expect, it } from 'vitest';
import { AUTHOR_VIEWS, VISITOR_VIEWS, cmToMeters, isVisitorView, resolveRoomId, upgradePlacement, upgradeSpatialState } from '../src/domain/spatialV3';
import type { Placement, Room } from '../src/domain/types';

const placement: Placement = { id: 'p', artworkId: 'a', assetId: null, xCm: 200, zCm: 150, rotationDeg: 45, elevationCm: 0 };
const room: Room = { id: 'r', title: 'Salle', lengthCm: 800, widthCm: 600, heightCm: 350, wallColor: '#ffffff', floorColor: '#cccccc', light: 'bright', createdAt: '', updatedAt: '' };

describe('contrat spatial V3', () => {
  it('préserve les placements V2 sans modifier les données originales', () => {
    const upgraded = upgradePlacement(placement);
    expect(upgraded).toEqual({ ...placement, scale: 1, rotationXDeg: 0, rotationZDeg: 0 });
    expect(placement).not.toHaveProperty('scale');
  });
  it('préserve les échelles valides et refuse les échelles invalides', () => {
    expect(upgradePlacement({ ...placement, scale: 2 }).scale).toBe(2);
    expect(upgradePlacement({ ...placement, scale: -1 }).scale).toBe(1);
    expect(upgradePlacement({ ...placement, scale: Infinity }).scale).toBe(1);
  });
  it('normalise les nouvelles rotations', () => {
    expect(upgradePlacement({ ...placement, rotationXDeg: 370, rotationZDeg: -190 })).toMatchObject({ rotationXDeg: 10, rotationZDeg: 170 });
  });
  it('utilise la salle de la variante avec repli historique', () => {
    expect(resolveRoomId({ roomId: 'old' }, 'new')).toBe('new');
    expect(resolveRoomId({ roomId: 'old' })).toBe('old');
    expect(resolveRoomId({ roomId: null })).toBeNull();
  });
  it('crée un état indépendant et conserve les unités', () => {
    const a = upgradeSpatialState(room, [placement]);
    const b = upgradeSpatialState(room, [placement]);
    a.placements[0].xCm = 10;
    a.lighting.ambientIntensity = 0;
    expect(b.placements[0].xCm).toBe(200);
    expect(b.lighting.ambientIntensity).toBeGreaterThan(0);
    expect(cmToMeters(175)).toBe(1.75);
    expect(a.roomId).toBe('r');
  });
  it('limite les modes invités à POV et orbitale', () => {
    expect(AUTHOR_VIEWS.filter(isVisitorView)).toEqual(VISITOR_VIEWS);
    expect(AUTHOR_VIEWS).toHaveLength(4);
  });
});

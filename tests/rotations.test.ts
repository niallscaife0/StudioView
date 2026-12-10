import { describe, expect, it } from 'vitest';
import { parsePlacements, samePlacements, clampPlacement } from '../src/features/hanging/geometry';
import { placementsToRpc, toPlacement } from '../src/data/supabase/mapping';
const p={id:'p',artworkId:'a',assetId:null,xCm:100,zCm:100,rotationDeg:0,elevationCm:0};
describe('rotations spatiales',()=>{
 it('préserve V2 et détecte les changements',()=>{expect(samePlacements([p],parsePlacements([p]))).toBe(true);expect(samePlacements([p],[{...p,rotationXDeg:30}])).toBe(false);});
 it('normalise et conserve les axes',()=>{const v=clampPlacement({...p,rotationXDeg:390,rotationZDeg:-190},{lengthCm:800,widthCm:600,heightCm:350});expect(v.rotationXDeg).toBe(30);expect(v.rotationZDeg).toBe(170);expect(placementsToRpc([v])[0]).toMatchObject({rotationXDeg:30,rotationZDeg:170});});
 it('relit les axes SQL',()=>{expect(toPlacement({id:'p',artwork_id:'a',asset_id:null,ordinal:0,x_cm:100,z_cm:100,rotation_deg:0,elevation_cm:0,rotation_x_deg:'30',rotation_z_deg:'-45'})).toMatchObject({rotationXDeg:30,rotationZDeg:-45});});
});

import { describe, expect, it } from 'vitest';
import { normalizeLighting, sameLighting, lightingFromPreset } from '../src/domain/spatialV3';
describe('éclairage indépendant',()=>{
 it('hérite de la salle sans mutation du preset',()=>{ const a=lightingFromPreset('day'); a.ambientIntensity=0; expect(lightingFromPreset('day').ambientIntensity).toBe(0.7); });
 it('normalise et borne les paramètres',()=>{expect(normalizeLighting({ambientIntensity:9,directionalIntensity:-1,azimuthDeg:300,elevationDeg:NaN})).toEqual({ambientIntensity:3,directionalIntensity:0,azimuthDeg:180,elevationDeg:45});});
 it('distingue héritage et réglage explicite',()=>{expect(sameLighting(null,null)).toBe(true);expect(sameLighting(null,lightingFromPreset('bright'))).toBe(false);});
});

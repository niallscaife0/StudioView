import { describe,it,expect } from 'vitest';
import { parseViewpoints } from '../src/domain/viewpoints';
const v={id:'a',name:'Entrée',roomId:'r',mode:'room',pose:{xCm:50,zCm:60,eyeCm:160,yaw:0,pitch:0},orbit:{yaw:0,pitch:.5,zoom:1}};
describe('points de vue',()=>{
 it('préserve une observation valide',()=>expect(parseViewpoints([v])).toEqual([v]));
 it('refuse les données invalides et doublons',()=>expect(parseViewpoints([v,v,{...v,id:'b',mode:'invalid'},null])).toEqual([v]));
 it('borne les valeurs et conserve les données anciennes',()=>{expect(parseViewpoints(undefined)).toEqual([]);expect(parseViewpoints([{...v,orbit:{...v.orbit,zoom:100}}])[0].orbit.zoom).toBe(5);});
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_ORBIT, orbitFrame } from '../src/features/hanging/cameras';
const room={lengthCm:800,widthCm:600,heightCm:350};
describe('cadrage orthographique',()=>{
  it('centre la salle et cadre les proportions portrait et paysage',()=>{
    for(const a of [0.5,2]) {
      const f=orbitFrame(room,a,DEFAULT_ORBIT,'orbit');
      expect(f.target).toEqual([4,1.75,3]);
      expect(f.right/f.top).toBeCloseTo(a);
      expect(f.far).toBeGreaterThan(20);
    }
  });
  it('élévation horizontale et zoom sans modification de la salle',()=>{
    const f=orbitFrame(room,1,DEFAULT_ORBIT,'elevation');
    const g=orbitFrame(room,1,{...DEFAULT_ORBIT,zoom:2},'elevation');
    expect(f.position[1]).toBe(f.target[1]);
    expect(g.top).toBeCloseTo(f.top/2);
    expect(room.heightCm).toBe(350);
  });
});

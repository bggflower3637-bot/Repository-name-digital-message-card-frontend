import {test,expect} from 'vitest';
import {advanceHologram} from './assistant/hologramScene.mjs';
test('standby rotates gently without speech light while listening stays still and reduced motion is respected',()=>{
 let standby={angle:0,velocity:0,time:0,glow:0},listening={...standby},reduced={...standby};for(let i=0;i<120;i++){standby=advanceHologram(standby,1/60,false,false,true);listening=advanceHologram(listening,1/60,false);reduced=advanceHologram(reduced,1/60,false,true,true);}expect(standby.angle).toBeGreaterThan(.8);expect(standby.glow).toBe(0);expect(listening.angle).toBe(0);expect(reduced.angle).toBe(0);expect(standby.time).toBeGreaterThan(1.9);
});

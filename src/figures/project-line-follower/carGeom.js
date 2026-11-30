// Sizes of the car drawing in millimetres (see carDrawing.jsx).
import { CAR } from './lineFollowerModel.js';

export const GEOM = {
  half: (CAR.track * 1000) / 2, // 65 mm from the middle to each wheel's centre
  wheelR: 32.5, // 65 mm wheels
  wheelW: 26,
  plate: { x: -50, y: -72, w: 100, h: 164 },
  bar: { y: -CAR.barAhead * 1000, w: 84, h: 14 },
  caster: { y: 80, r: 9 },
  motor: { x: 30, y: -20, w: 20, h: 70 }, // inner edge from the middle
  uno: { x: -26.7, y: -46, w: 53.4, h: 68.6 },
  driver: { x: -11, y: -70, w: 22, h: 20 },
  battery: { x: -27, y: 28, w: 54, h: 40 },
};

export const PLASTIC = '#f4e2bf';
export const WHEEL = '#2b2b2e';

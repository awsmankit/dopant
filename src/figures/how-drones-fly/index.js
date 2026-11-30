// Figures for "How a drone flies: sensors, PID and motor control". The maths lives in droneModel.js
// (tested in droneModel.test.js); shared drawing pieces in quadParts.jsx.
export const figures = {
  'drone-parts-map': {
    chapter: 'how-drones-fly',
    title: 'The parts of a quadcopter',
    load: () => import('./PartsMap.jsx'),
  },
  'drone-torque-balance': {
    chapter: 'how-drones-fly',
    title: 'Why two props spin each way',
    load: () => import('./TorqueBalance.jsx'),
  },
  'drone-motor-mixer': {
    chapter: 'how-drones-fly',
    title: 'Four sticks, four motors: the mixer',
    load: () => import('./MotorMixer.jsx'),
  },
  'drone-attitude-filter': {
    chapter: 'how-drones-fly',
    title: 'Blending the gyro and the accelerometer',
    load: () => import('./AttitudeFilter.jsx'),
  },
  'drone-cascade-loop': {
    chapter: 'how-drones-fly',
    title: 'An angle loop feeding a rate loop',
    load: () => import('./CascadeLoop.jsx'),
  },
  'drone-bench-safety': {
    chapter: 'how-drones-fly',
    title: 'Props off, and a LiPo cell’s safe window',
    load: () => import('./BenchSafety.jsx'),
  },
};

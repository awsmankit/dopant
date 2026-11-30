// Figures for "Project: a line-following robot car". Maths and the simulated runs live in
// lineFollowerModel.js (tested in lineFollowerModel.test.js); words and wiring in lineFollowerData.js.
export const figures = {
  'line-follower-parts': {
    chapter: 'project-line-follower',
    title: 'Six parts and a chassis',
    load: () => import('./PartsFigure.jsx'),
  },
  'reflectance-sensor-sweep': {
    chapter: 'project-line-follower',
    title: 'A sensor sees black as less light',
    load: () => import('./SensorSweep.jsx'),
  },
  'differential-drive-arc': {
    chapter: 'project-line-follower',
    title: 'Steer by speed difference',
    load: () => import('./DiffDrive.jsx'),
  },
  'line-position-error': {
    chapter: 'project-line-follower',
    title: 'Five readings become one error',
    load: () => import('./LineError.jsx'),
  },
  'bang-bang-vs-proportional': {
    chapter: 'project-line-follower',
    title: 'Bang-bang wobbles, proportional settles',
    load: () => import('./BangVsP.jsx'),
  },
  'line-follower-wiring': {
    chapter: 'project-line-follower',
    title: 'Wire it, then bring it up in order',
    load: () => import('./Wiring.jsx'),
  },
};

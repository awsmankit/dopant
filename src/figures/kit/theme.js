// One visual language for every figure: the site's warm cream/orange board theme, plus physically
// plausible material colours for 3D. Use these instead of picking new colours per figure.

export const ui = {
  paper: '#fbeed6',
  page: '#f2dcb8',
  stage: '#ead0a5', // 3D stage background
  ink: '#2e1f14',
  ink2: '#6a4a33',
  accent: '#d9621f', // selection, focus, "the thing to look at"
  accentSoft: '#f08a3c',
  link: '#a8410f',
  grid: '#e6cfa4',
  ok: '#2a6b43',
  bad: '#b50f27',
  blue: '#2457b5',
};

// Categorical series colours that stay distinguishable on the cream paper (in this order).
export const series = ['#2e1f14', '#d9621f', '#2457b5', '#2a6b43', '#8e1f6b', '#b38600'];

// Materials for 3D. Values are colour/metalness/roughness for meshStandardMaterial.
export const materials = {
  copper: { color: '#c47a45', metalness: 1, roughness: 0.32 },
  gold: { color: '#d8b04c', metalness: 1, roughness: 0.28 },
  solder: { color: '#c9ccd1', metalness: 1, roughness: 0.3 },
  aluminium: { color: '#c3c8cf', metalness: 0.9, roughness: 0.4 },
  tungsten: { color: '#8f949b', metalness: 0.9, roughness: 0.45 },
  silicon: { color: '#6c7b92', metalness: 0.6, roughness: 0.25 },
  siliconDoped: { color: '#8aa0c0', metalness: 0.3, roughness: 0.5 },
  oxide: { color: '#dfe9f2', metalness: 0, roughness: 0.15, transparent: true, opacity: 0.45 },
  highK: { color: '#9cc7b3', metalness: 0.1, roughness: 0.4 },
  gateMetal: { color: '#7d6a8f', metalness: 0.7, roughness: 0.35 },
  solderMask: { color: '#1d5c3a', metalness: 0, roughness: 0.55 },
  fr4: { color: '#c9b27a', metalness: 0, roughness: 0.8 },
  laminate: { color: '#5b4a3a', metalness: 0, roughness: 0.7 },
  dielectric: { color: '#f3e6cf', metalness: 0, roughness: 0.6, transparent: true, opacity: 0.35 },
  plastic: { color: '#2b2b2e', metalness: 0, roughness: 0.6 },
  underfill: { color: '#d9a441', metalness: 0, roughness: 0.4, transparent: true, opacity: 0.45 },
};

// Signal and carrier colours used across 2D and 3D, so a learner sees the same colour for the same thing.
export const signal = {
  high: '#d9621f', // logic 1, positive, electrons in motion highlight
  low: '#2457b5', // logic 0
  unknown: '#b50f27', // X
  highZ: '#8a7a68', // Z
  electron: '#2457b5',
  hole: '#d9621f',
  current: '#f0b323',
};

// Figures for "Power supplies, regulators and decoupling". The linear-regulator and buck figures live
// in ../electronics/; these are the chapter's other lessons. Maths in powerModel.js (powerModel.test.js).
export const figures = {
  'battery-sag': {
    chapter: 'power-supplies-regulators',
    title: "A battery's voltage sags under load",
    load: () => import('./BatterySag.jsx'),
  },
  'regulator-choice': {
    chapter: 'power-supplies-regulators',
    title: 'Linear or switching? Look at the heat',
    load: () => import('./RegulatorChoice.jsx'),
  },
  'decoupling-placement': {
    chapter: 'power-supplies-regulators',
    title: 'A decoupling capacitor only helps if it is close',
    load: () => import('./DecouplingPlacement.jsx'),
  },
  'power-tree-example': {
    chapter: 'power-supplies-regulators',
    title: 'A power tree, and the order its rails start',
    load: () => import('./PowerTree.jsx'),
  },
  'accelerator-power-delivery': {
    chapter: 'power-supplies-regulators',
    title: 'Feeding an accelerator: current is the problem',
    load: () => import('./PowerDelivery.jsx'),
  },
};

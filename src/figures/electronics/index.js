export const figures = {
  'series-chain-builder': {
    chapter: 'series-parallel-dividers',
    title: 'Series: one path, one current',
    load: () => import('./SeriesChainBuilder.jsx'),
  },
  'parallel-branches-split': {
    chapter: 'series-parallel-dividers',
    title: 'Parallel: same voltage, the current splits',
    load: () => import('./ParallelBranchesSplit.jsx'),
  },
  'series-or-parallel-spot': {
    chapter: 'series-parallel-dividers',
    title: 'Series or parallel? Read the nodes',
    load: () => import('./SeriesOrParallelSpot.jsx'),
  },
  'divider-schematic': {
    chapter: 'series-parallel-dividers',
    title: 'A voltage divider: the output is the junction',
    load: () => import('./DividerSchematic.jsx'),
  },
  'mixed-network-schematic': {
    chapter: 'series-parallel-dividers',
    title: 'Reading a series-parallel network',
    load: () => import('./MixedNetworkSchematic.jsx'),
  },
  'rc-charge-plot': {
    chapter: 'capacitors-inductors-rc',
    title: 'Charging a capacitor through a resistor',
    load: () => import('./RcChargePlot.jsx'),
  },
  'led-resistor-sweep': {
    chapter: 'diodes-leds',
    title: 'Why an LED needs a few volts across its resistor',
    load: () => import('./LedResistorSweep.jsx'),
  },
  'diode-iv-curve': {
    chapter: 'diodes-leds',
    title: "A diode's current against its voltage",
    load: () => import('./DiodeIvCurve.jsx'),
  },
  'pn-junction-bias': {
    chapter: 'diodes-leds',
    title: 'Inside a PN junction: forward and reverse bias',
    load: () => import('./PnJunctionBias.jsx'),
  },
  'bjt-output-characteristics': {
    chapter: 'transistors-bjt-mosfet',
    title: 'Output curves of a 2N3904 and a relay load line',
    load: () => import('./BjtOutputCharacteristics.jsx'),
  },
  'cmos-inverter': {
    chapter: 'transistors-bjt-mosfet',
    title: 'The CMOS inverter: transfer curve and supply current',
    load: () => import('./CmosInverter.jsx'),
  },
  'linear-regulator-heat': {
    chapter: 'power-supplies-regulators',
    title: 'A linear regulator turns the extra voltage into heat',
    load: () => import('./LinearRegulatorHeat.jsx'),
  },
  'buck-converter-waveforms': {
    chapter: 'power-supplies-regulators',
    title: 'Inside a buck converter: duty cycle, inductor current, ripple',
    load: () => import('./BuckConverterWaveforms.jsx'),
  },
};

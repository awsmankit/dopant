import { solveCircuit, probeVoltage } from '../sim/ledCircuit.js';

export const SUPPLIES = {
  usb5: { label: 'USB supply', short: '5 V USB', volts: 5, adjustable: false },
  battery9: { label: '9 V battery', short: '9 V battery', volts: 9, adjustable: false },
  bench: { label: 'Bench power supply', short: 'Bench supply', volts: 6, adjustable: true, min: 0, max: 12, step: 0.5 },
};

export const TEST_POINTS = ['P', 'A', 'B', 'G'];

/** Build a fresh bench from a step's `bench` config. */
export function createBench(config) {
  const supply = SUPPLIES[config.supply];
  return {
    config,
    supplyVolts: config.volts ?? supply.volts,
    ohms: config.ohms,
    switchClosed: config.switchClosed ?? false,
    led: config.led ?? 'none',
    ledBlown: false,
    resistorBurnt: false,
    meter: {
      mode: config.meter?.mode ?? 'off',
      red: config.meter?.red ?? null,
      black: config.meter?.black ?? null,
      activeProbe: 'red',
    },
    events: {},
  };
}

export function solveBench(bench) {
  return solveCircuit({
    supplyVolts: bench.supplyVolts,
    ohms: bench.ohms,
    switchClosed: bench.switchClosed,
    led: bench.led,
    ledBlown: bench.ledBlown,
    resistorBurnt: bench.resistorBurnt,
  });
}

/** Apply component damage the solver reports, then re-solve, so a blown part stays blown. */
function settle(bench) {
  let next = bench;
  for (let i = 0; i < 3; i++) {
    const result = solveBench(next);
    if (!result.destroys.led && !result.destroys.resistor) return next;
    next = {
      ...next,
      ledBlown: next.ledBlown || result.destroys.led,
      resistorBurnt: next.resistorBurnt || result.destroys.resistor,
      events: {
        ...next.events,
        ...(result.destroys.led ? { ledBlown: true } : {}),
        ...(result.destroys.resistor ? { resistorBurnt: true } : {}),
      },
    };
  }
  return next;
}

function withEvent(bench, name) {
  return { ...bench, events: { ...bench.events, [name]: true } };
}

export function benchReducer(bench, action) {
  switch (action.type) {
    case 'reset':
      return settle(createBench(action.config));

    case 'setVolts': {
      const s = SUPPLIES[bench.config.supply];
      if (!s.adjustable) return bench;
      const volts = Math.min(s.max, Math.max(s.min, action.volts));
      return settle({ ...bench, supplyVolts: volts });
    }

    case 'setOhms':
      return settle({ ...bench, ohms: action.ohms, resistorBurnt: false });

    case 'toggleSwitch': {
      const closed = !bench.switchClosed;
      return settle(withEvent({ ...bench, switchClosed: closed }, closed ? 'switchClosed' : 'switchOpened'));
    }

    case 'flipLed': {
      if (bench.led === 'none') return bench;
      const led = bench.led === 'forward' ? 'reverse' : 'forward';
      const event = led === 'reverse' ? 'ledReversed' : bench.events.ledReversed ? 'ledRestored' : 'ledFlipped';
      return settle(withEvent({ ...bench, led }, event));
    }

    case 'replaceLed':
      return settle(withEvent({ ...bench, ledBlown: false, led: 'forward' }, 'ledReplaced'));

    case 'replaceResistor':
      return settle({ ...bench, resistorBurnt: false });

    case 'setMode':
      return {
        ...bench,
        meter: { ...bench.meter, mode: action.mode },
      };

    case 'selectProbe':
      return { ...bench, meter: { ...bench.meter, activeProbe: action.probe } };

    case 'placeProbe': {
      const { activeProbe } = bench.meter;
      const meter = { ...bench.meter, [activeProbe]: action.point };
      // After placing red, hand the next click to black, which is how people actually probe.
      if (activeProbe === 'red' && !bench.meter.black) meter.activeProbe = 'black';
      const next = { ...bench, meter };
      if (meter.red && meter.black && meter.mode === 'V') {
        return withEvent(next, `measured:${meter.red}-${meter.black}`);
      }
      return next;
    }

    default:
      throw new Error(`Unknown bench action: ${action.type}`);
  }
}

/**
 * What the meter's display shows.
 * @returns {{ text: string, unit: string, value: number|null, overload?: boolean, idle?: boolean }}
 */
export function meterReading(bench, result) {
  const { mode, red, black } = bench.meter;
  if (mode === 'off') return { text: '', unit: '', value: null, idle: true };

  if (mode === 'mA') {
    if (result.shortCircuit) return { text: 'OL', unit: 'mA', value: null, overload: true };
    const mA = result.current * 1000;
    if (mA >= 400) return { text: 'OL', unit: 'mA', value: null, overload: true };
    return { text: formatDigits(mA), unit: 'mA', value: mA };
  }

  const volts = probeVoltage(result, red, black);
  if (volts === null) return { text: '----', unit: 'V', value: null, idle: true };
  return { text: formatDigits(volts), unit: 'V', value: volts };
}

/** Four significant digits like a 4000-count meter: 9.000, 13.91, 220.1 */
export function formatDigits(n) {
  const abs = Math.abs(n);
  const sign = n < 0 && abs >= 0.0005 ? '-' : '';
  if (abs < 10) return sign + abs.toFixed(3);
  if (abs < 100) return sign + abs.toFixed(2);
  return sign + abs.toFixed(1);
}

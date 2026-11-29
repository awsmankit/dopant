// Data and maths for the diodes-and-LEDs chapter's new drawings. Pure, so it is unit-tested.
// Every number restates src/content/diodes-leds.md, whose sources are datasheets (Vishay, Kingbright),
// TI's ESD report SSYA010A and the ATmega328P datasheet.

// ---- LED colour and forward voltage -------------------------------------------------------------

/** Photon energy in electronvolts for a wavelength in nanometres: E = 1239.84 / λ. */
export const photonEnergyEv = (nm) => 1239.84 / nm;

// All at 20 mA and 25 °C. `nm` is the peak wavelength (green: the dominant-wavelength range; white
// LEDs use a phosphor and have no single wavelength).
export const COLOUR_LEDS = [
  { id: 'red', name: 'Red', part: 'Vishay TLHR5400', nm: 635, vfTyp: 2.0, vfMax: 3.0, color: '#d42a1e' },
  { id: 'yellow', name: 'Yellow', part: 'Vishay TLHY5400', nm: 585, vfTyp: 2.4, vfMax: 3.0, color: '#d79a00' },
  { id: 'green', name: 'Green', part: 'Vishay TLHG5400', nm: [562, 575], vfTyp: 2.4, vfMax: 3.0, color: '#2a8a3e' },
  { id: 'blue', name: 'Blue', part: 'Kingbright WP7113PBC/A', nm: 468, vfTyp: 3.2, vfMax: 4.0, color: '#2457b5' },
  { id: 'white', name: 'White', part: 'Kingbright WP7113QWC/D', nm: null, vfTyp: 3.3, vfMax: 4.0, color: '#8a7a68' },
];

/** Photon energy for an LED row: a single value, a [low, high] range, or null for white. */
export function ledPhotonEv(led) {
  if (led.nm == null) return null;
  if (Array.isArray(led.nm)) return [photonEnergyEv(led.nm[1]), photonEnergyEv(led.nm[0])];
  return photonEnergyEv(led.nm);
}

/**
 * What a supply leaves for the series resistor. 'all': even the worst-case (maximum V_F) part has
 * voltage left; 'some': a typical part does, a worst-case part does not; 'none': not even a typical one.
 */
export function supplyVerdict(vs, led) {
  const left = vs - led.vfTyp;
  const leftWorst = vs - led.vfMax;
  const status = leftWorst > 0 ? 'all' : left > 0 ? 'some' : 'none';
  return { left, leftWorst, status };
}

// ---- Bridge rectifier ------------------------------------------------------------------------------

export const BRIDGE_RMS = 12; // V, transformer secondary in the chapter's example
export const BRIDGE_DIODES = {
  '1N4007': { vf: 1.0, label: '1N4007 (about 1.0 V each)' },
  '1N5819': { vf: 0.6, label: '1N5819 Schottky (0.6 V max each)' },
};

export const peakFromRms = (vrms) => vrms * Math.SQRT2;

/**
 * Ideal-drop bridge into a resistive load (no smoothing capacitor) at phase `theta` (radians).
 * Two diodes conduct in series, so the load sees |v_in| − 2 V_F, or nothing when |v_in| < 2 V_F.
 * pair 'pos': D1 and D4 conduct (top input terminal positive); 'neg': D2 and D3.
 */
export function bridgeAt(theta, { vrms = BRIDGE_RMS, vf = 1.0 } = {}) {
  const vin = peakFromRms(vrms) * Math.sin(theta);
  const out = Math.max(0, Math.abs(vin) - 2 * vf);
  const pair = out === 0 ? 'none' : vin > 0 ? 'pos' : 'neg';
  return { vin, out, pair };
}

export const bridgePeakOut = (vrms, vf) => peakFromRms(vrms) - 2 * vf;

// ---- Clamp diodes on a chip pin ---------------------------------------------------------------------

// A 5 V chip such as the ATmega328P: absolute maximum on any pin −0.5 V to VCC + 0.5 V. Clamp
// diodes to each rail modelled as switching on at 0.6 V (the chapter's "about 5 V + 0.6 V"). The
// series resistor is an example value: without one, nothing limits the clamp current.
export const PIN = { vcc: 5, vf: 0.6, r: 10e3, absMin: -0.5, absMaxOver: 0.5 };

export function clampPin(vin, { vcc = PIN.vcc, vf = PIN.vf, r = PIN.r } = {}) {
  let pin = vin;
  let diode = null;
  if (vin > vcc + vf) {
    pin = vcc + vf;
    diode = 'top';
  } else if (vin < -vf) {
    pin = -vf;
    diode = 'bottom';
  }
  const current = (vin - pin) / r; // A, positive = into the pin and on to VCC
  const absMax = vcc + PIN.absMaxOver;
  return { pin, current, diode, inLimits: pin >= PIN.absMin && pin <= absMax, absMax };
}

// ---- Diode types, symbols and markings ---------------------------------------------------------------

// `symbol` picks the schematic bar; `body` the physical part drawn; `cathodeRight` whether the cathode
// end of the drawn part is on the right (some are drawn flipped so the learner has to find the mark).
export const DIODE_TYPES = [
  {
    id: 'signal',
    name: 'Signal',
    part: '1N4148',
    symbol: 'plain',
    body: 'glass',
    cathodeRight: true,
    facts: ['75 V reverse, 300 mA continuous', 'VF ≤ 1 V at 10 mA', 'switches off in ≤ 4 ns'],
    use: 'Logic, clamping, small signals, protection',
    mark: 'A black band at the cathode end',
  },
  {
    id: 'rectifier',
    name: 'Rectifier',
    part: '1N4007',
    symbol: 'plain',
    body: 'black',
    cathodeRight: false,
    facts: ['1000 V reverse, 1 A average', 'VF ≤ 1.1 V at 1 A', 'slow to switch off'],
    use: 'Turning AC into DC, reverse-polarity protection',
    mark: 'A light band at the cathode end',
  },
  {
    id: 'schottky',
    name: 'Schottky',
    part: '1N5819',
    symbol: 'schottky',
    body: 'black',
    cathodeRight: true,
    facts: ['40 V reverse, 1 A average', 'VF ≤ 0.6 V at 1 A', 'leaks up to 1 mA at 25 °C'],
    use: 'Low-loss rectifying in switching regulators',
    mark: 'A light band at the cathode end',
  },
  {
    id: 'zener',
    name: 'Zener',
    part: '1N4733A',
    symbol: 'zener',
    body: 'glass',
    cathodeRight: false,
    facts: ['Breaks down at 5.1 V ± 5 %', 'used reverse biased', '1.3 W'],
    use: 'Voltage references, clipping',
    mark: 'A band at the cathode end',
  },
  {
    id: 'led',
    name: 'LED',
    part: 'TLHR5400 (red)',
    symbol: 'led',
    body: 'led',
    cathodeRight: true,
    facts: ['VF 2.0 V typical, 3 V max at 20 mA', '30 mA DC max', 'only 6 V reverse'],
    use: 'Light',
    mark: 'A flat on the rim and the shorter leg (a convention, not a guarantee)',
  },
  {
    id: 'photo',
    name: 'Photodiode',
    part: null,
    symbol: 'photo',
    body: null,
    cathodeRight: true,
    facts: ['Light in, current out', 'the reverse of an LED'],
    use: 'Light sensors, receivers in optical links',
    mark: 'Packages vary: check the datasheet drawing',
  },
];

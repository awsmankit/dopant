// Data and maths for the Raspberry Pi chapter. Every number here comes from Raspberry Pi Ltd's
// documentation or product briefs (see the chapter's sources); the jitter model is illustrative and
// says so.

// ---- Lesson 1: the board ---------------------------------------------------------------------------

export const PI_SPECS = {
  pi4: {
    name: 'Raspberry Pi 4 Model B',
    soc: 'Broadcom BCM2711',
    cores: 'four Arm Cortex-A72 cores',
    clockGHz: 1.8,
    ramGB: [1, 2, 3, 4, 8],
    ramType: 'LPDDR4',
    psuA: 3, // minimum supply current, product brief
    officialPsu: '5.1 V, 3 A',
    bareBoardA: 0.6, // typical bare-board active current, power-supply docs
    usbMaxA: 1.2, // maximum total USB peripheral current
    usbMaxOn3A: 1.2,
  },
  pi5: {
    name: 'Raspberry Pi 5',
    soc: 'Broadcom BCM2712',
    cores: 'four Arm Cortex-A76 cores',
    clockGHz: 2.4,
    ramGB: [1, 2, 4, 8, 16],
    ramType: 'LPDDR4X',
    psuA: 5,
    officialPsu: '27 W, which gives 5.1 V at 5 A',
    bareBoardA: 0.8,
    usbMaxA: 1.6,
    usbMaxOn3A: 0.6,
  },
};

/** Total current the USB ports may draw, for a model and a supply rating in amps. */
export function usbLimitA(model, supplyA) {
  const s = PI_SPECS[model];
  return supplyA >= s.psuA ? s.usbMaxA : s.usbMaxOn3A;
}

/** Clock ratio against the Arduino Uno's 16 MHz, rounded. */
export function clockVsUno(model) {
  return Math.round((PI_SPECS[model].clockGHz * 1e9) / 16e6);
}

const ramText = (m) => `${PI_SPECS[m].ramGB.slice(0, -1).join(', ')} or ${PI_SPECS[m].ramGB.at(-1)} GB`;

// Parts of a simplified board, in a 850 × 560 drawing (about 10 units per mm). `only` marks parts that
// exist on one model. Text is per model.
export const BOARD_PARTS = [
  {
    id: 'soc', name: 'Processor (system on chip)', x: 250, y: 190, w: 150, h: 150,
    text: (m) => `${PI_SPECS[m].soc}: ${PI_SPECS[m].cores} at ${PI_SPECS[m].clockGHz} GHz, plus a graphics processor, all on one chip (a system on chip). That is about ${clockVsUno(m)} times the Uno's 16 MHz clock, on each of four cores.`,
  },
  {
    id: 'ram', name: 'Memory (RAM)', x: 100, y: 215, w: 110, h: 100,
    text: (m) => `${ramText(m)} of ${PI_SPECS[m].ramType} memory, depending on the model you buy. An Arduino Uno has 2 KB.`,
  },
  {
    id: 'rp1', name: 'RP1 input/output chip', only: 'pi5', x: 470, y: 320, w: 95, h: 95,
    text: () => 'Raspberry Pi\'s own chip that drives the 40 pins, USB and Ethernet on a Pi 5. Because the pins moved to this chip, some older pin libraries do not work on a Pi 5.',
  },
  {
    id: 'sd', name: 'microSD card slot (underside)', x: 4, y: 230, w: 80, h: 100,
    text: (m) => `Holds the operating system and your files. ${m === 'pi5' ? 'A Pi 5 can also start from an SSD (solid-state drive) through its PCIe connector, or from a USB drive.' : 'A Pi 4 can also start from a USB drive.'}`,
  },
  {
    id: 'power', name: 'USB-C power input', x: 60, y: 500, w: 90, h: 60,
    text: (m) => m === 'pi5'
      ? `5 V at 5 A, with USB Power Delivery. The official supply is ${PI_SPECS.pi5.officialPsu}. On a 3 A supply the Pi 5 limits its USB ports to ${PI_SPECS.pi5.usbMaxOn3A} A in total instead of ${PI_SPECS.pi5.usbMaxA} A. The bare board draws about ${PI_SPECS.pi5.bareBoardA} A.`
      : `5 V, at least 3 A. The official supply gives ${PI_SPECS.pi4.officialPsu}. The bare board draws about ${PI_SPECS.pi4.bareBoardA} A; the USB ports may draw ${PI_SPECS.pi4.usbMaxA} A more.`,
  },
  {
    id: 'hdmi', name: 'Two micro HDMI ports', x: 185, y: 505, w: 230, h: 55,
    text: () => 'Two screens at up to 4K resolution, for a full desktop.',
  },
  {
    id: 'mipi', name: 'Camera and display connectors', x: 430, y: 445, w: 170, h: 40,
    text: (m) => m === 'pi5'
      ? 'Two 4-lane MIPI connectors; each takes a camera or a display.'
      : 'One 2-lane MIPI camera connector and one 2-lane MIPI display connector.',
  },
  {
    id: 'header', name: '40-pin GPIO header', x: 75, y: 18, w: 510, h: 50,
    text: () => 'Your wires go here: 26 general-purpose pins at 3.3 V, plus power and ground pins. The same layout on every current Pi.',
  },
  {
    id: 'usb', name: 'USB ports', x: 680, y: 210, w: 170, h: 330,
    text: (m) => `Two USB 3.0 and two USB 2.0 ports for a keyboard, mouse, camera or drive. Together they may draw ${PI_SPECS[m].usbMaxA} A${m === 'pi5' ? ` with a 5 A supply (${PI_SPECS.pi5.usbMaxOn3A} A with a 3 A one)` : ''}.`,
  },
  {
    id: 'eth', name: 'Ethernet, Wi-Fi and Bluetooth', x: 680, y: 25, w: 170, h: 165,
    text: () => 'Gigabit Ethernet socket; dual-band Wi-Fi and Bluetooth 5.0 are built in, so the Pi is easy to put on a network.',
  },
  {
    id: 'button', name: 'Power button', only: 'pi5', x: 14, y: 440, w: 36, h: 36,
    text: () => 'Press it to bring up the shutdown options (twice to shut down); press and hold to force the Pi off.',
  },
];

export function partsFor(model) {
  return BOARD_PARTS.filter((p) => !p.only || p.only === model);
}

// ---- Lesson 2: setting up from a laptop -------------------------------------------------------------

export const SETUP_STEPS = [
  { id: 'choose', title: 'Choose', where: 'laptop', card: 'laptop', power: false, lines: [],
    caption: 'In Raspberry Pi Imager on your laptop, choose your Pi model, Raspberry Pi OS (the Lite version has no desktop) and the microSD card.' },
  { id: 'customise', title: 'Customise', where: 'laptop', card: 'laptop', power: false, lines: [],
    caption: 'Set a hostname (the Pi\'s name on the network, here mypi), a username and password, your Wi-Fi, and switch SSH on.' },
  { id: 'write', title: 'Write', where: 'laptop', card: 'laptop', power: false, lines: [],
    caption: 'Imager erases the card, writes the system and checks it. Pick the card carefully: everything on it is lost.' },
  { id: 'boot', title: 'Boot', where: 'pi', card: 'pi', power: true, lines: [],
    caption: 'Put the card in the Pi and plug in power. It starts Linux and joins your Wi-Fi.' },
  { id: 'ssh', title: 'Log in', where: 'laptop', card: 'pi', power: true,
    lines: [['laptop', 'ssh you@mypi.local'], ['pi', '']],
    caption: 'From a terminal on your laptop, SSH logs you in. Commands you type now run on the Pi.' },
  { id: 'update', title: 'Update', where: 'pi', card: 'pi', power: true,
    lines: [['pi', 'sudo apt update'], ['pi', 'sudo apt full-upgrade']],
    caption: 'Fetch the latest software. sudo runs a command as the administrator.' },
  { id: 'run', title: 'Run', where: 'pi', card: 'pi', power: true,
    lines: [['pi', 'python3 button_led.py']],
    caption: 'Run your Python program. Press Ctrl+C to stop it.' },
  { id: 'off', title: 'Shut down', where: 'pi', card: 'pi', power: true, shutdown: true,
    lines: [['pi', 'sudo poweroff']],
    caption: 'Shut down, wait for it to finish (a Pi 4\'s green light gives a few short flashes), then unplug.' },
];

/** What happens if the power cable is pulled out at this step. */
export function unplugVerdict(stepIndex) {
  const s = SETUP_STEPS[stepIndex];
  if (!s.power) return { safe: true, text: 'The Pi is not running yet, so there is nothing to lose.' };
  if (s.shutdown) return { safe: true, text: 'Linux has finished writing and stopped. Now it is safe to unplug.' };
  return { safe: false, text: 'Linux is running and may be writing to the card. Cutting the power now can corrupt files, or the whole card.' };
}

// ---- Lesson 3: the 40-pin header (Raspberry Pi documentation, "40-pin GPIO header") ----------------

// kind: 3v3 | 5v | gnd | gpio | id. label: as printed on the official pinout diagram.
const RAW = [
  [1, '3v3', null, '3V3 power'], [2, '5v', null, '5V power'],
  [3, 'gpio', 2, 'SDA'], [4, '5v', null, '5V power'],
  [5, 'gpio', 3, 'SCL'], [6, 'gnd', null, 'Ground'],
  [7, 'gpio', 4, 'GPCLK0'], [8, 'gpio', 14, 'TXD'],
  [9, 'gnd', null, 'Ground'], [10, 'gpio', 15, 'RXD'],
  [11, 'gpio', 17, null], [12, 'gpio', 18, 'PCM_CLK'],
  [13, 'gpio', 27, null], [14, 'gnd', null, 'Ground'],
  [15, 'gpio', 22, null], [16, 'gpio', 23, null],
  [17, '3v3', null, '3V3 power'], [18, 'gpio', 24, null],
  [19, 'gpio', 10, 'MOSI'], [20, 'gnd', null, 'Ground'],
  [21, 'gpio', 9, 'MISO'], [22, 'gpio', 25, null],
  [23, 'gpio', 11, 'SCLK'], [24, 'gpio', 8, 'CE0'],
  [25, 'gnd', null, 'Ground'], [26, 'gpio', 7, 'CE1'],
  [27, 'id', 0, 'ID_SD'], [28, 'id', 1, 'ID_SC'],
  [29, 'gpio', 5, null], [30, 'gnd', null, 'Ground'],
  [31, 'gpio', 6, null], [32, 'gpio', 12, 'PWM0'],
  [33, 'gpio', 13, 'PWM1'], [34, 'gnd', null, 'Ground'],
  [35, 'gpio', 19, 'PCM_FS'], [36, 'gpio', 16, null],
  [37, 'gpio', 26, null], [38, 'gpio', 20, 'PCM_DIN'],
  [39, 'gnd', null, 'Ground'], [40, 'gpio', 21, 'PCM_DOUT'],
];

const FUNC = {
  SDA: ['i2c', 'I²C data line. The board already has a 1.8 kΩ pull-up resistor to 3.3 V on this pin.'],
  SCL: ['i2c', 'I²C clock line. The board already has a 1.8 kΩ pull-up resistor to 3.3 V on this pin.'],
  TXD: ['uart', 'UART transmit: the Pi sends serial data out of this pin. Wire it to the other board\'s RX.'],
  RXD: ['uart', 'UART receive: serial data comes in here. Wire it to the other board\'s TX.'],
  MOSI: ['spi', 'SPI data from the Pi to the device.'],
  MISO: ['spi', 'SPI data from the device back to the Pi.'],
  SCLK: ['spi', 'SPI clock, driven by the Pi.'],
  CE0: ['spi', 'SPI chip enable 0: selects the first SPI device.'],
  CE1: ['spi', 'SPI chip enable 1: selects a second SPI device.'],
  PWM0: ['pwm', 'Hardware PWM channel 0: pulses timed by hardware, not by your program.'],
  PWM1: ['pwm', 'Hardware PWM channel 1: pulses timed by hardware, not by your program.'],
  GPCLK0: ['other', 'Can output a clock signal.'],
  PCM_CLK: ['pcm', 'PCM digital audio clock, used by sound add-on boards.'],
  PCM_FS: ['pcm', 'PCM digital audio frame sync.'],
  PCM_DIN: ['pcm', 'PCM digital audio data in.'],
  PCM_DOUT: ['pcm', 'PCM digital audio data out.'],
  ID_SD: ['id', 'Reserved: an add-on board (a HAT) uses this pin to tell the Pi what it is. Leave it free.'],
  ID_SC: ['id', 'Reserved: an add-on board (a HAT) uses this pin to tell the Pi what it is. Leave it free.'],
};

export const HEADER = RAW.map(([pin, kind, gpio, label]) => {
  const f = label && FUNC[label];
  const groups = [];
  if (kind === '3v3' || kind === '5v') groups.push('power');
  if (kind === 'gnd') groups.push('ground');
  if (f) groups.push(f[0]);
  let name;
  if (kind === 'gpio' || kind === 'id') name = label ? `GPIO ${gpio} (${label})` : `GPIO ${gpio}`;
  else name = label;
  return { pin, kind, gpio, label, name, groups, func: f ? f[1] : null };
});

export const GROUPS = [
  { id: 'power', label: 'Power' },
  { id: 'ground', label: 'Ground' },
  { id: 'i2c', label: 'I²C' },
  { id: 'spi', label: 'SPI' },
  { id: 'uart', label: 'UART' },
  { id: 'pwm', label: 'PWM' },
];

export const pinAt = (pin) => HEADER[pin - 1];
export const pinForGpio = (gpio) => HEADER.find((p) => p.gpio === gpio)?.pin ?? null;
export const pinsInGroup = (g) => HEADER.filter((p) => p.groups.includes(g)).map((p) => p.pin);

/** Row (0..19) and column (0 = odd pins, 1 = even pins) of a physical pin. */
export const pinPos = (pin) => ({ row: Math.floor((pin - 1) / 2), col: (pin - 1) % 2 });

/** One-paragraph explanation of a pin, as shown in the panel. */
export function describePin(pin) {
  const p = pinAt(pin);
  if (p.kind === '3v3') return '3.3 V power out, for small parts such as sensors. Not switchable from code.';
  if (p.kind === '5v') return 'Connected straight to the Pi\'s 5 V supply: powers 5 V parts, or can power the Pi. Never connect it to a GPIO pin.';
  if (p.kind === 'gnd') return 'Ground (0 V). Every circuit you wire to the Pi needs one.';
  const base = 'Input or output at 3.3 V; not 5 V tolerant. Up to 16 mA.';
  if (p.kind === 'id') return p.func;
  return p.func ? `${base} ${p.func}` : `${base} No special job, so a good choice for LEDs and buttons.`;
}

/** The ways gpiozero accepts this pin (it uses GPIO numbers by default). */
export function gpiozeroNames(pin) {
  const p = pinAt(pin);
  if (p.gpio === null) return [];
  return [String(p.gpio), `"GPIO${p.gpio}"`, `"BOARD${pin}"`];
}

// ---- Lesson 4: LED and button ------------------------------------------------------------------

export const PI_GPIO_V = 3.3;
export const LED_VF = 2.0; // the course's red LED, typical forward voltage (diodes-leds chapter)
export const PIN_MAX_A = 0.016; // one GPIO pin, Raspberry Pi docs
export const ALL_PINS_MAX_A = 0.05; // all GPIO pins together
export const LED_R = 330;
export const LED_PIN = 11; // GPIO 17
export const BUTTON_PIN = 13; // GPIO 27
export const LED_GND_PIN = 9;
export const BUTTON_GND_PIN = 14;

/** LED current in amps for a supply voltage, a resistor and the LED's forward voltage. */
export function ledCurrent(rOhm, v = PI_GPIO_V, vf = LED_VF) {
  return Math.max(0, (v - vf) / rOhm);
}

/**
 * What the LED does when its wire is plugged into `pin` (1 to 16) and the button is or is not pressed,
 * running the button_led.py program.
 */
export function ledWiring(pin, pressed) {
  const p = pinAt(pin);
  if (p.kind === 'gnd') return { lit: false, amps: 0, code: null, tone: 'bad', text: 'Both ends of the LED are at 0 V, so it never lights.' };
  if (p.kind === '3v3') return { lit: true, amps: ledCurrent(LED_R, 3.3), code: null, tone: 'bad', text: 'The LED is on all the time: a power pin cannot be switched from code.' };
  if (p.kind === '5v') return { lit: true, amps: ledCurrent(LED_R, 5), code: null, tone: 'bad', text: 'The LED is on all the time from the 5 V supply: code cannot switch it.' };
  if (pin === BUTTON_PIN) return { lit: false, amps: 0, code: p.gpio, tone: 'bad', text: 'GPIO 27 is already the button\'s pin. One pin cannot be both the button input and the LED output.' };
  const amps = pressed ? ledCurrent(LED_R) : 0;
  const note = p.groups.includes('i2c')
    ? ' It works, but this is an I²C pin; keep it free for I²C parts.'
    : p.groups.includes('uart') ? ' It works, but this is a UART pin; keep it free for serial.' : '';
  return {
    lit: pressed,
    amps,
    code: p.gpio,
    tone: note ? '' : 'ok',
    text: `LED(${p.gpio}) drives physical pin ${pin}: ${pressed ? 'button pressed, pin at 3.3 V, LED on' : 'button released, pin at 0 V, LED off'}.${note}`,
  };
}

export function codeLines(gpio) {
  return [
    'from gpiozero import LED, Button',
    'from signal import pause',
    '',
    `led = LED(${gpio ?? '?'})`,
    'button = Button(27)',
    '',
    'button.when_pressed = led.on',
    'button.when_released = led.off',
    '',
    'pause()',
  ];
}

// ---- Lesson 5: jitter (illustrative) ----------------------------------------------------------------

/** Small seeded random generator (mulberry32), so the drawing and its tests are repeatable. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Lateness of each edge of a software-timed square wave, as a fraction of the half period. `busy` is how
 * busy the rest of the system is, 0 to 1. Every edge is a little late; sometimes Linux runs another
 * program first and the edge is much later. Illustrative: the shape is real, the sizes are invented.
 * The same seed gives the same random draws, so lateness only grows as `busy` grows.
 */
export function piLateness(n, busy, seed = 7) {
  const r = rng(seed);
  const out = [];
  for (let k = 0; k < n; k++) {
    const small = r() * 0.04;
    const roll = r();
    const size = r();
    const hit = roll < 0.06 + 0.4 * busy;
    out.push(Math.min(0.8, small + (hit ? size * (0.08 + 0.6 * busy) : 0)));
  }
  return out;
}

/** Timer-driven edges from a microcontroller: always on time. */
export function mcuLateness(n) {
  return new Array(n).fill(0);
}

/** Edge times (in half periods) from lateness values: edge k is due at k. */
export function edgeTimes(late) {
  return late.map((l, k) => k + l);
}

export function worstLate(late) {
  return late.reduce((m, l) => Math.max(m, l), 0);
}

// ---- Lesson 6: who does which job ---------------------------------------------------------------

export const JOBS = [
  { id: 'camera', label: 'Record a camera', best: 'pi', why: 'A camera needs gigabytes of memory, video hardware and files: the Pi has them, with two camera connectors on a Pi 5.' },
  { id: 'desktop', label: 'Show a desktop', best: 'pi', why: 'A desktop and a web browser need Linux, HDMI and lots of memory.' },
  { id: 'web', label: 'Serve a web page', best: 'pi', why: 'Linux comes with networking and web servers ready to install.' },
  { id: 'ai', label: 'Run a Python AI model', best: 'pi', why: 'Python and an AI model need gigabytes of memory and a fast processor.' },
  { id: 'servo', label: 'Steady servo pulses', best: 'mcu', why: 'A servo needs a pulse of an exact width every period. A timer in the microcontroller gives that; a Python loop on Linux jitters and the servo twitches.' },
  { id: 'count', label: 'Count fast wheel pulses', best: 'mcu', why: 'An interrupt on a microcontroller catches every pulse; Linux may be busy elsewhere and react late.' },
  { id: 'loop', label: 'Motor loop at a fixed rate', best: 'mcu', why: 'A control loop needs to run at the same rate every time, which a microcontroller timer guarantees.' },
  { id: 'battery', label: 'Months on a small battery', best: 'mcu', why: 'A bare Pi draws about 0.6 to 0.8 A while running; a microcontroller can sleep on a tiny fraction of that.' },
  { id: 'led', label: 'Blink a status LED', best: 'either', why: 'A blink a second has no tight timing: either board is fine.' },
];

/** Is placing job `id` on board `where` ('pi' or 'mcu') a good choice? */
export function placementOk(id, where) {
  const j = JOBS.find((x) => x.id === id);
  return j.best === 'either' || j.best === where;
}

export function score(placed) {
  const entries = Object.entries(placed).filter(([, w]) => w === 'pi' || w === 'mcu');
  return { placed: entries.length, right: entries.filter(([id, w]) => placementOk(id, w)).length };
}

export const UART_WIRES = [
  { pi: 'pin 8 (TX)', mcu: 'RX', note: 'data from the Pi' },
  { pi: 'pin 10 (RX)', mcu: 'TX', note: 'data to the Pi' },
  { pi: 'pin 6 (GND)', mcu: 'GND', note: 'shared 0 V' },
];

export const fmtMa = (a) => `${(a * 1000).toFixed(1)} mA`;

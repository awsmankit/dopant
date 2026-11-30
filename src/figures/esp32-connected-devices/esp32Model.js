// Data and maths for "Connected devices: Wi-Fi and Bluetooth with the ESP32".
// Chip facts come from Espressif's datasheets (ESP32 v5.3, ESP32-S2 v1.9, ESP32-S3 v2.2, ESP32-C3 v2.5,
// ESP32-C6 v1.6, ESP32-C5 v1.5, ESP32-H2 v1.3). Current figures come from the ESP32 datasheet v5.3,
// Table 4-2 (power modes) and Table 5-4 (RF current). MQTT matching follows the MQTT 3.1.1 standard,
// section 4.7. The BLE temperature format follows the Bluetooth GATT Specification Supplement.

// ---------------------------------------------------------------------------------------------
// Lesson 1: which radios each chip in the family has
// ---------------------------------------------------------------------------------------------

export const RADIOS = [
  { id: 'wifi24', label: 'Wi-Fi 2.4 GHz', short: 'Wi-Fi 2.4' },
  { id: 'wifi5', label: 'Wi-Fi 5 GHz', short: 'Wi-Fi 5' },
  { id: 'btClassic', label: 'Bluetooth Classic', short: 'BT Classic' },
  { id: 'ble', label: 'Bluetooth LE', short: 'BLE' },
  { id: 'thread', label: '802.15.4 (Thread, Zigbee)', short: '802.15.4' },
];

export const CHIPS = [
  {
    id: 'esp32',
    name: 'ESP32',
    cpu: '2 (or 1) Xtensa LX6 cores, up to 240 MHz',
    sram: '520 KB SRAM',
    radios: { wifi24: '802.11 b/g/n', btClassic: 'v4.2 BR/EDR', ble: 'v4.2' },
    note: 'The original. The only one here with Bluetooth Classic, which old serial-over-Bluetooth apps need.',
  },
  {
    id: 's2',
    name: 'ESP32-S2',
    cpu: '1 Xtensa LX7 core, up to 240 MHz',
    sram: '320 KB SRAM',
    radios: { wifi24: '802.11 b/g/n' },
    note: 'Wi-Fi only: no Bluetooth at all.',
  },
  {
    id: 's3',
    name: 'ESP32-S3',
    cpu: '2 Xtensa LX7 cores, up to 240 MHz',
    sram: '512 KB SRAM',
    radios: { wifi24: '802.11 b/g/n', ble: 'Bluetooth 5 (LE)' },
    note: 'Wi-Fi and Bluetooth LE, no Bluetooth Classic.',
  },
  {
    id: 'c3',
    name: 'ESP32-C3',
    cpu: '1 RISC-V core, up to 160 MHz',
    sram: '400 KB SRAM',
    radios: { wifi24: '802.11 b/g/n', ble: 'Bluetooth 5 (LE)' },
    note: 'A small, cheap Wi-Fi and Bluetooth LE chip with a RISC-V processor.',
  },
  {
    id: 'c6',
    name: 'ESP32-C6',
    cpu: '1 RISC-V core, up to 160 MHz',
    sram: '512 KB SRAM',
    radios: { wifi24: 'Wi-Fi 6 (802.11ax)', ble: 'Bluetooth 5 (LE)', thread: 'Zigbee and Thread' },
    note: 'Adds Wi-Fi 6 and the 802.15.4 radio used by Thread and Zigbee smart-home devices.',
  },
  {
    id: 'c5',
    name: 'ESP32-C5',
    cpu: '1 RISC-V core, up to 240 MHz',
    sram: '384 KB SRAM',
    radios: { wifi24: 'Wi-Fi 6 (802.11ax)', wifi5: 'Wi-Fi 6 (802.11ax)', ble: 'Bluetooth 5 (LE)', thread: 'Zigbee and Thread' },
    note: 'The one here that can also join a 5 GHz Wi-Fi network.',
  },
  {
    id: 'h2',
    name: 'ESP32-H2',
    cpu: '1 RISC-V core, up to 96 MHz',
    sram: '320 KB SRAM',
    radios: { ble: 'Bluetooth 5 (LE)', thread: 'Zigbee and Thread' },
    note: 'No Wi-Fi at all: Bluetooth LE and 802.15.4 only.',
  },
];

/** Chips that have a given radio. */
export function chipsWith(radioId) {
  return CHIPS.filter((c) => c.radios[radioId]).map((c) => c.id);
}

// ---------------------------------------------------------------------------------------------
// Lesson 2: joining Wi-Fi and serving a page, step by step
// ---------------------------------------------------------------------------------------------

export const EXAMPLE_IP = '192.168.1.42'; // illustrative: the router picks the real one
export const EXAMPLE_READING = 21.5;

export const WIFI_STEPS = [
  {
    actor: 'esp',
    from: 'esp',
    to: 'router',
    msg: 'join "HomeNet"?',
    code: 'WiFi.begin(WIFI_SSID, WIFI_PASS);',
    short: 'WiFi.begin(SSID, PASS);',
    caption: 'The ESP32, in station mode, asks the router to join the network by name, proving it knows the password.',
  },
  {
    actor: 'router',
    from: 'router',
    to: 'esp',
    msg: 'password OK',
    code: 'while (WiFi.status() != WL_CONNECTED) delay(500);',
    short: 'while (WiFi.status() != WL_CONNECTED) …',
    caption: 'The router checks the password and lets it join. The sketch waits in a loop until the status says connected.',
  },
  {
    actor: 'router',
    from: 'router',
    to: 'esp',
    msg: `your address: ${EXAMPLE_IP}`,
    code: 'Serial.println(WiFi.localIP());',
    short: 'Serial.println(WiFi.localIP());',
    caption: `The router hands out an IP address, the ESP32's number on this network. The sketch prints it: ${EXAMPLE_IP}.`,
  },
  {
    actor: 'laptop',
    from: 'laptop',
    to: 'esp',
    msg: `GET http://${EXAMPLE_IP}/`,
    code: 'server.handleClient();',
    short: 'server.handleClient();',
    caption: 'You type that address into a browser on the same network. The browser sends an HTTP request for the page "/".',
  },
  {
    actor: 'esp',
    from: 'esp',
    to: 'laptop',
    msg: `200 OK  Temperature: ${EXAMPLE_READING} C`,
    code: 'server.send(200, "text/plain", "Temperature: " + String(t) + " C");',
    short: 'server.send(200, "text/plain", …);',
    caption: 'The sketch answers with status 200 (OK) and the text of the page. The browser shows the reading.',
  },
];

// ---------------------------------------------------------------------------------------------
// Lesson 3: MQTT topics
// ---------------------------------------------------------------------------------------------

/**
 * Does an MQTT topic filter match a topic name? MQTT 3.1.1 section 4.7:
 * levels are separated by "/", "+" matches exactly one level, "#" (last) matches the parent and any
 * number of child levels, and filters starting with a wildcard never match topics starting with "$".
 */
export function topicMatches(filter, topic) {
  if (topic.startsWith('$') && (filter.startsWith('+') || filter.startsWith('#'))) return false;
  const f = filter.split('/');
  const t = topic.split('/');
  for (let i = 0; i < f.length; i++) {
    if (f[i] === '#') return i === f.length - 1;
    if (i >= t.length) return false;
    if (f[i] !== '+' && f[i] !== t[i]) return false;
  }
  return f.length === t.length;
}

export const PUBLISHERS = [
  { id: 'kitchen', name: 'Kitchen sensor', topic: 'home/kitchen/temp', payload: '21.5' },
  { id: 'garage', name: 'Garage sensor', topic: 'home/garage/temp', payload: '8.0' },
  { id: 'door', name: 'Door switch', topic: 'home/door', payload: 'open' },
];

export const SUBSCRIBERS = [
  { id: 'phone', name: 'Phone app', filter: 'home/#' },
  { id: 'display', name: 'Kitchen display', filter: 'home/kitchen/temp' },
  { id: 'logger', name: 'Temperature log', filter: 'home/+/temp' },
];

/** One plain sentence saying why a subscription does or does not receive a topic. */
export function explainMatch(filter, topic) {
  const f = filter.split('/');
  const t = topic.split('/');
  if (filter === topic) return 'exact match';
  if (topicMatches(filter, topic)) {
    const hash = f.indexOf('#');
    if (hash !== -1) return `# covers everything below ${f.slice(0, hash).join('/') || 'the top'}`;
    const i = f.indexOf('+');
    return `+ stands for the one level "${t[i]}"`;
  }
  if (!f.includes('#') && f.length !== t.length) return `needs ${f.length} levels; ${topic} has ${t.length}`;
  return 'a different topic';
}

/** Subscribers (ids) that the broker forwards a message on `topic` to. */
export function deliveries(topic, subscribers = SUBSCRIBERS) {
  return subscribers.filter((s) => topicMatches(s.filter, topic)).map((s) => s.id);
}

// ---------------------------------------------------------------------------------------------
// Lesson 4: BLE temperature characteristic (0x2A6E): sint16, units of 0.01 °C, low byte first
// ---------------------------------------------------------------------------------------------

export const BLE_NAME = 'Dopant-Temp';
export const ESS_UUID = '0x181A'; // Environmental Sensing service (Bluetooth SIG assigned number)
export const TEMP_UUID = '0x2A6E'; // Temperature characteristic

/** Encode °C as the Temperature characteristic sends it: raw integer and the two bytes, low byte first. */
export function encodeTemperature(celsius) {
  const raw = Math.round(celsius * 100);
  if (raw < -27315 || raw > 32767) throw new RangeError('temperature out of range');
  const u = raw & 0xffff;
  return { raw, bytes: [u & 0xff, (u >> 8) & 0xff] };
}

/** The signed 16-bit number carried by two bytes, low byte first. */
export function rawFromBytes([lo, hi]) {
  const u = lo | (hi << 8);
  return u & 0x8000 ? u - 0x10000 : u;
}

export const decodeTemperature = (bytes) => rawFromBytes(bytes) / 100;

export const hex2 = (b) => b.toString(16).toUpperCase().padStart(2, '0');

// ---------------------------------------------------------------------------------------------
// Lesson 5: wake, send, sleep
// ---------------------------------------------------------------------------------------------

export const CURRENT = {
  txMa: 240, // ESP32 datasheet Table 5-4: transmit 802.11b, 1 Mbps, +19.5 dBm
  rxMa: 100, // Table 5-4: receive 802.11b/g/n, 95 to 100 mA
  deepSleepUa: 10, // Table 4-2: deep sleep, RTC timer + RTC memory
};

// Assumptions for the drawing (not datasheet values): the awake phase averages the receive current,
// and the battery is 2000 mAh with no other losses.
export const AWAKE_MA = CURRENT.rxMa;
export const BATTERY_MAH = 2000;

/**
 * Average current over one wake-send-sleep cycle.
 * avg = (I_awake × t_awake + I_sleep × (T − t_awake)) / T
 * Times in seconds, currents in mA (sleep in µA). Returns mA and the charge per cycle in mA·s.
 */
export function dutyCycle({ awakeS, periodS, awakeMa = AWAKE_MA, sleepUa = CURRENT.deepSleepUa }) {
  if (!(periodS > awakeS && awakeS > 0)) throw new RangeError('need 0 < awake time < period');
  const sleepMa = sleepUa / 1000;
  const awakeCharge = awakeMa * awakeS;
  const sleepCharge = sleepMa * (periodS - awakeS);
  const avgMa = (awakeCharge + sleepCharge) / periodS;
  return { avgMa, sleepS: periodS - awakeS, sleepMa, awakeCharge, sleepCharge, awakeShare: awakeCharge / (awakeCharge + sleepCharge) };
}

/** Hours a battery of `mAh` lasts at `avgMa`, ignoring self-discharge and regulator losses. */
export const batteryHours = (mAh, avgMa) => mAh / avgMa;

/** Human duration from hours: "20 h", "24.9 days", "3.5 years". */
export function formatHours(h) {
  if (h < 48) return `${round(h, h < 10 ? 1 : 0)} h`;
  const days = h / 24;
  if (days < 365) return `${round(days, days < 100 ? 1 : 0)} days`;
  return `${round(days / 365, 1)} years`;
}

/** Human interval from seconds: "30 s", "10 min", "2 h". */
export function formatInterval(s) {
  if (s < 120) return `${round(s, 0)} s`;
  if (s < 7200) return `${round(s / 60, 0)} min`;
  return `${round(s / 3600, 1)} h`;
}

export function formatCurrent(ma) {
  if (ma >= 1) return `${round(ma, ma < 10 ? 2 : 1)} mA`;
  return `${round(ma * 1000, 0)} µA`;
}

function round(v, d) {
  const p = 10 ** d;
  return String(Math.round(v * p) / p);
}

// The sleep interval is dragged on a log scale from 10 s to 24 h; snapped to friendly values.
export const PERIOD_MIN_S = 10;
export const AWAKE_MIN_S = 0.5;
export const AWAKE_MAX_S = 8;
export const PERIOD_MAX_S = 86400;
const NICE = [10, 15, 20, 30, 45, 60, 90, 120, 180, 300, 600, 900, 1200, 1800, 2700, 3600, 5400, 7200, 10800, 14400, 21600, 43200, 86400];

export function periodFromFraction(f) {
  const lo = Math.log(PERIOD_MIN_S);
  const hi = Math.log(PERIOD_MAX_S);
  const s = Math.exp(lo + Math.min(1, Math.max(0, f)) * (hi - lo));
  return NICE.reduce((best, n) => (Math.abs(Math.log(n / s)) < Math.abs(Math.log(best / s)) ? n : best), NICE[0]);
}

export function fractionFromPeriod(s) {
  return (Math.log(s) - Math.log(PERIOD_MIN_S)) / (Math.log(PERIOD_MAX_S) - Math.log(PERIOD_MIN_S));
}

export function stepPeriod(s, dir) {
  const i = NICE.indexOf(s);
  const j = Math.min(NICE.length - 1, Math.max(0, (i === -1 ? 10 : i) + dir));
  return NICE[j];
}

// ---------------------------------------------------------------------------------------------
// Lesson 6: what leaks
// ---------------------------------------------------------------------------------------------

export const PLAIN_LINES = ['CONNECT user=kitchen pass=tomato42', 'PUBLISH home/kitchen/temp 21.5'];
// Illustrative ciphertext: what TLS records look like on the wire (the bytes themselves are made up).
const CIPHER_LINES = ['17 03 03 00 4a 8f 2c d1 9e 05 b7', '3a 6e f0 51 c8 0d 94 e2 7b …'];

/** What someone watching the internet side of the router sees, with and without TLS. */
export function eavesdropperSees(tls) {
  return tls ? { readable: false, lines: CIPHER_LINES } : { readable: true, lines: PLAIN_LINES };
}

/** Which files a public repository shows, given whether secrets.h is listed in .gitignore. */
export function publishedFiles(ignored) {
  const all = ['sensor.ino', 'secrets.h', '.gitignore'];
  return ignored ? all.filter((f) => f !== 'secrets.h') : all;
}

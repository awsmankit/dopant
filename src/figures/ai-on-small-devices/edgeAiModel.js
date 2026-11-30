// Data and maths for "AI on small devices". Every figure in the chapter reads its numbers from here,
// and edgeAiModel.test.js checks them against hand-worked values.
//
// Sources (see the chapter's front matter):
// - ATmega328P: 32 KB flash, 2 KB SRAM, 16 MHz on the Uno (Microchip datasheet, Arduino Uno specs).
// - RP2040: 264 kB SRAM, dual Cortex-M0+ at 133 MHz; Pico: 2 MB flash (Raspberry Pi datasheets).
// - ESP32: 520 KB SRAM, up to 240 MHz (Espressif datasheet); ESP32-WROOM-32E-N4 module: 4 MB flash.
// - Raspberry Pi 4: 1.8 GHz Cortex-A72, 1 to 8 GB; Raspberry Pi 5: 2.4 GHz Cortex-A76, 1 to 16 GB
//   (product briefs).
// - AI HAT+: 13 TOPS (Hailo-8L) or 26 TOPS (Hailo-8) (Raspberry Pi documentation).
// - Quantization: real = (q - zero_point) × scale; int8 weights are symmetric, zero point 0,
//   q in [-127, 127] (LiteRT quantization specification).

export const KB = 1024;
export const MB = 1024 * KB;
export const GB = 1024 * MB;

// ---------------------------------------------------------------- lesson 1: where the model runs

/** What changes when the model runs on the device or in the cloud. */
export function placement(where, online) {
  const local = where === 'device';
  return {
    works: local || online,
    dataStaysHome: local,
    noNetworkWait: local,
    radioMostlyOff: local,
    sent: local ? 'nothing, or only the answer' : online ? 'every sound clip or picture' : 'nothing gets through',
  };
}

// ---------------------------------------------------------------- lesson 2: will it fit?

export const PRECISIONS = {
  float32: { label: 'float32', bytes: 4 },
  int8: { label: 'int8', bytes: 1 },
};

/** Model size in bytes = parameters × bytes per parameter. */
export function modelBytes(params, precision) {
  return params * PRECISIONS[precision].bytes;
}

// `store`: where the weights live (flash on a microcontroller, RAM on a Pi).
// `work`: fast working memory for the numbers in flight (SRAM on a microcontroller).
export const BOARDS = [
  { id: 'uno', name: 'Arduino Uno', chip: 'ATmega328P', store: 32 * KB, storeName: 'flash', work: 2 * KB, clock: 16e6 },
  { id: 'pico', name: 'Raspberry Pi Pico', chip: 'RP2040', store: 2 * MB, storeName: 'flash', work: 264 * KB, clock: 133e6 },
  { id: 'esp32', name: 'ESP32 board', chip: 'ESP32, 4 MB module', store: 4 * MB, storeName: 'flash', work: 520 * KB, clock: 240e6 },
  { id: 'pi4', name: 'Raspberry Pi 4', chip: '4 GB model', store: 4 * GB, storeName: 'RAM', work: null, clock: 1.8e9 },
  { id: 'pi5', name: 'Raspberry Pi 5', chip: '8 GB model', store: 8 * GB, storeName: 'RAM', work: null, clock: 2.4e9 },
];

export const fits = (bytes, board) => bytes <= board.store;

// The MLPerf Tiny keyword-spotting model (Banbury et al., 2021) has 38.6 thousand parameters.
export const KWS_PARAMS = 38_600;

// ---------------------------------------------------------------- lesson 3: int8

export const QMAX = 127;

/** A simple symmetric scale: the largest weight maps to ±127. */
export function scaleFor(weights) {
  return Math.max(...weights.map(Math.abs)) / QMAX;
}

export function quantize(w, scale) {
  return Math.max(-QMAX, Math.min(QMAX, Math.round(w / scale)));
}

export const dequantize = (q, scale) => q * scale;

/** Everything about one weight once it is stored as int8. */
export function int8View(w, scale) {
  const q = quantize(w, scale);
  const back = dequantize(q, scale);
  return { q, back, error: back - w };
}

// An illustrative row of weights; the last one is the one the learner drags.
export const DEMO_WEIGHTS = [-0.42, -0.18, -0.05, 0.03, 0.11, 0.27, 0.36];
export const DEMO_DRAGGED = 0.5;

// ---------------------------------------------------------------- lessons 4 and 5: counting MACs

/** A dense layer does one multiply-accumulate per weight: inputs × outputs. */
export const denseMacs = (inputs, outputs) => inputs * outputs;
/** Its parameters: one weight per input–output pair, plus one bias per output. */
export const denseParams = (inputs, outputs) => inputs * outputs + outputs;

/** Output size of a convolution with no padding and a step of 1. */
export const convOut = (size, k) => size - k + 1;

/** MACs of a convolution = out_h × out_w × out_channels × k_h × k_w × in_channels. */
export function convMacs({ outH, outW, outC, kH, kW, inC }) {
  return outH * outW * outC * kH * kW * inC;
}
/** Weights of a convolution (biases not counted): k_h × k_w × in_channels × out_channels. */
export const convWeights = ({ kH, kW, inC, outC }) => kH * kW * inC * outC;

// The chapter's two worked layers.
export const YESNO_DENSE = { inputs: 49 * 40, outputs: 4 }; // a 49 × 40 spectrogram to 4 answers
export const IMAGE_CONV = { outH: convOut(96, 3), outW: convOut(96, 3), outC: 8, kH: 3, kW: 3, inC: 1 };

// ---------------------------------------------------------------- lesson 6: MACs to time

// Rough MAC rates. Processors: one MAC per clock cycle on one core (an assumption, not a measurement).
// AI HAT+: its advertised peak, with each MAC counted as two operations.
export const TARGETS = [
  ...BOARDS.map((b) => ({ id: b.id, name: b.name, rate: b.clock, how: `${fmtHz(b.clock)} × 1 MAC per cycle` })),
  { id: 'hat13', name: 'Pi 5 + AI HAT+ (13 TOPS)', rate: 13e12 / 2, how: '13 TOPS ÷ 2 operations per MAC' },
  { id: 'hat26', name: 'Pi 5 + AI HAT+ (26 TOPS)', rate: 26e12 / 2, how: '26 TOPS ÷ 2 operations per MAC' },
];

/** Time for one inference ≈ MACs ÷ MACs per second. */
export const inferenceSeconds = (macs, rate) => macs / rate;

/** One video frame at 30 frames per second. */
export const FRAME_30FPS = 1 / 30;

// Measured person detection on ESP32 chips, time of the invoke() call (esp-tflite-micro README).
export const ESP_PERSON = [
  { chip: 'ESP32', mhz: 240, plainMs: 4084, tunedMs: 380 },
  { chip: 'ESP32-S3', mhz: 240, plainMs: 2300, tunedMs: 54 },
];

// TFLM paper, Table 2a: person detection (VWW) on a 96 MHz Arm Cortex-M4, in clock cycles.
export const TFLM_VWW_CYCLES = { reference: 18_990_800, optimized: 4_857_700, clock: 96e6 };

// ---------------------------------------------------------------- formatting

export function fmtHz(hz) {
  return hz >= 1e9 ? `${+(hz / 1e9).toFixed(1)} GHz` : `${Math.round(hz / 1e6)} MHz`;
}

export function fmtBytes(bytes) {
  if (bytes >= GB) return `${+(bytes / GB).toPrecision(3)} GB`;
  if (bytes >= MB) return `${+(bytes / MB).toPrecision(3)} MB`;
  if (bytes >= KB) return `${+(bytes / KB).toPrecision(3)} KB`;
  return `${Math.round(bytes)} bytes`;
}

export function fmtCount(n) {
  if (n >= 1e9) return `${+(n / 1e9).toPrecision(3)} billion`;
  if (n >= 1e6) return `${+(n / 1e6).toPrecision(3)} million`;
  return Math.round(n).toLocaleString('en-US');
}

export function fmtTime(s) {
  if (s >= 1) return `${+s.toPrecision(3)} s`;
  if (s >= 1e-3) return `${+(s * 1e3).toPrecision(3)} ms`;
  if (s >= 1e-6) return `${+(s * 1e6).toPrecision(3)} µs`;
  return `${+(s * 1e9).toPrecision(3)} ns`;
}

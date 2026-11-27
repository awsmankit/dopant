// Shared numbers: any figure used in more than one place (in chapter text or in a drawing) is defined
// once here, with its source, so the course cannot contradict itself.
//
// In a chapter, write {{num:key}} and it renders as the formatted value with its unit, for example
// {{num:a100.memBandwidth}} -> "1,555 GB/s". The quality gate rejects unknown keys. Figures import
// NUMBERS directly.
//
// Add a number here when a second chapter or figure needs it. Keep `source` specific (document and
// year) and `note` for anything a reader must know (preliminary, typical, maximum, test condition).

export const NUMBERS = {
  // NVIDIA A100 40 GB, architecture whitepaper (2020)
  'a100.memBandwidth': { value: 1555, unit: 'GB/s', source: 'NVIDIA A100 Tensor Core GPU Architecture whitepaper, 2020' },
  'a100.fp16Tensor': { value: 312, unit: 'TFLOPS', source: 'NVIDIA A100 whitepaper, 2020', note: 'dense, at boost clock' },
  'a100.fp32': { value: 19.5, unit: 'TFLOPS', source: 'NVIDIA A100 whitepaper, 2020' },
  'a100.sms': { value: 108, unit: '', source: 'NVIDIA A100 whitepaper, 2020' },
  'a100.boostClock': { value: 1410, unit: 'MHz', source: 'NVIDIA A100 whitepaper, 2020' },

  // NVIDIA H100 SXM, product datasheet (final values; the 2022 whitepaper's were preliminary)
  'h100.fp16TensorDense': { value: 989.5, unit: 'TFLOPS', source: 'NVIDIA H100 Tensor Core GPU datasheet', note: 'dense; the datasheet lists 1,979 with sparsity' },
  'h100.memBandwidth': { value: 3.35, unit: 'TB/s', source: 'NVIDIA H100 Tensor Core GPU datasheet', note: 'SXM version' },

  // Google TPU v1, Jouppi et al., ISCA 2017
  'tpuv1.peak': { value: 92, unit: 'TOPS', source: 'Jouppi et al., In-Datacenter Performance Analysis of a Tensor Processing Unit, ISCA 2017', note: 'INT8, counting a multiply-accumulate as two operations' },
  'tpuv1.weightBandwidth': { value: 34, unit: 'GB/s', source: 'Jouppi et al., ISCA 2017, Table 2' },
  'tpuv1.macs': { value: 65536, unit: '', source: 'Jouppi et al., ISCA 2017', note: '256 × 256 array' },
  'tpuv1.clock': { value: 700, unit: 'MHz', source: 'Jouppi et al., ISCA 2017' },

  // Red 5 mm LED used on the chapter 1 bench (Kingbright WP7113ID, rev V.14A, 2026)
  'led.vfTyp': { value: 1.9, unit: 'V', source: 'Kingbright WP7113ID datasheet', note: 'typical, at 10 mA' },
  'led.maxCurrent': { value: 30, unit: 'mA', source: 'Kingbright WP7113ID datasheet', note: 'absolute maximum DC' },

  // 2N3904 (onsemi datasheet, rev 9, 2021)
  'q2n3904.hfeMin10mA': { value: 100, unit: '', source: 'onsemi 2N3903/D datasheet, 2021', note: 'at IC = 10 mA, VCE = 1 V' },
  'q2n3904.hfeMax10mA': { value: 300, unit: '', source: 'onsemi 2N3903/D datasheet, 2021', note: 'at IC = 10 mA, VCE = 1 V' },

  // Arduino Uno R3 / ATmega328P
  'uno.clock': { value: 16, unit: 'MHz', source: 'Arduino Uno R3 documentation' },
  'uno.pinCurrentRecommended': { value: 20, unit: 'mA', source: 'Arduino Uno R3 documentation', note: 'per I/O pin, recommended' },
  'atmega328p.pinCurrentAbsMax': { value: 40, unit: 'mA', source: 'Microchip ATmega328P datasheet', note: 'per I/O pin, absolute maximum; not an operating value' },
};

export function formatNumber(key) {
  const n = NUMBERS[key];
  if (!n) return null;
  const v = Number.isInteger(n.value) ? n.value.toLocaleString('en-GB') : String(n.value);
  return n.unit ? `${v} ${n.unit}` : v;
}

export const NUMBER_TOKEN = /\{\{num:([a-z0-9.]+)\}\}/gi;

/** Replaces {{num:key}} tokens; unknown keys are left untouched (the quality gate reports them). */
export function substituteNumbers(text) {
  return text.replace(NUMBER_TOKEN, (whole, key) => formatNumber(key) ?? whole);
}

export function unknownNumberKeys(text) {
  return [...text.matchAll(NUMBER_TOKEN)].map((m) => m[1]).filter((k) => !NUMBERS[k]);
}

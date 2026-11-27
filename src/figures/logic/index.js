// Digital-logic figures: gates, combinational blocks, arithmetic, flip-flops, timing, state machines
// and FPGAs. Each group file registers the figures of one topic so they can be built independently.
// Shared drawing kit: circuitKit.jsx (gates, wires, switches, waveforms), circuitGeom.js (pins, colours,
// waveform lookups) and circuitHooks.js (playhead, width).
import { figures as core } from './registryCore.js';
import { figures as timing } from './registryTiming.js';
import { figures as seq } from './registrySeq.js';
import { figures as comb } from './registryComb.js';
import { figures as num } from './registryNum.js';
import { figures as fpga } from './registryFpga.js';

export const figures = { ...core, ...timing, ...seq, ...comb, ...num, ...fpga };

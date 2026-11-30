import { ui } from '../kit/theme.js';

// Colours and helpers shared by the datapath-alu figures.

export const HOT = ui.accent; // a wire or block in use by the current instruction
export const IDLE = '#c9b393'; // wired but ignored this cycle
export const CTRL = ui.blue; // control signals
export const STATE_FILL = '#fde3c4'; // state elements (change only at the clock edge)
export const COMB_FILL = '#fffaf0'; // combinational blocks

/** Click and keyboard (Enter / Space) handlers for an SVG element that acts as a button. */
export function act(fn) {
  return {
    onClick: fn,
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    },
  };
}

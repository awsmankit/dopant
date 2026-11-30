// Artwork of real development boards, shared by every chapter. Each entry works as the `art` prop of
// kit/BoardArt.jsx (src, width, height, origin, unitsPerMm) and adds:
//   size   the board outline in mm as the art is drawn (w across, h down), without overhanging sockets
//   parts  where the main parts sit, in mm from the board's top-left corner, measured from the art
//   pin    one general-purpose pin a figure can wire to, in the same mm
//   credit the short credit a figure's note should carry
// Sources and licences: docs/asset-credits.md. Every SVG here keeps its licence (CC-BY-SA stays CC-BY-SA).
import esp32Url from './esp32-devkitc-v4.svg?url';
import picoUrl from './pico-rpi-fritzing.svg?url';
import pico2Url from './pico2-rpi-fritzing.svg?url';
import pi4Url from './pi4-fritzing.svg?url';
import pi5Url from './pi5.svg?url';
// The Uno artwork belongs to the Uno chapter; it is listed here so board figures can use one table.
import unoUrl from '../../microcontrollers-arduino/assets/uno-r3-fritzing.svg?url';

const FRITZING_IN = 1000 / 25.4; // Fritzing parts drawn in thousandths of an inch
const POINTS = 72 / 25.4; // ...or in points

export const BOARD_ART = {
  // Fritzing "Arduino Uno (Rev3)". USB-B socket on the left, headers along the long edges.
  uno: {
    name: 'Arduino Uno R3',
    src: unoUrl, width: 212.372, height: 151.2, origin: [17.972, 0], unitsPerMm: POINTS,
    size: { w: 68.6, h: 53.3 },
    parts: {
      usb: { x: -6.3, y: 9.5, w: 15.7, h: 11.5 },
      mcu: { x: 27.8, y: 33.0, w: 37.1, h: 7.9 },
      led: { x: 24.6, y: 10.6, w: 4.8, h: 2.8 },
    },
    pin: { label: 'D13', x: 28.94, y: 2.54 }, // Fritzing connector56 (D13/SCK)
    credit: 'Uno artwork: Fritzing project, CC-BY-SA 3.0',
  },
  // Drawn by Dopant from Espressif's photo and dimensions. Micro-USB on the left, antenna past the right edge.
  esp32: {
    name: 'ESP32-DevKitC V4',
    src: esp32Url, width: 56, height: 27.94, origin: [1.6, 0], unitsPerMm: 1,
    size: { w: 48.26, h: 27.94 },
    parts: {
      usb: { x: -1.5, y: 10.4, w: 6.2, h: 7.2 },
      en: { x: 1.4, y: 4.35, w: 5.0, h: 3.1 },
      boot: { x: 1.4, y: 20.45, w: 5.0, h: 3.1 },
      led: { x: 11.75, y: 5.45, w: 1.6, h: 0.8 },
      uart: { x: 9.2, y: 11.6, w: 5.0, h: 5.0 },
      reg: { x: 16.0, y: 10.5, w: 6.6, h: 7.4 },
      module: { x: 28.8, y: 4.95, w: 25.5, h: 18.0 },
      antenna: { x: 48.4, y: 4.95, w: 5.9, h: 18.0 },
    },
    pin: { label: 'GPIO 23', x: 44.45, y: 26.67 },
    credit: 'ESP32-DevKitC drawn by Dopant from Espressif’s photo and drawing, CC BY-SA 4.0',
  },
  // Raspberry Pi's own Fritzing part. USB at the top, pins 1 to 20 down the left edge.
  pico: {
    name: 'Raspberry Pi Pico',
    src: picoUrl, width: 826.78, height: 2086.63, origin: [0, 78.5], unitsPerMm: FRITZING_IN,
    size: { w: 21, h: 51 },
    parts: {
      usb: { x: 7.0, y: -2.0, w: 7.0, h: 6.0 },
      bootsel: { x: 5.48, y: 9.59, w: 3.0, h: 4.0 },
      chip: { x: 6.98, y: 21.98, w: 7.05, h: 7.05 },
    },
    pin: { label: 'GP15', x: 1.6, y: 49.63 }, // Fritzing connector19 (pin 20)
    credit: 'Pico artwork: Raspberry Pi Ltd’s Fritzing part, free to reuse',
  },
  pico2: {
    name: 'Raspberry Pi Pico 2',
    src: pico2Url, width: 59.53, height: 150.24, origin: [0, 5.8], unitsPerMm: POINTS,
    size: { w: 21, h: 51 },
    parts: {
      usb: { x: 6.98, y: -2.05, w: 6.98, h: 6.0 },
      bootsel: { x: 5.47, y: 9.52, w: 3.0, h: 4.0 },
      chip: { x: 6.98, y: 21.94, w: 7.06, h: 7.06 },
    },
    pin: { label: 'GP15', x: 1.6, y: 49.63 },
    credit: 'Pico 2 artwork: Raspberry Pi Ltd’s Fritzing part, free to reuse',
  },
  // Fritzing "Raspberry Pi 4B". Header along the top, Ethernet and USB on the right.
  pi4: {
    name: 'Raspberry Pi 4 Model B',
    src: pi4Url, width: 3430, height: 2280.72, origin: [0, 0], unitsPerMm: FRITZING_IN,
    size: { w: 85, h: 56 },
    parts: {
      soc: { x: 20.62, y: 13.01, w: 15.61, h: 15.61 },
      ram: { x: 40.85, y: 13.03, w: 10.16, h: 15.24 },
      wireless: { x: 6.17, y: 6.8, w: 10.67, h: 12.95 },
      sd: { x: -1.5, y: 22.5, w: 12.5, h: 11.0 }, // underside; position from the mechanical drawing, approximate
      power: { x: 7.52, y: 49.92, w: 8.03, h: 6.9 },
      hdmi0: { x: 24.63, y: 49.25, w: 5.08, h: 7.5 },
      hdmi1: { x: 39.55, y: 48.98, w: 5.08, h: 7.5 },
      display: { x: 1.88, y: 17.8, w: 2.13, h: 21.34 },
      camera: { x: 46.55, y: 34.31, w: 2.13, h: 21.34 },
      header: { x: 7.1, y: 0.99, w: 50.8, h: 5.01 },
      usb: { x: 69.46, y: 21.58, w: 16.58, h: 30.48 },
      eth: { x: 65.79, y: 2.46, w: 21.05, h: 15.42 },
    },
    pin: { label: 'GPIO 17 (pin 11)', x: 21.07, y: 4.77 },
    credit: 'Pi 4 artwork: Fritzing project, CC-BY-SA 3.0',
  },
  // Drawn by Dopant from Raspberry Pi's 1:1 mechanical drawing. Ethernet moved to the bottom right.
  pi5: {
    name: 'Raspberry Pi 5',
    src: pi5Url, width: 90.4, height: 57.6, origin: [2.2, 0], unitsPerMm: 1,
    size: { w: 85, h: 56 },
    parts: {
      soc: { x: 24.6, y: 24.8, w: 17.0, h: 16.9 },
      ram: { x: 25.9, y: 12.0, w: 14.7, h: 10.0 },
      rp1: { x: 52.6, y: 15.0, w: 12.0, h: 12.0 },
      wireless: { x: 7.2, y: 7.1, w: 10.6, h: 13.1 },
      sd: { x: -1.8, y: 22.6, w: 13.0, h: 10.9 }, // underside: the card's edge shows at the left
      pcie: { x: 1.2, y: 20.6, w: 3.45, h: 10.7 },
      button: { x: -0.4, y: 35.3, w: 3.4, h: 4.6 },
      power: { x: 6.9, y: 50.0, w: 8.7, h: 7.3 },
      hdmi0: { x: 22.5, y: 49.0, w: 6.6, h: 8.1 },
      hdmi1: { x: 35.9, y: 49.0, w: 6.6, h: 8.1 },
      mipi0: { x: 47.2, y: 39.8, w: 3.0, h: 15.5 },
      mipi1: { x: 53.4, y: 39.8, w: 3.0, h: 15.5 },
      header: { x: 7.2, y: 1.0, w: 50.7, h: 5.0 },
      usb: { x: 71.0, y: 2.2, w: 16.9, h: 32.0 },
      eth: { x: 66.7, y: 37.8, w: 21.3, h: 16.0 },
    },
    pin: { label: 'GPIO 17 (pin 11)', x: 21.07, y: 4.77 },
    credit: 'Pi 5 drawn by Dopant from Raspberry Pi’s mechanical drawing',
  },
};

/** The credit line for a figure that draws these boards, e.g. boardCredits('uno', 'pi5'). */
export function boardCredits(...ids) {
  return `${[...new Set(ids.map((id) => BOARD_ART[id].credit))].join('; ')}.`;
}

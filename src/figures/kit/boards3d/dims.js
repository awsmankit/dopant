// Component dimensions for the 3D board models, in millimetres. Each entry names its source: a datasheet,
// a standard, a KiCad footprint / 3D-model generator, or a maker's mechanical drawing. Where a value is
// only typical (no single part number is known for the board), the comment says "typical"; where it is a
// guess for looks, it says "illustrative". Pure data: imported by the layouts (tested in node) and the
// 3D parts.
//
// Every part is described by its local box: w along local x, d along local z, h up from the board's
// top surface. Connectors face local -x (the side a plug goes in).

export const DIMS = {
  // KiCad Connector_PinHeader_2.54mm (generator cq_parameters, 'PinHeader_1xNN_P2.54mm_Vertical'):
  // plastic 2.5 high, square pins 0.64 wide, 6.0 above the plastic, 3.0 tail below the board.
  header: { pitch: 2.54, body: 2.5, pin: 0.64, above: 6.0, tail: 3.0 },
  // KiCad Connector_PinSocket_2.54mm: body 8.5 high, 2.54 per position. Socket hole about 1.0 square.
  socket: { pitch: 2.54, body: 8.5, hole: 1.0 },
  // USB-B receptacle, right-angle through-hole (e.g. Amphenol 61729-0010BLF): 12.0 wide, 10.9 high.
  // Length from the Uno artwork (15.7, of which 6.3 overhangs the board edge).
  usbB: { w: 15.7, d: 12.0, h: 10.9, opening: [8.45, 7.78] },
  // 2.1 mm DC barrel jack, through-hole (typical, e.g. CUI PJ-002A class): 9.0 wide, 11.0 high.
  // Length from the Uno artwork (13.6).
  dcJack: { w: 13.6, d: 9.0, h: 11.0, bore: 6.3, pin: 2.0 },
  // Micro-B receptacle (typical, e.g. Molex 105017): shell 7.5 wide, 2.5-2.9 high, about 5 deep.
  // USB 2.0 Micro-B plug face: 6.85 x 1.8.
  microUsb: { w: 5.6, d: 7.5, h: 2.65, opening: [6.9, 1.85] },
  // USB Type-C receptacle (USB Type-C spec, mid-mount shell 8.94 x 3.26); Raspberry Pi 4 drawing: Z = 3.2.
  usbC: { w: 7.35, d: 8.94, h: 3.2, opening: [8.34, 2.56] },
  // Micro HDMI (type D) receptacle. Raspberry Pi 4 drawing: Z = 3.0; width as drawn there (about 6.4).
  microHdmi: { w: 7.6, d: 6.5, h: 3.0, opening: [5.8, 2.1] },
  // 28-lead 300 mil plastic DIP (Microchip package drawing C04-070, ATmega328P-PU): D 34.67-35.18,
  // E1 6.10-7.49 (nominal 7.24), A2 3.05-3.81 (nominal 3.30), lead row spacing 7.62.
  dip28: { l: 34.9, w: 7.24, body: 3.3, rows: 7.62, pitch: 2.54, standoff: 0.5 },
  // 28-pin 0.3 in DIP socket under the chip (typical stamped-contact socket): illustrative 35.6 x 10.1,
  // 4.0 high.
  dipSocket: { l: 35.6, w: 10.1, h: 4.0 },
  // QFN bodies: ATmega16U2-MU QFN-32 5 x 5 x 1.0 max (Microchip datasheet), RP2040 QFN-56 7 x 7 x 0.9
  // (RP2040 datasheet), RP2350A QFN-60 7 x 7 x 0.85 (RP2350 datasheet), CP2102N GQFN28 5 x 5 x 0.85
  // (Silicon Labs datasheet), VL805 QFN-68 8 x 8 (VIA product brief; height typical 0.9).
  qfn: { h: 0.9 },
  // SOT-223 (JEDEC TO-261AA): body 6.5 x 3.5 x 1.6, three leads 0.7 wide at 2.3 pitch, tab 3.0 wide,
  // overall 7.0 across leads and tab.
  sot223: { l: 6.5, w: 3.5, h: 1.6, span: 7.0, pitch: 2.3, lead: 0.7, tab: 3.0 },
  // SOT-23 (JEDEC TO-236AB): body 2.9 x 1.3 x 1.0, overall 2.4 across the leads, pitch 0.95.
  sot23: { l: 2.9, w: 1.3, h: 1.0, span: 2.4, pitch: 0.95, lead: 0.4 },
  // ESP32-WROOM-32E (Espressif datasheet, "Physical Dimensions"): 18.0 x 25.5 x 3.1. Pads at 1.27 pitch,
  // 14 per long side and 10 across the end. PCB 0.8 thick and the shield outline are illustrative
  // (shield traced from Espressif's photo in the DevKitC art).
  module: { l: 25.5, w: 18.0, h: 3.1, pcb: 0.8, pitch: 1.27 },
  // Murata CSTCE16M0V53-R0 ceramic resonator (Uno Y2): 3.2 x 1.3 x 0.9 (max 1.0).
  resonator: { l: 3.2, w: 1.3, h: 0.9 },
  // Abracon ABM8-272-T3 12 MHz crystal (Pico): 3.2 x 2.5 x 0.8.
  crystal: { l: 3.2, w: 2.5, h: 0.8 },
  // Aluminium electrolytic, SMD, Panasonic FK case D (Uno 47 uF): can 6.3 diameter, 5.8 high, base 6.6.
  elcap: { d: 6.3, h: 5.8, base: 6.6 },
  // EIA chip sizes (resistor / capacitor bodies): 0402 1.0 x 0.5, 0603 1.6 x 0.8, 0805 2.0 x 1.25.
  // Heights typical: resistors 0.35 / 0.45 / 0.5; ceramic capacitors up to the body width.
  chip: { '0402': [1.0, 0.5, 0.35], '0603': [1.6, 0.8, 0.45], '0805': [2.0, 1.25, 0.6] },
  // Chip LEDs (typical, e.g. Lite-On LTST-C171 0805: 2.0 x 1.25 x 0.8; LTST-C191 0603: 1.6 x 0.8 x 0.55).
  led: { '0805': [2.0, 1.25, 0.8], '0603': [1.6, 0.8, 0.55] },
  // 6 x 6 mm SMD tactile switch (C&K PTS645 SMT class): body 6.0 x 6.0 x 3.45, round actuator 3.5
  // across to 4.3. Uno R3 reset.
  tact6: { w: 6.0, d: 6.0, h: 3.45, cap: 3.5, top: 4.3 },
  // C&K PTS810 SMD tactile switch, 4.2 x 3.2 x 2.5 (DevKitC EN and BOOT; size matches Espressif's photo).
  tact4: { w: 4.2, d: 3.2, h: 1.6, cap: 1.6, top: 2.5 },
  // Pico BOOTSEL: footprint from Raspberry Pi's Fritzing part (3.0 x 3.8); height illustrative 1.6.
  bootsel: { w: 3.0, d: 3.8, h: 1.0, top: 1.6 },
  // Raspberry Pi 4 mechanical drawing heights: Ethernet Z = 13.5, USB Z = 16.0, 40-pin header Z = 8.5,
  // processor Z = 2.4, display and camera connectors Z = 5.5, A/V jack Z = 6.0. Footprints as drawn
  // there (Ethernet 21.3 deep, 15.5 wide; USB 17.7 deep, 13.3 wide per stack; 3 mm overhang).
  rj45: { w: 21.3, d: 15.9, h: 13.5 },
  usbA2: { w: 17.7, d: 13.3, h: 16.0 },
  avJack: { w: 12.0, d: 6.0, h: 6.0, barrel: 2.5 },
  ffc15: { l: 22.0, w: 3.6, h: 5.5 },
  // Raspberry Pi 5: 22-way 0.5 mm MIPI and 16-way 0.5 mm PCIe FFC connectors, footprints from the
  // mechanical drawing (about 15.5 x 3.0 and 10.7 x 3.45); height illustrative 1.6.
  ffc22: { l: 15.5, w: 3.0, h: 1.6 },
  // JST SH 1.0 mm side-entry header (SMxxB-SRSS-TB): width (n - 1) + 3.0, depth 4.25, height 2.95.
  jstSh: { pitch: 1.0, d: 4.25, h: 2.95 },
  // Lidded processors: Raspberry Pi 4 drawing gives Z = 2.4 for the BCM2711; the BCM2712 is taken the same.
  soc: { h: 2.4, substrate: 1.0 },
  // LPDDR4 / LPDDR4X FBGA: 1.0 high max (JEDEC MO-311 class, typical). RP1: height illustrative 1.0.
  fbga: { h: 1.0 },
  // Wireless module shield cans on the Pi 4 and Pi 5: outline from the drawings, height illustrative 1.3.
  can: { h: 1.3 },
  // microSD push-push socket on the underside (typical, e.g. Molex 502570): shell about 11.5 x 1.4 high.
  // The card itself: 11.0 x 15.0 x 1.0 (SD Association microSD spec).
  microSd: { shell: 1.4, card: [11.0, 15.0, 1.0] },
  // Pi 5 power button: footprint from the mechanical drawing (3.4 x 4.6); height illustrative 2.2.
  sideButton: { h: 2.2 },
  // SMD power inductors (typical): 1.0-1.2 high.
  inductor: { h: 1.2 },
};

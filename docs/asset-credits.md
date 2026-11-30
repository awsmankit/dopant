# Asset credits

Third-party artwork used in Dopant, with its source, licence and what we changed. Add an entry for every
asset copied into the repository. Assets under CC-BY-SA stay under CC-BY-SA, including our changes.

## Arduino Uno (Rev3) board artwork

- **File:** `src/figures/microcontrollers-arduino/assets/uno-r3-fritzing.svg`
- **Used by:** figure `uno-board-explorer` (chapter `microcontrollers-arduino`), credited in its note.
- **Source:** Fritzing parts library, breadboard view of the part "Arduino Uno (Rev3)"
  (`core/arduino_Uno_Rev3(fix).fzp`, which points at this image):
  https://github.com/fritzing/fritzing-parts/blob/52c90082758e535ca413eea074a80712000e0f1c/svg/core/breadboard/arduino_Uno_Rev3_breadboard.svg
- **Commit:** `52c90082758e535ca413eea074a80712000e0f1c` (2021-06-24, the last change to the file;
  identical at `develop` head `27535f2fd02097be9bed229b75aa8e9be282a4a0`, fetched 2026-11-30).
- **Licence:** Creative Commons Attribution-ShareAlike 3.0 Unported (CC-BY-SA 3.0),
  https://creativecommons.org/licenses/by-sa/3.0/, per the repository's `LICENSE.txt` ("All graphics and
  documentation of Fritzing are licensed under CC-BY-SA 3.0").
- **Credit shown:** "Board artwork: Fritzing project, CC-BY-SA 3.0" in the figure's note.
- **Changes:** optimised with svgo 3 (multipass, 3 decimals; Fritzing `gorn`/`id` attributes, titles and
  editor metadata removed; 333 KB to 59 KB, 11.5 KB gzipped); the root element simplified to a 212.372 ×
  151.2 viewBox; the `OCRA` font given the fallbacks `'OCR A Std', 'OCR A Extended', monospace` (browsers
  do not have OCRA, and fell back to a serif face); a comment with source and licence added. The shapes
  are unchanged.
- **Drawn on top by Dopant (in `UnoBoardExplorer.jsx`, not in the file):** the 16 MHz ceramic resonator
  (Y2), the LP2985 3.3 V regulator (U2), and the ATmega328P's legs, pin-1 notch and marking, which the
  artwork leaves out. Their positions come from Arduino's board file `UNO-TH_Rev3e.brd` in the A000066
  CAD files (https://docs.arduino.cc/hardware/uno-rev3/), used only as a reference for positions.
- **Trademarks:** the Arduino name and logo appear as they do on the real board (nominative use).

## AMD Fiji GPU die photo (die-top texture)

- **File:** `src/figures/hardware3d/fiji-die-top.webp`
- **Used by:** figure `package-cross-section` (chapter `advanced-packaging-chiplets`), as the colour map
  of the processor die's top face, credited in its note. For look only: it is not the modelled chip's
  layout, and in a real flip-chip package this face points down.
- **Source:** Wikimedia Commons,
  https://commons.wikimedia.org/wiki/File:AMD@28nm@GCN_3th_gen@Fiji@Radeon_R9_Nano@SPMRC_REA0356A-1539_215-0862120_Stack-DSC00835-DSC00852_-_ZS-retouched_(29575201691).jpg
  (transferred from Flickr, https://www.flickr.com/photos/130561288@N04/29575201691/; licence confirmed by
  FlickreviewR 2 on 2018-01-29). Fetched 2026-11-30.
- **Author:** Fritzchens Fritz.
- **Licence:** Creative Commons CC0 1.0 Universal Public Domain Dedication,
  https://creativecommons.org/publicdomain/zero/1.0/ (no attribution required; credited anyway).
- **Changes:** 2000 px copy cropped by 8 px on each side, rotated 90°, colour saturation reduced to
  72 %, resized to 768 × 848 px and saved as WebP quality 65 (188 KB).

## Landing page "Zoom in" story: graphics card, GPU package, die, FinFET render

- **Files:** `src/landing/assets/zoom-board-gtx780.webp`, `zoom-package-vega10.webp`,
  `zoom-die-vega10.webp`, `zoom-finfet-render.webp`.
- **Used by:** the landing page's zoom story (`src/landing/ZoomStory.jsx`) and, through its exports, the
  figure `chip-zoom`. Credited under the stage: "Photos: NVIDIA (CC BY 2.0), Fritzchens Fritz (CC0)".
  The board and the package/die are two different GPUs; the stage note says so.
- **Graphics card (`zoom-board-gtx780.webp`, 108 KB):** NVIDIA GeForce GTX 780 board, heatsink removed.
  Wikimedia Commons, https://commons.wikimedia.org/wiki/File:NVIDIA_GeForce_GTX_780_PCB-Front.jpg, from
  NVIDIA's Flickr account (GBPublic_PR), https://www.flickr.com/photos/83620044@N06/8800935020
  (photographer Raymond Yuen, copyright NVIDIA Corporation). **Licence:** Creative Commons Attribution 2.0
  Generic (CC BY 2.0), https://creativecommons.org/licenses/by/2.0/. Fetched 2026-11-30. **Changes:**
  1920 px copy; white background removed (flood fill from the edges), cropped to the board, a soft shadow
  added, resized to 1100 × 524 px, WebP quality 78.
- **GPU package (`zoom-package-vega10.webp`, 72 KB):** AMD Vega 10 (Radeon RX Vega 64 engineering
  sample) package top: the die beside two HBM2 stacks on a silicon interposer. Wikimedia Commons,
  https://commons.wikimedia.org/wiki/File:AMD@14nm@GCN_5th_gen@Vega10@Radeon_RX_Vega_64@ES-Sample@_DSC01120.jpg
  (from https://www.flickr.com/photos/130561288@N04/39427642975/; FlickreviewR 2 confirmed CC0 on
  2024-03-01). **Author:** Fritzchens Fritz. **Licence:** CC0 1.0,
  https://creativecommons.org/publicdomain/zero/1.0/. Fetched 2026-11-30. **Changes:** 1920 px copy
  cropped to a square, resized to 1000 × 1000 px, WebP quality 74.
- **Die (`zoom-die-vega10.webp`, 181 KB):** the same Vega 10 die etched to the polysilicon layer,
  26.10 × 19.53 mm. Wikimedia Commons,
  https://commons.wikimedia.org/wiki/File:AMD@14nm@GCN_5th_gen@Vega10@Radeon_RX_Vega_64@ES-Sample@_DSCx6_polysilicon_microscope_stitched@5x.jpg
  (from https://www.flickr.com/photos/130561288@N04/40482186211/; FlickreviewR 2 confirmed CC0 on
  2020-11-06). **Author:** Fritzchens Fritz. **Licence:** CC0 1.0. Fetched 2026-11-30. **Changes:** 1920 px
  copy resized to 1000 × 748 px, 0.5 px blur, WebP quality 55.
- **FinFET array (`zoom-finfet-render.webp`, 31 KB):** made for Dopant. A three.js still with the
  materials of `src/figures/silicon3d/realismSiliconKit.js` and the studio light of
  `src/figures/hardware3d/realism.jsx`: fins 6 nm × 40 nm (the transistor-scaling chapter's sizes), gates
  50 nm apart; fin pitch (30 nm) and gate length (16 nm) are typical values, not a foundry's. 900 × 900 px,
  WebP quality 78.

## Development boards (shared: `src/figures/kit/boards/`)

Used through `src/figures/kit/boards/index.js` by figures in the chapters `choosing-a-board`,
`raspberry-pi-linux`, `esp32-connected-devices` and `ai-on-small-devices`; each figure credits the boards it
draws in its note. All fetched 2026-11-30.

### Raspberry Pi 4 Model B artwork

- **File:** `src/figures/kit/boards/pi4-fritzing.svg` (54 KB, 11 KB gzipped)
- **Source:** Fritzing parts library, breadboard view of the part "Raspberry Pi 4B"
  (`core/raspberry-pi-4B_1.fzp`; author Anudit Nagar, modified for 4B by vanepp, updated by arnab.blue):
  https://github.com/fritzing/fritzing-parts/blob/dee00e9113553a3d16c4aa6b471d1c748866a38d/svg/core/breadboard/raspberry-pi-4B_1_breadboard.svg
- **Licence:** CC-BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/), per the repository's
  `LICENSE.txt` ("All graphics and documentation of Fritzing are licensed under CC-BY-SA 3.0").
- **Changes:** optimised with svgo 3 (163 KB to 54 KB; Fritzing attributes and editor metadata removed); the
  `OCRA` and `Droid Sans` fonts given fallbacks; a comment with source and licence added. Shapes unchanged.

### Raspberry Pi Pico and Pico 2 artwork

- **Files:** `src/figures/kit/boards/pico-rpi-fritzing.svg` (52 KB, 9 KB gzipped),
  `src/figures/kit/boards/pico2-rpi-fritzing.svg` (27 KB, 6 KB gzipped)
- **Source:** Raspberry Pi Ltd's official Fritzing parts (authors Alasdair Allan, Jack Wills, James Hughes;
  modified by vanepp), breadboard view: https://datasheets.raspberrypi.com/pico/Pico-R3-Fritzing.fzpz and
  https://pip.raspberrypi.com/documents/RP-008300-DS (Pico-2-Fritzing-20240708).
- **Licence:** Raspberry Pi's Pico documentation lists the Fritzing parts among the design files that "are
  openly available with no limitations", and "Raspberry Pi grants permission to use, copy, modify, and
  distribute the following designs for any purpose"
  (https://www.raspberrypi.com/documentation/microcontrollers/pico-series.html). The same terms are in
  `LICENSE.txt` of the Pico design files (RPi-Pico-R3-PUBLIC-20200119.zip).
- **Changes:** optimised with svgo 3 (114 KB to 52 KB and 42 KB to 27 KB); fonts given fallbacks; a comment
  added. Shapes unchanged.

### ESP32-DevKitC V4 drawing

- **File:** `src/figures/kit/boards/esp32-devkitc-v4.svg` (25 KB, 3 KB gzipped)
- **Made by Dopant** in the style of the Fritzing parts: no open artwork of this board was found (the
  Fritzing core library has none; the community parts carry no licence). Board size (48.26 × 27.94 mm,
  antenna 6.04 mm past the edge) from Espressif's DevKitC V4 dimensions drawing; every part's position
  traced from Espressif's top-view photo `docs/_static/esp32-devkitc/esp32-devkitc-v4-functional-overview.png`
  in https://github.com/espressif/esp-dev-kits (documentation licensed CC BY-SA 4.0). The code on the
  module's shield is a pattern, not a real code.
- **Licence:** CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), as a work based on
  Espressif's photo. Credit: Espressif Systems, esp-dev-kits documentation.

### Raspberry Pi 5 drawing

- **File:** `src/figures/kit/boards/pi5.svg` (14 KB, 3 KB gzipped)
- **Made by Dopant** in the style of the Fritzing Raspberry Pi 4B part: there is no Fritzing core part for
  the Pi 5. Board outline, holes and every drawn component's outline and position come from Raspberry Pi
  Ltd's 1:1 mechanical drawing (https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-mechanical-drawing.pdf),
  used as a dimensional reference only. Colours follow the Fritzing Pi 4B part; silkscreen text placement
  is illustrative.
- **Trademarks:** Raspberry Pi, Arduino and Espressif names appear as on the real boards (nominative use).

## Breadboard-level parts (shared kit)

- **Files:** in `src/figures/kit/parts/`: `breadboard-half.svg` (19.0 KB), `resistor.svg` (2.5 KB),
  `led-5mm-red.svg` (3.3 KB), `pushbutton.svg` (2.3 KB), `pushbutton-pressed.svg` (2.3 KB),
  `slide-switch-left.svg` (1.6 KB), `slide-switch-right.svg` (1.5 KB), `battery-9v.svg` (10.8 KB),
  `battery-4xaa.svg` (4.4 KB), `tt-gear-motor.svg` (6.3 KB), `tb6612fng-breakout.svg` (9.5 KB),
  `servo-9g-top.svg` (26.7 KB). Sizes and pin positions in `index.js`.
- **Used by:** the chapter 1 bench (`src/bench/`, chapter `voltage-current-resistance`) and the figures
  `button-pullup-wiring`, `led-pin-current` (chapter `microcontrollers-arduino`), `line-follower-parts`,
  `line-follower-wiring` (chapter `project-line-follower`), `motor-pwm-speed`, `servo-pulse-angle` (chapter
  `motors-and-drivers`), credited in each note (the bench credits it under the board).
- **Source:** Fritzing parts library, breadboard views, at commit
  `27535f2fd02097be9bed229b75aa8e9be282a4a0` (`develop`, fetched 2026-11-30), under
  https://github.com/fritzing/fritzing-parts/blob/27535f2fd02097be9bed229b75aa8e9be282a4a0/svg/ :
  `core/breadboard/Half_breadboard56a.svg` ("Half breadboard"), `core/breadboard/resistor_220.svg`
  ("220 Ω Resistor"), `core/breadboard/LED-5mm-red-leg.svg` ("Red LED - 5mm"),
  `core/breadboard/basic_pbutton.svg` and `basic_pbutton_pressed.svg` ("Pushbutton"),
  `core/breadboard/basic_toggle_switch.svg` and `basic_toggle_switch_pressed.svg` ("Toggle Switch"),
  `core/breadboard/Battery_block_9V85_leg.svg` ("Battery block 9V"),
  `contrib/breadboard/4xAA_Switchable_Battery_Pack_w_JST_conne__breadboard__ccb01dc6970cf2e65ead1a93d392c07a_A4.svg`
  ("4xAA Switchable Battery Pack w/JST connector"), `core/breadboard/gear-motor_2_breadboard.svg`
  ("gear-motor"), `core/breadboard/TB6612FNG Breakout v11.svg` ("Motor Driver 1A Dual TB6612FNG"),
  `core/breadboard/Dagu_DGServo_9g_Top_view_breadboard.svg` ("Dagu DGServo 9g (Top view)").
- **Licence:** Creative Commons Attribution-ShareAlike 3.0 Unported (CC-BY-SA 3.0),
  https://creativecommons.org/licenses/by-sa/3.0/, per the repository's `LICENSE.txt` ("All graphics and
  documentation of Fritzing are licensed under CC-BY-SA 3.0").
- **Credit shown:** "Part artwork: Fritzing project, CC-BY-SA 3.0." in the figures' notes.
- **Changes:** optimised with svgo 3 (multipass, 3 decimals); Fritzing ids, invisible connector markers
  and editor metadata removed; in the breadboard, the 400 identical holes rewritten as `<use>` copies of
  one hole at the same positions (110 KB to 19 KB); in the resistor, the band ids renamed `band1`–`band4`
  so Dopant can repaint them for each value; `Droid Sans` and `OCRA` fonts given fallbacks; a comment with
  source and licence added. The shapes are unchanged.
- **Drawn by Dopant (no open artwork found), not in these files:** the jumper wires, component legs,
  meter probes, USB charger, bench power supply and the meter's input jacks (`src/bench/`,
  `kit/parts/Part.jsx`); the TCRT5000 sensor bar (housing and lens spacing from Vishay's TCRT5000
  datasheet), robot wheels, ball caster and acrylic plate (`kit/parts/drawn.jsx`, `PwmSpeed.jsx`).

## 3D development boards (shared: `src/figures/kit/boards3d/`)

- **Used by:** figures `uno-board-explorer`, `board-lineup-to-scale` and `pi-board-explorer` (3D view; their
  2D drawings remain the fallback). Built in code by Dopant; no third-party 3D models are copied.
- **Printed tops:** each board's top surface is its 2D artwork from `src/figures/kit/boards/` (and the Uno
  artwork above), drawn into a canvas in the browser, with the drawings of parts that are modelled in 3D
  painted over in the mask colour, the Fritzing green of the Pi 4 / Pi 5 art shifted to a darker green, and
  small crops of the artwork used as the tops of chips and the ESP32 module's shield. These are changes to
  that artwork and keep its licence: Fritzing art CC-BY-SA 3.0, the ESP32-DevKitC drawing CC BY-SA 4.0,
  Raspberry Pi's Pico parts under Raspberry Pi's terms. Each figure's note carries the credits.
- **Dimensions** (cited per value in `kit/boards3d/dims.js` and `layouts.js`), fetched 2026-11-30:
  Raspberry Pi 4 Model B mechanical drawing (https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-mechanical-drawing.pdf:
  connector centres, heights Z = 2.4 / 3.0 / 3.2 / 5.5 / 6.0 / 8.5 / 13.5 / 16.0 mm, 3 mm corner radius);
  Raspberry Pi 5 mechanical drawing (https://datasheets.raspberrypi.com/rpi5/raspberry-pi-5-mechanical-drawing.pdf);
  Raspberry Pi Pico datasheet (51 × 21 × 1.0 mm board, 2.1 mm holes 11.4 × 47 mm apart); Espressif
  ESP32-DevKitC V4 dimensions drawing and ESP32-WROOM-32E datasheet (18.0 × 25.5 × 3.1 mm); Arduino's
  UNO-TH_Rev3e.brd (A000066 CAD files, https://docs.arduino.cc/hardware/uno-rev3/); KiCad footprint and
  3D-model generator parameters for 2.54 mm pin headers and sockets (https://gitlab.com/kicad/libraries);
  Microchip 28-lead SPDIP package drawing C04-070; JEDEC TO-261AA (SOT-223) and TO-236 (SOT-23); Murata
  CSTCE16M0V53-R0, Abracon ABM8-272, Panasonic FK case D, C&K PTS645 and PTS810, JST SH (SMxxB-SRSS-TB)
  datasheets; the USB Type-C specification. Values marked "typical" or "illustrative" there are not from a
  specific part's drawing.

## Landing page 3D zoom: AMD Vega 10 card, package, die and transistors

- **Files:** `src/landing/zoom3d/` (code only). The only image it loads is the CC0 Vega 10 die photo above
  (`src/landing/assets/zoom-die-vega10.webp`, Fritzchens Fritz), used as the die's top face; every other
  surface (board, solder mask, traces, silkscreen, substrate, memory stacks, connectors, bracket) is drawn
  in code. The photo version above remains the fallback.
- **Used by:** the landing page's zoom story (`src/landing/ZoomStory.jsx`), credited under the stage:
  "Die photo: Fritzchens Fritz (CC0). Board layout approximate."
- **References used for sizes and positions only (nothing copied or traced):** AMD, M. Mantor, "Vega10",
  Hot Chips 29 (2017) (die 19 × 25.6 mm, 486 mm², 12.5 billion transistors, package 47.5 × 47.5 mm,
  3.42 mm high); SK hynix, K. Tran, "The Era of High Bandwidth Memory", Hot Chips 28 (2016) (HBM2
  7.75 × 11.87 × 0.72 mm); AMD Radeon Vega Frontier Edition specifications (267 mm, two 8-pin, 3 × DP 1.4
  + HDMI 2.0); Tom's Hardware and Guru3D RX Vega 64 board analyses (Aug 2017: power-stage layout,
  190 nH chokes, IR35217); GamersNexus Vega FE tear-down (64 × 64 mm mounting holes); PCI Express CEM
  specification (card height, edge contacts); WikiChip Fuse, "VLSI 2018: GlobalFoundries 12LP" (14LPP fin
  pitch 48 nm, poly pitch 84 nm, 9-track 576 nm cells); Wikipedia "14 nm process" (fin 8 nm wide, about
  38 nm tall); the CC0 package photo above (interposer size, capacitor rings). Full citations, and which
  values are illustrative, are in `src/landing/zoom3d/vega10.js`.

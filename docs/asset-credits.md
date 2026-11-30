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

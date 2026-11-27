# Building live figures

You are turning "drawing planned" placeholders in Dopant's chapters into live, interactive
figures: 3D models a learner can rotate, pull apart and cut open, and 2D diagrams they can drive. The
reader is an AI engineer learning hardware from scratch. The bar is: **a learner should understand the
idea faster by playing with your figure than by reading the paragraph next to it, and nothing in it
may be wrong.**

## Read first

1. This guide, fully.
2. The reference 2D figure: `src/figures/reference/` (component, tested model, registry entry). Open
   `http://localhost:5199/#/figure/divider-loading-plot` in the screenshot tool to see it.
3. The kit: `src/figures/kit/` — `FigureFrame.jsx` (note the `hint` prop), `drag.jsx`, `controls.jsx`,
   `hooks.js`, `scales.js`, `theme.js`, and for 3D `three.jsx` (`Stage3D`, `Label3D`, `useDamped`,
   `Draggable3D`).
4. A richer 3D example: `src/three/ChipPackageScene.jsx` (explode slider, selection, instanced balls,
   procedural textures).
5. For any 3D work, the three.js skills in `.claude/skills/`: at least
   `threejs-react-three-fiber/SKILL.md`, then `threejs-materials`, `threejs-lighting`,
   `threejs-geometry`, `threejs-interaction`, `threejs-performance` as needed. They target the exact
   versions installed here (three r187, @react-three/fiber 9.8, drei 10.7) and list outdated patterns
   to avoid. Follow them over your memory.
6. For each figure you build: the chapter section around its ` ```figure ` block in
   `src/content/<chapter>.md` (the `what` and `teaches` fields are the spec, and the surrounding text
   gives the numbers).

## Files you own

Only `src/figures/<your-folder>/`. Inside it:

- `index.js` registering your figures (see the reference). The id **must** equal the figure block's id,
  and `chapter` must be the chapter that contains it. `npm test` checks this.
- One `PascalCase.jsx` component per figure (default export, receives `{ spec }`, the parsed figure
  block, which you may ignore).
- Model modules (`camelCase.js`) for any maths, data or simulation, with `*.test.js` tests
  (node:test). Components do no arithmetic that a learner will read; they call the model.

Do not edit anything else: not the kit, not chapters, not CSS files, not package.json. If you need a
kit change or find an error in a chapter, say so in your report. Put figure-specific styles inline or
in SVG attributes; you may use the existing `fk-*` classes. No new npm packages: you have react, three,
@react-three/fiber, @react-three/drei, and the simulators in `src/sim/` (`dc.js` circuit solver,
`logic.js` gate-level simulator, `ledCircuit.js`). Use those simulators instead of re-deriving circuits.

## The core rule: touch the drawing itself

The learner moves the **parts of the drawing directly**, not sliders beside it. This is the most
important requirement in this guide.

- **2D:** drag the resistor's value along its axis, drag a wire's probe point, drag a waveform's edge,
  drag a node voltage, drag the operating point along a curve, click a gate input to toggle it, drag a
  block in a pipeline. Use `DragHandle` (a draggable point with keyboard support) or `useSvgDrag`
  (makes any SVG element draggable) from `src/figures/kit/drag.jsx`. The reference figure shows the
  pattern: the learner drags the dot along the curve.
- **3D:** drag a layer up to pull a package apart, drag the gate's voltage terminal up and down, drag
  a tile across a systolic array, lift the lid off with the mouse. Use `Draggable3D` from
  `src/figures/kit/three.jsx`; it pauses orbiting while dragging. Click to select parts.
- **Sliders are a last resort**, only for a quantity that has no natural place in the drawing (a
  temperature, a clock frequency). Even then, prefer a draggable knob or gauge drawn in the figure.
- Every draggable part must look grabbable (handle, halo, grab cursor) and say what it does in the
  `hint` prop of FigureFrame, written as one plain instruction: "Drag the gate terminal up and watch
  the channel form."
- Keyboard: `DragHandle` is already a focusable slider (pass `onStep` for arrow keys). For 3D, provide
  buttons or a list that perform the same changes.

## Practical, diagram-first, plain language

The course is moving to diagram-based learning: the figure teaches, the text supports. So:

- The figure must work **without reading the chapter**. The `hint` says what to do; on-figure labels
  and live read-outs say what is happening; the caption states the takeaway in one or two plain
  sentences.
- Plain words. No jargon without an on-figure label that explains it. Short labels.
- Show the practical consequence: what you would measure on a bench, what breaks, what a designer
  would choose, with real units.

## What "amazing" means here

- **One clear aha per figure.** Decide, before coding, the single thing the learner should discover by
  interacting ("the output only stops sagging once the load is ten times R2"). Every interaction serves it.
- **Immediate feedback.** Results update while dragging, not on release.
- **3D where the subject is physical**: transistors, metal stacks, packages, boards, HBM stacks, wafers,
  systolic arrays as physical grids of units. Use:
  - plausible materials from `theme.materials` and the shared lighting from `Stage3D`;
  - an exploded view or a cutaway/section (clipping planes) so the inside is visible;
  - hover highlight and click-to-select, with a short `Label3D` and a detail panel in the frame;
  - camera preset buttons (for example "Perspective", "Side section", "Top") as an alternative to
    dragging the view;
  - at most one short intro motion on mount, skipped under reduced motion.
- **2D where the subject is abstract**: schematics, waveforms, timing, plots, state machines,
  datapaths. Crisp SVG, the theme's colours, and animated transitions for state changes.
- **Step-throughs** (`useStepper` + `StepControls`) for anything that happens in sequence: a systolic
  wavefront, a pipeline, a cache lookup, a protocol frame, a SAR conversion. Each step gets a caption,
  and where possible the learner can also click the drawing to advance or to inject an event.
- **Consistent visual language.** Colours from `theme.js` (`signal.high` and `signal.low` for logic
  levels everywhere, `ui.accent` for "look here" and for draggable things). Labels in sentence case,
  units with a space (10 kΩ, 3.3 V).

## Accuracy rules

1. The figure uses **the same numbers as the chapter text**. Read the text; if the figure has its own
   numbers, they come from the chapter or from a computation in your model module, tested against
   the chapter's printed values (see `dividerModel.test.js`).
2. Simulated behaviour comes from the project's simulators or from a model you test against
   hand-computed cases. Never fake a curve with a shape that merely looks right.
3. If proportions are exaggerated or geometry is simplified (almost always true in 3D), say so with
   FigureFrame's `illustrative` prop. Never present an invented shape as a specific real product's
   layout; name real products only where the chapter does, with the same source.
4. If the spec in the chapter is wrong or impossible, build the correct thing and say so in your report.

## Quality floor (every figure)

- Works at 1440 px and at 390 px wide. Controls wrap; 3D stages keep an aspect ratio
  (`aspect="4 / 3"` or similar on FigureFrame) and remain usable by touch.
- Everything is operable by keyboard. A 3D selection must also be reachable from buttons or a list.
- `description` on FigureFrame conveys the figure's content in words, including the current state's key
  numbers.
- Reduced motion respected (`useReducedMotion`, `useDamped` and `useStepper` handle it).
- Performance: render on demand (Stage3D does this; call `invalidate()` after imperative changes),
  instance repeated geometry, keep each scene well under about 200k triangles, never `setState`
  inside `useFrame`, dispose textures you create.
- No console errors or warnings from your code.

## Process, per figure

1. Read the chapter section and the spec. Write down the aha, the interactions, and the numbers.
2. Build the model (and its test), then the component, then register it.
3. Look at it. The dev server is running at http://localhost:5199. Use the screenshot tool, which
   launches its own private browser (do **not** use any shared browser tool):

   ```
   node scripts/shot.mjs "#/figure/<id>" /tmp/<your-folder>-<id>-desk.png --wait 3000
   node scripts/shot.mjs "#/figure/<id>" /tmp/<your-folder>-<id>-mobile.png --width 390 --height 844 --wait 3000 --full
   node scripts/shot.mjs "#/figure/<id>" /tmp/x.png --click "button:has-text('Pull apart')" --drag 900,500,700,420
   ```

   Read the PNGs. It exits with status 1 and prints any console errors. Also check the figure inside
   its chapter (`#/chapter/<chapter-id>`).
4. Critique it as a demanding designer and a skeptical hardware engineer: is the aha obvious within
   five seconds? Is anything cluttered, mislabelled, overlapping or wrong? Fix, and look again.
   At least one improvement pass per figure.
5. Run `npm test`, `npm run build` and `npx oxlint src/figures/<your-folder>`. All must pass.

Work through your list in the given priority order. Finish fewer figures to a high standard rather
than many to a low one.

## Final report (under 300 words)

Figures built (id, 2D or 3D, what the learner drags, one-line aha), figures skipped and why, chapter text you think is wrong,
kit changes you would like, and anything an expert should double-check.

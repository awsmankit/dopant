# Dopant

Learn hardware by experimenting, from a single LED to CPUs, GPUs and AI accelerators.

Each chapter is a set of short steps. Each step follows the same pattern: predict, try it on a
simulated bench, see why, then solve a challenge that the simulation checks.

## Run it

```sh
npm install
npm run dev      # local dev server
npm test         # physics and bench tests (node:test, no extra dependencies)
npm run build
npm run check:content        # quality gate for text chapters (add slugs to check only those)
npm run figures              # rebuild docs/figure-worklist.md from the drawing placeholders
```

## Layout

| Path | What it is |
|---|---|
| `src/sim/` | Simulation engines, pure functions with tests: `ledCircuit.js` (chapter 1), `dc.js` (general DC circuits: resistors, diodes, transistors) and `logic.js` (gate-level digital logic with timing). Every number the UI shows comes from here. |
| `src/bench/` | The workbench: breadboard SVG, multimeter, controls, bench state reducer. |
| `src/pad/` | The lesson pad: steps, predictions, tasks, lab notebook. |
| `src/chapters/` | Interactive (simulator) chapters. |
| `src/content/` | Text chapters, one Markdown file per chapter, plus the parser, renderer and quality gate (`validate.js`). |
| `docs/` | `content-guide.md` (how to write a chapter), `chapter-briefs.md` (topics every chapter must cover), `facts-research.md` (verified part data), `figure-worklist.md` (generated drawing to-do list). |
| `src/three/` | 3D scenes (React Three Fiber). Loaded lazily; layer text lives in plain data files so it also drives the keyboard-accessible list. |
| `src/trial/` | Preview pages, reachable by URL hash (e.g. `#/3d-package`). |
| `src/course/curriculum.js` | The full course plan (61 chapters in seven parts). |
| `src/course/facts.js` | Every hard number with its source, marked as datasheet, physics or modelling assumption. |
| `src/legacy/` | The first version of the site, kept as source material. Not rendered, and has known errors. |

## Accuracy rules

- Every physical number has to trace back to `src/course/facts.js` and a primary source.
- Every modelling simplification is stated to the learner in the chapter.
- New simulation behaviour needs a test in `src/sim/` or `src/bench/` before it reaches a lesson.

## 3D rules

- Use 3D where the subject is physically 3D (packages, boards, die, metal layers). Keep the bench and logic lab 2D.
- Every 3D scene needs a keyboard and screen-reader equivalent, a no-WebGL fallback, and reduced-motion support.
- Models are drawn in code or come from open-licence sources. Never invent geometry and present it as a specific real chip.
- Project skills for three.js live in `.claude/skills/` (CloudAI-X/threejs-skills, MIT).

import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { ExplorableDoc, Hot, ChipRow, StepBadge } from './ExplorableDoc.jsx';
import { useExplorer } from './explorer.js';

// [id, x, y, w, h, label]
const BLOCKS = [
  ['host', 22, 150, 92, 84, 'Host interface'],
  ['wbuf', 160, 104, 116, 50, 'Weight buffer'],
  ['abuf', 160, 222, 116, 50, 'Activation buffer'],
  ['mxu', 318, 140, 118, 96, 'Matrix unit'],
  ['acc', 476, 158, 92, 60, 'Accumulator'],
  ['act', 600, 158, 92, 60, 'Activation unit'],
  ['ctrl', 318, 300, 118, 40, 'Control'],
];
const BY = Object.fromEntries(BLOCKS.map((b) => [b[0], b]));

const STEPS = {
  s1: {
    n: 1,
    title: '1. Title and legend first',
    body: 'What does the drawing claim to show, and which version? Here: a block diagram, revision B. The legend says thick lines carry data and thin ones carry control, so you know what a line means before you follow it.',
    lights: ['title', 'legend'],
    box: [12, 10, 700, 58],
  },
  s2: {
    n: 2,
    title: '2. Inputs and outputs',
    body: 'Find where data enters and leaves, usually at the edges. Data and commands arrive from the host on the left, results leave on the right back to the host, and RESET_n and CLK come in at the bottom.',
    lights: ['host', 'out', 'rst'],
    box: null,
  },
  s3: {
    n: 3,
    title: '3. The main flow',
    body: 'Follow the thick path and name each stage: host to the buffers, weights and activations into the matrix unit, partial sums into the accumulator, through the activation unit, and out.',
    lights: ['flow', 'host', 'wbuf', 'abuf', 'mxu', 'acc', 'act', 'out'],
    box: null,
  },
  s4: {
    n: 4,
    title: '4. The exceptions',
    body: 'Now read what is left: the thin control lines from the control block, the reset and the clock. Most bugs live here, and so does most of the cleverness.',
    lights: ['ctrl', 'ctl', 'rst'],
    box: null,
  },
};

const BLOCK_INFO = {
  host: 'Where commands and data arrive from the host computer, and where results return.',
  wbuf: 'Holds the weights waiting to enter the matrix unit.',
  abuf: 'Holds the input activations for the matrix unit.',
  mxu: 'The grid of multiply-accumulate units that does the arithmetic.',
  acc: 'Adds up partial sums from the matrix unit.',
  act: 'Applies the nonlinear function to each result.',
  ctrl: 'Sequences the other blocks. Its outputs are the thin lines.',
  title: 'The title block: name, revision, date.',
  legend: 'Says what each kind of line means.',
  out: 'Results leave the drawing here, back to the host.',
  rst: 'Reset and clock inputs: active-low RESET_n, and CLK.',
  flow: 'The main data path, drawn thick.',
  ctl: 'Control lines, drawn thin.',
};

const FLOW_D = 'M114,176 L154,135 M114,208 L154,241 M276,129 L312,164 M276,247 L312,212 M436,188 L470,188 M568,188 L594,188 M692,188 L722,188';

export default function ReadingMethodAnnotated() {
  const related = (id) => STEPS[id]?.lights ?? [];
  const ex = useExplorer({ related, initial: null, track: Object.keys(STEPS) });
  const stepIds = Object.keys(STEPS);
  const cur = stepIds.indexOf(ex.selected);

  const items = {
    ...Object.fromEntries(Object.entries(STEPS).map(([id, s]) => [id, { tag: `Step ${s.n} of 4`, tone: ui.ok, title: s.title, body: s.body }])),
    ...Object.fromEntries(Object.entries(BLOCK_INFO).map(([id, body]) => [id, { tag: 'Part of the drawing', title: BY[id]?.[5] ?? { title: 'Title block', legend: 'Legend', out: 'Output edge', rst: 'Reset and clock', flow: 'Main data path', ctl: 'Control lines' }[id], body }])),
  };
  const intro = {
    title: 'Read any drawing in four steps',
    body: 'Click the numbered circles in order, 1 to 4. Each step lights the part of the drawing it looks at. Hover any block to see what it is.',
  };

  const lit = (id) => ex.lit.has(id);
  const anyLit = ex.lit.size > 0;
  const dim = (id) => (anyLit && !lit(id) ? 0.28 : 1);
  const step = STEPS[ex.active] ?? null;


  return (
    <FigureFrame
      title="Four steps to read any drawing"
      hint="Click the numbered circles 1 to 4 on the drawing, in order, and watch which part each step reads."
      caption="Title and legend, then inputs and outputs, then the thick main flow, then the thin exceptions: control, reset and clock. The same four steps work on a schematic, a block diagram or a floorplan."
      illustrative="A made-up accelerator drawn to show the method; it is not a specific chip."
      description={`A simplified accelerator block diagram: host interface on the left, weight and activation buffers, matrix unit, accumulator, activation unit and output to the host, with a control block, RESET_n and CLK drawn as thin lines. ${step ? `Showing ${step.title}: ${step.body}` : 'No step selected.'}`}
      controls={
        <>
          <Button onClick={() => ex.select(stepIds[Math.max(0, cur - 1)])} disabled={cur <= 0}>
            Back
          </Button>
          <Button primary onClick={() => ex.select(stepIds[Math.min(3, cur + 1)])} disabled={cur >= 3}>
            {cur < 0 ? 'Start at step 1' : 'Next step'}
          </Button>
        </>
      }
    >
      <ExplorableDoc
        ex={ex}
        items={items}
        intro={intro}
        scrollMin={540}
        minDrawing={500}
        panelWidth={250}
        below={<ChipRow ex={ex} ids={stepIds} items={items} label="Reading steps" render={(id) => STEPS[id].title} />}
      >
        <svg className="fk-svg" viewBox="0 0 730 380" role="group" aria-label="Accelerator block diagram with reading steps">
          <defs>
            <marker id="rma-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerUnits="userSpaceOnUse" markerWidth="16" markerHeight="16" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill="context-stroke" />
            </marker>
            <marker id="rma-arrow-thin" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill={ui.ink2} />
            </marker>
          </defs>
          {/* title and legend */}
          <Hot id="title">
            {() => (
              <g opacity={dim('title')}>
                <rect x="18" y="16" width="330" height="46" rx="4" fill="#fff" stroke={ui.ink} />
                <text x="28" y="36" fontSize="14" fontWeight="800" fill={ui.ink}>
                  Fig. 3 · Inference accelerator, block diagram
                </text>
                <text x="28" y="53" fontSize="11.5" fill={ui.ink2}>
                  Rev B · 2026-03-02 · not to scale
                </text>
              </g>
            )}
          </Hot>
          <Hot id="legend">
            {() => (
              <g opacity={dim('legend')}>
                <rect x="470" y="16" width="240" height="46" rx="4" fill="#fff" stroke={ui.ink} />
                <line x1="480" x2="512" y1="32" y2="32" stroke={ui.ink} strokeWidth="6" />
                <text x="518" y="36" fontSize="11.5" fill={ui.ink}>
                  data
                </text>
                <line x1="560" x2="592" y1="32" y2="32" stroke={ui.ink2} strokeWidth="1.5" />
                <text x="598" y="36" fontSize="11.5" fill={ui.ink}>
                  control
                </text>
                <line x1="480" x2="512" y1="50" y2="50" stroke={ui.ink2} strokeWidth="1.5" strokeDasharray="5 3" />
                <text x="518" y="54" fontSize="11.5" fill={ui.ink}>
                  reset, clock
                </text>
              </g>
            )}
          </Hot>

          {/* main data flow */}
          <Hot id="flow">
            {() => (
              <g opacity={dim('flow')}>
                <path d={FLOW_D} stroke="transparent" strokeWidth="18" fill="none" />
                {FLOW_D.split(' M').map((seg, i) => (
                  <path key={i} d={i ? `M${seg}` : seg} stroke={lit('flow') ? ui.accent : ui.ink} strokeWidth={lit('flow') ? 7 : 5} fill="none" markerEnd="url(#rma-arrow)" />
                ))}
              </g>
            )}
          </Hot>
          {/* control lines */}
          <Hot id="ctl">
            {() => (
              <g opacity={dim('ctl')} stroke={lit('ctl') ? ui.accent : ui.ink2} strokeWidth={lit('ctl') ? 2.5 : 1.5} fill="none">
                <path d="M318,320 L218,320 L218,272" markerEnd="url(#rma-arrow-thin)" />
                <path d="M340,300 L340,236" markerEnd="url(#rma-arrow-thin)" />
                <path d="M436,320 L522,320 L522,218" markerEnd="url(#rma-arrow-thin)" />
                <path d="M436,330 L646,330 L646,218" markerEnd="url(#rma-arrow-thin)" />
                <path d="M68,234 L68,320 L318,320" />
              </g>
            )}
          </Hot>
          <Hot id="rst">
            {() => (
              <g opacity={dim('rst')}>
                <path d="M377,374 L377,340 M410,374 L410,340" stroke={lit('rst') ? ui.accent : ui.ink2} strokeWidth={lit('rst') ? 2.5 : 1.5} strokeDasharray="5 3" fill="none" />
                <text x="372" y="372" textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink2}>
                  RESET_n
                </text>
                <text x="416" y="372" fontSize="11" fontWeight="700" fill={ui.ink2}>
                  CLK
                </text>
              </g>
            )}
          </Hot>
          <Hot id="out">
            {() => (
              <g opacity={dim('out')}>
                <text x="730" y="216" textAnchor="end" fontSize="10.5" fontWeight="700" fill={lit('out') ? ui.accent : ui.ink2}>
                  to host
                </text>
              </g>
            )}
          </Hot>
          {BLOCKS.map(([id, x, y, w, h, label]) => (
            <Hot key={id} id={id}>
              {() => (
                <g opacity={dim(id)} style={{ transition: 'opacity 200ms' }}>
                  <rect x={x} y={y} width={w} height={h} rx="6" fill={id === 'mxu' ? '#f6e7cf' : '#fff'} stroke={lit(id) ? ui.accent : ui.ink} strokeWidth={lit(id) ? 3 : 1.5} />
                  {label.split(' ').length > 1 && w < 120 ? (
                    label.split(' ').map((word, i, arr) => (
                      <text key={word} x={x + w / 2} y={y + h / 2 + 4 + (i - (arr.length - 1) / 2) * 15} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={ui.ink}>
                        {word}
                      </text>
                    ))
                  ) : (
                    <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize="12.5" fontWeight="800" fill={ui.ink}>
                      {label}
                    </text>
                  )}
                </g>
              )}
            </Hot>
          ))}

          {/* step overlays */}
          {step?.n === 1 && <rect x="10" y="8" width="708" height="62" rx="14" fill="none" stroke={ui.ok} strokeWidth="3" strokeDasharray="8 5" />}
          {step?.n === 2 && (
            <g fill="none" stroke={ui.ok} strokeWidth="3" strokeDasharray="8 5">
              <ellipse cx="68" cy="192" rx="62" ry="64" />
              <ellipse cx="700" cy="186" rx="28" ry="30" />
              <ellipse cx="394" cy="360" rx="48" ry="20" />
            </g>
          )}
          {step?.n === 4 && <rect x="56" y="232" width="610" height="148" rx="16" fill="none" stroke={ui.ok} strokeWidth="3" strokeDasharray="8 5" />}

          <StepBadge id="s1" n={STEPS.s1.n} label={STEPS.s1.title} x={358} y={40} r={15} />
          <StepBadge id="s2" n={STEPS.s2.n} label={STEPS.s2.title} x={22} y={128} r={15} />
          <StepBadge id="s3" n={STEPS.s3.n} label={STEPS.s3.title} x={300} y={92} r={15} />
          <StepBadge id="s4" n={STEPS.s4.n} label={STEPS.s4.title} x={460} y={296} r={15} />
        </svg>
      </ExplorableDoc>
    </FigureFrame>
  );
}

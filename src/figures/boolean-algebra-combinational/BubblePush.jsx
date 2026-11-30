import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { Gate, InputSwitch, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { levelColor } from '../logic/circuitGeom.js';
import { allRows, bubbleForm, evalForm, NOT } from './boolModel.js';

// Aha (De Morgan): a NAND drawn as "AND with a bubble on the output" is the same gate as "OR with
// bubbles on both inputs". Drag the bubble backwards through the gate: the bubble splits onto the
// inputs, AND becomes OR, and the output never changes.

const W = 440;
const GX = 170; // gate body box
const GY = 90;
const GW = 110;
const GH = 120;
const R = 9; // bubble radius
const Y1 = GY + GH / 3;
const Y2 = GY + (2 * GH) / 3;
const YM = GY + GH / 2;
const OUT_X = GX + GW + R; // bubble centre on the output
const IN_X = GX - R - 2; // bubble centre on the inputs (AND back)
// the curved back of the OR body at one third of its height (same quadratic as the kit's OR shape)
const OR_BACK = GX + 2 * (1 / 3) * (2 / 3) * 0.28 * GW;
const TY = 290; // table top
const RH = 26;
const H = TY + RH * 5 + 12;

const clamp = (v) => Math.max(0, Math.min(1, v));

export default function BubblePush() {
  const svgRef = useRef(null);
  const [start, setStart] = useState('NAND');
  const [pushed, setPushed] = useState(false);
  const [dragX, setDragX] = useState(null);
  const [a, setA] = useState(1);
  const [b, setB] = useState(1);

  const inBubbleX = (body) => (body === 'OR' ? OR_BACK : GX) - R - 1;
  const liveP = dragX === null ? (pushed ? 1 : 0) : clamp((OUT_X - dragX) / (OUT_X - IN_X));
  const showPushed = liveP > 0.5;
  const form = bubbleForm(start, showPushed);
  const other = bubbleForm(start, !showPushed);
  const y = evalForm(form, a, b);
  const backX = form.body === 'OR' ? OR_BACK : GX;
  const bx = inBubbleX(form.body);
  const forms = [bubbleForm(start, false), bubbleForm(start, true)];

  const handleX = dragX ?? (pushed ? bx : OUT_X);
  const settle = (p) => {
    setPushed(p);
    setDragX(null);
  };

  return (
    <FigureFrame
      title="De Morgan: push the bubble"
      kind="interactive"
      hint="Drag the orange bubble from the output back through the gate onto the inputs. Click A and B to test it."
      caption="A bubble means NOT. Pushing it through a gate splits it onto every input and swaps AND for OR (or OR for AND): (AB)′ = A′ + B′ and (A + B)′ = A′B′. The output is the same for every input pattern."
      description={`Starting gate ${start}. Now drawn as ${form.body} with the bubble on the ${form.bubbles}, which is ${form.text}. With A = ${a} and B = ${b} the output is ${y}. Both drawings give ${allRows(2)
        .map(([p, q]) => evalForm(forms[0], p, q))
        .join(', ')} for inputs 00, 01, 10, 11.`}
      controls={
        <>
          <Segmented
            label="Start from"
            value={start}
            options={[
              { value: 'NAND', label: 'NAND' },
              { value: 'NOR', label: 'NOR' },
            ]}
            onChange={(v) => {
              setStart(v);
              settle(false);
            }}
          />
          <Button onClick={() => settle(!pushed)}>{pushed ? 'Bubble back to the output' : 'Push the bubble to the inputs'}</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" style={{ maxWidth: 580, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="One gate whose inversion bubble can be pushed from its output to its inputs">
        <KitStyle />
        {/* input wires */}
        {[
          [a, Y1],
          [b, Y2],
        ].map(([v, yy], k) => (
          <Wire key={k} points={[[54, yy], [showPushed && dragX === null ? bx - R : backX, yy]]} value={v} />
        ))}
        {showPushed && dragX === null && (
          <>
            <Wire points={[[bx + R, Y1], [backX, Y1]]} value={NOT(a)} width={2} />
            <Wire points={[[bx + R, Y2], [backX, Y2]]} value={NOT(b)} width={2} />
          </>
        )}
        <Gate type={form.body} x={GX} y={GY} w={GW} h={GH} />
        <text x={GX + GW * 0.42} y={YM + 6} textAnchor="middle" fontSize="18" fontWeight="800" fill={ui.ink2}>
          {form.body}
        </text>

        {/* output wire and tag */}
        <Wire points={[[showPushed || dragX !== null ? GX + GW : OUT_X + R, YM], [370, YM]]} value={y} />
        <ValueTag x={372} y={YM} value={y} size={24} anchor="start" />

        {/* bubbles drawn in place when not dragging */}
        {dragX === null && showPushed && (
          <>
            <circle cx={bx} cy={Y1} r={R} fill={levelColor(NOT(a))} stroke={ui.ink} strokeWidth="1.8" />
            <circle cx={bx} cy={Y2} r={R} fill={levelColor(NOT(b))} stroke={ui.ink} strokeWidth="1.8" />
          </>
        )}

        <DragHandle
          svgRef={svgRef}
          x={handleX}
          y={YM}
          axis="x"
          label="Inversion bubble"
          valueText={showPushed ? 'on the inputs' : 'on the output'}
          onDrag={({ x }) => setDragX(Math.max(IN_X - 4, Math.min(OUT_X, x)))}
          onDragEnd={() => settle(liveP > 0.5)}
          onStep={(dir) => settle(dir < 0)}
        >
          {dragX !== null ? (
            <>
              <circle r={R + 7} fill={ui.accent} opacity="0.25" />
              <circle r={R} fill="#fffaf0" stroke={ui.accent} strokeWidth="2.5" />
            </>
          ) : showPushed ? (
            <>
              <ellipse rx={R + 8} ry={GH / 6 + R + 8} fill={ui.accent} opacity="0.18" className="fk-drag__halo" />
              <path d={`M0,${-(GH / 6) + R + 2} V${GH / 6 - R - 2}`} stroke={ui.accent} strokeWidth="3" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle r={R + 7} fill={ui.accent} opacity="0.25" className="fk-drag__halo" />
              <circle r={R} fill={levelColor(y)} stroke={ui.accent} strokeWidth="2.5" />
            </>
          )}
        </DragHandle>
        <InputSwitch x={36} y={Y1} value={a} onToggle={() => setA(1 - a)} label="A" name="Input A" />
        <InputSwitch x={36} y={Y2} value={b} onToggle={() => setB(1 - b)} label="B" name="Input B" />

        {/* the expression: current drawing, equal to the other one */}
        <text x={W / 2} y={36} textAnchor="middle" fontSize="22" fontWeight="800" fill={ui.ink}>
          <tspan fill={ui.accent}>{form.text}</tspan>
          <tspan fill={ui.ink2}> = {other.text}</tspan>
        </text>
        <text x={W / 2} y={60} textAnchor="middle" fontSize="13" fill={ui.ink2}>
          {showPushed ? `${form.body} with a bubble on each input` : `${form.body} with a bubble on the output (a ${start})`}
        </text>
        <text x={GX + GW / 2} y={GY + GH + 30} textAnchor="middle" fontSize="12.5" fill={ui.ink2}>
          {showPushed ? '← drag the bubbles back to the output →' : '← drag the bubble onto the inputs'}
        </text>

        {/* both drawings, row by row */}
        <text x={W / 2} y={TY - 12} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
          Both drawings, every input pattern
        </text>
        {['A', 'B', forms[0].text, forms[1].text].map((h, k) => (
          <text key={h} x={[90, 140, 230, 340][k]} y={TY + 18} textAnchor="middle" fontSize="13" fontWeight="800" fill={k < 2 ? ui.ink2 : ui.ink}>
            {h}
          </text>
        ))}
        {allRows(2).map(([p, q], i) => {
          const on = p === a && q === b;
          const yy = TY + RH * (i + 1);
          const vals = [p, q, evalForm(forms[0], p, q), evalForm(forms[1], p, q)];
          return (
            <g key={i}>
              <rect x={60} y={yy + 1} width={330} height={RH - 2} rx="5" fill={on ? '#ffe6c7' : '#fffaf0'} stroke={on ? ui.accent : ui.grid} strokeWidth={on ? 2 : 1} />
              {vals.map((v, k) => (
                <text key={k} x={[90, 140, 230, 340][k]} y={yy + 18} textAnchor="middle" fontSize="15" fontWeight="800" fill={levelColor(v)} className="fk-num">
                  {v}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
    </FigureFrame>
  );
}

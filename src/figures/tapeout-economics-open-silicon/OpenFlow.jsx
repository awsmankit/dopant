import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { FLOW, PDKS, CHECKED } from './tapeoutModel.js';
import { useNarrow, svgButton } from './format.js';

// The free flow from Verilog to a GDSII file, one box per step with the tool that does it. LibreLane
// runs everything inside the dashed frame from one configuration file; the PDK feeds every step.
// Click a step (or use Next) to follow the design through; click a PDK to read its status.

export default function OpenFlow() {
  const narrow = useNarrow();
  const [sel, setSel] = useState('sim');
  const idx = FLOW.findIndex((f) => f.id === sel);
  const pdk = PDKS.find((p) => p.id === sel);
  const step = FLOW[idx];

  const W = narrow ? 380 : 660;
  const FS = narrow ? 14.5 : 13;
  const COLS = narrow ? 1 : 4;
  const BW = narrow ? 300 : 142;
  const BH = narrow ? 50 : 56;
  const GX = narrow ? 0 : 22;
  const GY = narrow ? 18 : 34;
  const X0 = (W - (COLS * BW + (COLS - 1) * GX)) / 2;
  const Y0 = 20;
  // Wide: simulation alone on the first row, then the eight LibreLane steps snake over two rows of four.
  const pos = (i) => {
    if (narrow) return { x: X0, y: Y0 + i * (BH + GY) + (i > 0 ? 22 : 0) };
    if (i === 0) return { x: X0, y: Y0 };
    const k = i - 1;
    const r = Math.floor(k / COLS);
    const c = r % 2 === 0 ? k % COLS : COLS - 1 - (k % COLS);
    return { x: X0 + c * (BW + GX), y: Y0 + (r + 1) * (BH + GY) + 22 };
  };
  const boxW = (i) => (i === 0 && !narrow ? 2 * BW + GX : BW);
  const flowBottom = pos(FLOW.length - 1).y + BH + 10;
  const pdkY = flowBottom + 40;
  const PW = narrow ? 112 : 190;
  const PG = (W - 3 * PW) / 4;
  const H = pdkY + 64;

  const arrow = (a, b, key) => {
    const p = pos(a);
    const q = pos(b);
    let d;
    if (p.y === q.y) d = q.x > p.x ? `M${p.x + BW} ${p.y + BH / 2} L${q.x - 4} ${q.y + BH / 2}` : `M${p.x} ${p.y + BH / 2} L${q.x + BW + 4} ${q.y + BH / 2}`;
    else d = `M${p.x + (a === 0 ? BW / 2 : boxW(a) / 2)} ${p.y + BH} L${q.x + BW / 2} ${q.y - 4}`;
    return <path key={key} d={d} stroke={ui.ink2} strokeWidth="1.8" fill="none" markerEnd="url(#te-flow-arrow)" />;
  };

  return (
    <FigureFrame
      title="The open-source flow, step by step"
      kind="interactive"
      hint="Click any step, or press Next to follow your design from Verilog to the layout file. Click a PDK to read its status."
      caption="Every step from RTL to a GDSII file the foundry accepts has a free tool. LibreLane runs the whole chain from one configuration file, using a PDK (process design kit: the foundry’s rules, cells and device models) at every step."
      illustrative={`steps are grouped; LibreLane’s Classic flow has about 80 smaller steps, including lint, antenna repair, fill, parasitic extraction and an equivalence check. PDK status as each repository described itself on ${CHECKED}.`}
      description={`Steps: ${FLOW.map((f) => `${f.name} (${f.tool})`).join(', ')}. PDKs: ${PDKS.map((p) => `${p.name}, ${p.status}`).join('; ')}.`}
      controls={
        <>
          <Button onClick={() => setSel(FLOW[Math.max(0, (idx < 0 ? 1 : idx) - 1)].id)} disabled={idx === 0}>Back</Button>
          <Button primary onClick={() => setSel(FLOW[Math.min(FLOW.length - 1, idx + 1)].id)} disabled={idx === FLOW.length - 1}>Next</Button>
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Open-source flow; each step and PDK is a button">
        <defs>
          <marker id="te-flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={ui.ink2} />
          </marker>
        </defs>
        {/* LibreLane frame around synthesis..LVS */}
        {(() => {
          const ps = FLOW.slice(1).map((_, k) => pos(k + 1));
          const minX = Math.min(...ps.map((p) => p.x)) - 10;
          const maxX = Math.max(...ps.map((p) => p.x)) + BW + 10;
          const minY = Math.min(...ps.map((p) => p.y)) - 12;
          const maxY = Math.max(...ps.map((p) => p.y)) + BH + 10;
          return (
            <g>
              <rect x={minX} y={minY} width={maxX - minX} height={maxY - minY} rx="12" fill="none" stroke={ui.accent} strokeWidth="2" strokeDasharray="7 5" />
              <text x={maxX - 8} y={minY - 6} textAnchor="end" fontSize={FS - 1} fontWeight="800" fill={ui.accent}>LibreLane runs this</text>
            </g>
          );
        })()}
        {FLOW.slice(0, -1).map((_, i) => arrow(i, i + 1, `a${i}`))}
        {FLOW.map((f, i) => {
          const p = pos(i);
          const on = f.id === sel;
          const done = idx >= 0 && i < idx;
          return (
            <g key={f.id} {...svgButton(`${f.name}: ${f.tool}`, () => setSel(f.id), on)}>
              <rect x={p.x} y={p.y} width={boxW(i)} height={BH} rx="9" fill={on ? ui.accent : done ? '#f3dcc0' : ui.paper} stroke={on ? ui.accent : ui.ink} strokeWidth={on ? 2.5 : 1.4} />
              <text x={p.x + 10} y={p.y + (narrow ? 21 : 23)} fontSize={FS} fontWeight="800" fill={on ? '#fff' : ui.ink}>{i + 1}. {f.name}</text>
              <text x={p.x + 10} y={p.y + (narrow ? 40 : 43)} fontSize={FS - 2} fill={on ? '#fff' : ui.ink2}>{f.tool.length > 19 && !narrow && i > 0 ? `${f.tool.split(' (')[0].split(',')[0]}` : f.tool}</text>
            </g>
          );
        })}
        <text x={W / 2} y={pdkY - 12} textAnchor="middle" fontSize={FS - 1} fontWeight="700" fill={ui.ink2}>open PDKs: one feeds every step</text>
        {PDKS.map((p, i) => {
          const x = PG + i * (PW + PG);
          const on = p.id === sel;
          return (
            <g key={p.id} {...svgButton(`${p.name} PDK`, () => setSel(p.id), on)}>
              <rect x={x} y={pdkY} width={PW} height={46} rx="23" fill={on ? ui.blue : '#e4ecf8'} stroke={ui.blue} strokeWidth="1.6" />
              <text x={x + PW / 2} y={pdkY + (narrow ? 28 : 21)} textAnchor="middle" fontSize={FS} fontWeight="800" fill={on ? '#fff' : ui.blue}>{p.name}</text>
              {!narrow && <text x={x + PW / 2} y={pdkY + 37} textAnchor="middle" fontSize={FS - 2.5} fill={on ? '#fff' : ui.ink2}>{p.node.split(',')[0]}</text>}
            </g>
          );
        })}
      </svg>
      <div className="fk-panel" aria-live="polite">
        {step ? (
          <>
            <p className="fk-panel__title">{idx + 1}. {step.name}: {step.tool}</p>
            <p>{step.text}</p>
            <p className="fk-panel__meta">Hands on: {step.out}</p>
          </>
        ) : (
          <>
            <p className="fk-panel__title">{pdk.name}: {pdk.node}</p>
            <p>Status: {pdk.status}. {pdk.note}</p>
          </>
        )}
      </div>
    </FigureFrame>
  );
}

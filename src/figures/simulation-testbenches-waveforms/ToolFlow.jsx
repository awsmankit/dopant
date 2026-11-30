import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui, signal } from '../kit/theme.js';
import { useWidth, MONO } from './viewLayout.js';
import { TOOL_ROUTES, ROUTE_ORDER } from './toolRoutes.js';

// The free tools, as a pipeline: files go into a simulator, which prints PASS or FAIL and writes a
// waveform file that a viewer opens. Clicking a route chip shows the commands and what that
// simulator does with a register nobody reset.

export default function ToolFlow() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 560;
  const [id, setId] = useState('icarus');
  const r = TOOL_ROUTES[id];

  const W = narrow ? 360 : 760;
  const fs = narrow ? 11 : 12.5;
  const chipY = 10;
  const chipH = 30;
  const chipW = (W - 16 - 2 * 8) / 3;
  const flowY = chipY + chipH + 26;
  const boxes = narrow
    ? { files: [10, flowY, 340, 62], sim: [10, flowY + 88, 340, 56], text: [10, flowY + 172, 160, 50], vcd: [190, flowY + 172, 160, 50], viewer: [190, flowY + 248, 160, 50] }
    : { files: [10, flowY, 190, 76], sim: [250, flowY, 220, 76], text: [530, flowY - 10, 220, 40], vcd: [530, flowY + 56, 220, 40], viewer: [530, flowY + 130, 220, 46] };
  const H = (narrow ? flowY + 248 + 50 : flowY + 130 + 46) + 12;
  const arrow = (d, key) => <path key={key} d={d} fill="none" stroke={ui.ink2} strokeWidth="1.6" markerEnd="url(#tf-arrow)" />;
  const bx = (k) => boxes[k];
  const arrows = narrow
    ? [
        `M180,${bx('files')[1] + 62} L180,${bx('sim')[1]}`,
        `M90,${bx('sim')[1] + 56} L90,${bx('text')[1]}`,
        `M270,${bx('sim')[1] + 56} L270,${bx('vcd')[1]}`,
        `M270,${bx('vcd')[1] + 50} L270,${bx('viewer')[1]}`,
      ]
    : [
        `M200,${flowY + 38} L250,${flowY + 38}`,
        `M470,${flowY + 24} L500,${flowY + 24} L500,${flowY + 10} L530,${flowY + 10}`,
        `M470,${flowY + 52} L500,${flowY + 52} L500,${flowY + 76} L530,${flowY + 76}`,
        `M640,${flowY + 96} L640,${flowY + 130}`,
      ];
  const box = (k, title, sub, opts = {}) => {
    const [x, y, w, h] = bx(k);
    return (
      <g key={k}>
        <rect x={x} y={y} width={w} height={h} rx="10" fill={opts.fill ?? '#fffaf0'} stroke={opts.stroke ?? ui.ink2} strokeWidth={opts.sw ?? 1.3} strokeDasharray={opts.dash} />
        <text x={x + 10} y={y + fs + 7} fontSize={fs} fontWeight="800" fill={ui.ink}>{title}</text>
        {sub && sub.split('\n').map((line, i) => (
          <text key={i} x={x + 10} y={y + 2 * fs + 12 + i * (fs + 4)} fontSize={fs - 1.5} fontFamily={opts.mono ? MONO : undefined} fill={ui.ink2}>{line}</text>
        ))}
      </g>
    );
  };

  return (
    <FigureFrame
      title="Free tools that run this testbench"
      kind="interactive"
      hint="Click a simulator at the top to follow its route and see the commands."
      caption="A simulator turns your design and testbench into a program, runs it, prints the checker's verdict and can write a waveform file for a viewer. All the tools named here are free."
      description={`Route: ${r.name}. Files: ${r.files.replace('\n', ', ')}. Simulator: ${r.sim}. ${r.note} Commands: ${r.cmds.join('; ')}.`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Simulation tool flow">
        <defs>
          <marker id="tf-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={ui.ink2} />
          </marker>
        </defs>
        {ROUTE_ORDER.map((k, i) => {
          const on = k === id;
          const x = 8 + i * (chipW + 8);
          return (
            <g
              key={k}
              role="radio"
              aria-checked={on}
              tabIndex={0}
              aria-label={TOOL_ROUTES[k].name}
              onClick={() => setId(k)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setId(k);
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect x={x} y={chipY} width={chipW} height={chipH} rx="15" fill={on ? ui.accent : '#fffaf0'} stroke={ui.accent} strokeWidth="1.6" />
              <text x={x + chipW / 2} y={chipY + chipH / 2 + 4} fontSize={fs} fontWeight="800" textAnchor="middle" fill={on ? '#fff' : ui.link}>
                {narrow ? TOOL_ROUTES[k].chip : TOOL_ROUTES[k].name}
              </text>
            </g>
          );
        })}
        {arrows.map((d, i) => arrow(d, i))}
        {box('files', 'Your files', r.files, { mono: true })}
        {box('sim', r.sim, r.simSub, { fill: '#fff3df', stroke: ui.accent, sw: 2.5 })}
        {box('text', r.textTitle, null)}
        {box('vcd', r.vcd ? 'tb_detect1011.vcd' : 'Waves file', r.vcd ? null : 'not set up in the quickstart', { dash: '5 4', mono: !r.vcd })}
        {box('viewer', 'GTKWave or Surfer', null, { fill: '#eef6ef', stroke: ui.ok })}
        {!narrow && (
          <text x={10} y={flowY + 110} fontSize={fs - 1} fill={ui.ink2}>
            <tspan x={10}>A register nobody reset shows as:</tspan>
            <tspan x={10} dy={fs + 5} fontWeight="800" fill={r.unreset === 'X' ? signal.unknown : ui.ink}>{r.unresetText}</tspan>
          </text>
        )}
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{r.name}</p>
        <p>{r.note}</p>
        {narrow && <p><strong>A register nobody reset shows as:</strong> {r.unresetText}</p>}
        <div style={{ margin: '6px 0 0', padding: '6px 10px', borderRadius: 6, background: '#f6e6c8', fontFamily: MONO, fontSize: '0.85rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: ui.ink }}>{r.cmds.join('\n')}</div>
      </div>
    </FigureFrame>
  );
}

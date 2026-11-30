import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { FAILURES, FLOW, failureRerun } from './flowModel.js';
import { FlowColumn, SplitStage } from './FlowColumn.jsx';
import { COL, flowLayout, pressable } from './flowLayout.js';

// Aha: checks do not change the design, they send it back. Each failure goes to the earliest step that
// can fix it, and every step from there to the check runs again; the cheapest fix is the closest one.

const layout = flowLayout();
const name = (id) => FLOW.find((s) => s.id === id).name;
const MX = COL.BX + COL.BW + 14; // fix markers sit just right of the boxes

export default function FailureLoops() {
  const [fid, setFid] = useState('setup');
  const [fixIdx, setFixIdx] = useState(0);
  const f = FAILURES.find((x) => x.id === fid);
  const fix = f.fixes[fixIdx];
  const rerun = failureRerun(fid, fixIdx);

  const tone = (id) => {
    if (id === f.seen) return 'seen';
    if (id === fix.at) return 'fix';
    if (rerun.includes(id)) return 'redo';
    return 'dim';
  };

  // failure icons inside the box of the step that notices them
  const perStep = {};
  const icons = FAILURES.map((x) => {
    const k = (perStep[x.seen] = (perStep[x.seen] ?? 0) + 1) - 1;
    return { ...x, cx: COL.BX + COL.BW - 13 - k * 24, cy: layout.pos[x.seen] + COL.RH / 2 };
  });

  const selectFailure = (id) => {
    setFid(id);
    setFixIdx(0);
  };

  return (
    <FigureFrame
      title="What goes wrong where"
      kind="interactive"
      hint="Click a red ! to pick a failure, then click a green number to try each fix."
      caption="A check that fails sends the work back. Every step from the fix down to the check runs again, so the fix closest to the check is the cheapest one that works."
      illustrative="one typical home for each failure; real teams choose case by case, and small late fixes are often patched in place."
      description={`Failure: ${f.name}, seen at ${name(f.seen)}. ${f.why} Fix ${fixIdx + 1} of ${f.fixes.length}, at ${name(fix.at)}: ${fix.text} Steps that run again: ${rerun.map(name).join(', ')}.`}
    >
      <SplitStage
        drawing={
          <svg className="fk-svg" viewBox={`0 0 ${COL.W} ${layout.H}`} role="group" aria-label="Failures and the steps they send the work back to">
            <defs>
              <marker id="cdf-fl-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0,0 L10,5 L0,10 z" fill={ui.ok} />
              </marker>
            </defs>
            <FlowColumn layout={layout} toneOf={tone} />
            {f.fixes.map((x, k) => {
              const ya = layout.pos[f.seen] + COL.RH / 2;
              const yb = layout.pos[x.at] + COL.RH / 2;
              const bulge = Math.min(110, 34 + Math.abs(ya - yb) * 0.3);
              const x0 = COL.BX + COL.BW;
              const on = k === fixIdx;
              return (
                <path
                  key={k}
                  d={`M${x0} ${ya} C${x0 + bulge} ${ya}, ${x0 + bulge} ${yb}, ${MX + 11} ${yb}`}
                  fill="none"
                  stroke={ui.ok}
                  strokeWidth={on ? 2.6 : 1.3}
                  opacity={on ? 1 : 0.45}
                  strokeDasharray={on ? undefined : '4 3'}
                  markerEnd={on ? 'url(#cdf-fl-arrow)' : undefined}
                />
              );
            })}
            {f.fixes.map((x, k) => {
              const on = k === fixIdx;
              return (
                <g key={k} {...pressable(() => setFixIdx(k), `Fix ${k + 1}: ${name(x.at)}`, on)} transform={`translate(${MX} ${layout.pos[x.at] + COL.RH / 2})`}>
                  <circle r="14" fill="transparent" />
                  <circle r="9.5" fill={on ? ui.ok : ui.paper} stroke={ui.ok} strokeWidth="2" />
                  <text y="4" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={on ? '#fff' : ui.ok}>
                    {k + 1}
                  </text>
                </g>
              );
            })}
            {icons.map((x) => {
              const on = x.id === fid;
              return (
                <g key={x.id} {...pressable(() => selectFailure(x.id), `Failure: ${x.name}`, on)} transform={`translate(${x.cx} ${x.cy})`}>
                  <circle r="13" fill="transparent" />
                  <circle r="9" fill={on ? ui.bad : '#fff'} stroke={ui.bad} strokeWidth="2" />
                  <text y="4.5" textAnchor="middle" fontSize="13" fontWeight="900" fill={on ? '#fff' : ui.bad}>
                    !
                  </text>
                </g>
              );
            })}
          </svg>
        }
        panel={
          <div aria-live="polite">
            <div className="fk-panel fk-panel--bad">
              <p className="fk-panel__title">{f.name}</p>
              <p style={{ margin: '4px 0' }}>
                <strong>Seen at:</strong> {name(f.seen)}. {f.why}
              </p>
            </div>
            <div className="fk-panel fk-panel--ok" style={{ marginTop: 8 }}>
              <p className="fk-panel__title">
                Fix {fixIdx + 1} of {f.fixes.length}: back to {name(fix.at)}
              </p>
              <p style={{ margin: '4px 0' }}>{fix.text}</p>
              <p style={{ margin: '4px 0' }}>
                <strong>
                  {rerun.length} step{rerun.length === 1 ? '' : 's'} run again:
                </strong>{' '}
                {rerun.map(name).join(', ')}.
              </p>
            </div>
          </div>
        }
      />
    </FigureFrame>
  );
}

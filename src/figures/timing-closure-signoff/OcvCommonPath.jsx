import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { CORNERS, DERATE, cornerCheck } from './signoffModel.js';
import { BarHandle, Flop, SlackBar } from './parts.jsx';
import { clamp, ps, signedPs, snap, useWidth } from './format.js';

// Aha: a path that passes with nominal delays can fail once variation margins are added, at the corner
// that matters for each check (slow for setup, fast for hold). The shared part of the clock path cannot
// be both late and early, so its double-counted margin is given back: the more the two clock paths
// share, the bigger the credit.

const STATES = [
  { id: 'nom', ocv: false, crpr: false, label: 'Nominal delays' },
  { id: 'ocv', ocv: true, crpr: false, label: 'With variation margins' },
  { id: 'crpr', ocv: true, crpr: true, label: 'Margins, shared trunk credited' },
];

export default function OcvCommonPath() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;
  const [corner, setCorner] = useState('slow');
  const [stateId, setStateId] = useState('crpr');
  const [trunks, setTrunks] = useState({ slow: CORNERS.slow.trunk, fast: CORNERS.fast.trunk });
  const c = CORNERS[corner];
  const st = STATES.find((s) => s.id === stateId);
  const trunk = trunks[corner];
  const res = cornerCheck(corner, { ocv: st.ocv, crpr: st.crpr, trunk });
  const ladder = STATES.map((s) => ({ ...s, slack: cornerCheck(corner, { ocv: s.ocv, crpr: s.crpr, trunk }).slack }));
  const setup = c.check === 'setup';
  const maxTrunk = Math.min(res.launchTotal, res.captureTotal);

  const W = narrow ? 380 : 720;
  const fs = narrow ? 10 : 11.5;
  const x0 = narrow ? 30 : 46;
  const k = (narrow ? 230 : 420) / 440;
  const X = (t) => x0 + t * k;
  const yChips = 8;
  const chipH = narrow ? 40 : 34;
  const yMid = 128;
  const y1 = 84;
  const y2 = 172;
  const ffW = narrow ? 34 : 42;
  const yLadder = 238;
  const H = yLadder + STATES.length * 40 + 6;
  const lateL = setup ? DERATE.late : DERATE.early;
  const lateC = setup ? DERATE.early : DERATE.late;
  const f = (v) => (st.ocv ? v : 1);
  const leafL = res.launchTotal - trunk;
  const leafC = res.captureTotal - trunk;
  const dataX = X(Math.max(res.launchTotal, res.captureTotal)) + ffW + (narrow ? 8 : 18);
  const setTrunk = (v) => setTrunks((t) => ({ ...t, [corner]: clamp(snap(v), 0, maxTrunk) }));
  const chipW = (W - 2 * 8 - 8) / 2;

  const dataText = setup
    ? [`clk→Q ${st.ocv ? res.clkToQ : c.clkToQ}`, `logic ${st.ocv ? res.logic : 680}`]
    : [`clk→Q ${st.ocv ? res.clkToQ : c.clkToQ}`, `buffer ${st.ocv ? res.logic : 30}`];

  return (
    <FigureFrame
      title="Corners, variation and the shared clock trunk"
      kind="interactive"
      hint="Click a corner at the top, then a row at the bottom to add the variation margins. Drag the orange branch point to share more of the clock path."
      caption="Setup is checked where cells are slowest and hold where they are fastest. Within one die, gates also differ, so the tool makes one clock path late and the other early. The trunk both flip-flops share cannot be both at once, so that double-counted margin is given back as a credit."
      illustrative="the chapter's constructed corners, not a real process. Variation is a flat ±5 % on every delay (×1.05 late, ×0.95 early)."
      description={`${c.label}, ${c.check} check. Clock trunk ${trunk} ps shared, then ${leafL} ps to FF1 and ${leafC} ps to FF2. ${st.label}: arrival ${ps(res.arrival)}, required ${ps(res.required)}, credit ${ps(res.crpr)}, slack ${signedPs(res.slack)}. Nominal ${signedPs(ladder[0].slack)}, with margins ${signedPs(ladder[1].slack)}, with the credit ${signedPs(ladder[2].slack)}.`}
      controls={
        <>
          <Readout label="Arrival" value={ps(res.arrival)} />
          <Readout label="Required" value={ps(res.required)} />
          <Readout label="Shared-trunk credit" value={st.crpr ? `${trunk} × 0.10 = ${ps(res.crpr)}` : 'none'} />
          <Readout label={`${setup ? 'Setup' : 'Hold'} slack`} value={signedPs(res.slack)} tone={res.slack >= 0 ? 'good' : 'bad'} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="A clock tree with a shared trunk, two leaves and the slack at one corner">
          {['slow', 'fast'].map((id, i) => {
            const on = id === corner;
            const cc = CORNERS[id];
            const cx = 8 + i * (chipW + 8);
            return (
              <g
                key={id}
                role="radio"
                aria-checked={on}
                tabIndex={0}
                aria-label={`${cc.label}: ${cc.check} check`}
                onClick={() => setCorner(id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCorner(id); } }}
                style={{ cursor: 'pointer' }}
              >
                <rect x={cx} y={yChips} width={chipW} height={chipH} rx="8" fill={on ? '#fde3cc' : '#fffaf0'} stroke={on ? ui.accent : ui.grid} strokeWidth={on ? 2.4 : 1.4} />
                {narrow ? (
                  <>
                    <text x={cx + chipW / 2} y={yChips + 16} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>{id === 'slow' ? 'Slow corner' : 'Fast corner'}</text>
                    <text x={cx + chipW / 2} y={yChips + 31} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>checks {cc.check}</text>
                  </>
                ) : (
                  <text x={cx + chipW / 2} y={yChips + chipH / 2 + 4} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>
                    {cc.label}: <tspan fontWeight="800">{cc.check}</tspan>
                  </text>
                )}
              </g>
            );
          })}

          {/* clock root, trunk and leaves */}
          <path d={`M${x0 - 18},${yMid - 9} l14,9 l-14,9 z`} fill={ui.ink} />
          <text x={x0 - 20} y={yMid + 24} fontSize={fs - 1} fill={ui.ink2}>clock</text>
          <line x1={x0} x2={X(trunk)} y1={yMid} y2={yMid} stroke={ui.accent} strokeWidth="5" strokeLinecap="round" />
          <path d={`M${X(trunk)},${yMid} V${y1} H${X(res.launchTotal)}`} fill="none" stroke={ui.ink} strokeWidth="2.2" />
          <path d={`M${X(trunk)},${yMid} V${y2} H${X(res.captureTotal)}`} fill="none" stroke={ui.ink} strokeWidth="2.2" />
          {trunk > 40 && (
            <text x={(x0 + X(trunk)) / 2} y={yMid - 9} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.accent}>
              shared {trunk}
            </text>
          )}
          {leafL > 0 && (
            <text x={(X(trunk) + X(res.launchTotal)) / 2} y={y1 - 6} textAnchor="middle" fontSize={fs - 0.5} fill={ui.ink}>
              {leafL}{st.ocv && !narrow ? ` (${setup ? 'late' : 'early'} ×${lateL})` : ''}
            </text>
          )}
          {leafC > 0 && (
            <text x={(X(trunk) + X(res.captureTotal)) / 2} y={y2 + 16} textAnchor="middle" fontSize={fs - 0.5} fill={ui.ink}>
              {leafC}{st.ocv && !narrow ? ` (${setup ? 'early' : 'late'} ×${lateC})` : ''}
            </text>
          )}
          <Flop x={X(res.launchTotal)} y={y1 - 20} w={ffW} h={40} label="FF1" fs={fs} />
          <Flop x={X(res.captureTotal)} y={y2 - 20} w={ffW} h={40} label="FF2" fs={fs} />
          <text x={X(res.launchTotal) + ffW / 2} y={y1 - 26} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} className="fk-num">
            {st.ocv ? `${res.launchTotal}×${f(lateL)} = ${res.launch}` : `${res.launch}`}
          </text>
          <text x={X(res.captureTotal) + ffW / 2} y={y2 + 34} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2} className="fk-num">
            {st.ocv ? `${res.captureTotal}×${f(lateC)} = ${res.capture}` : `${res.capture}`}
          </text>
          {/* data path */}
          <path d={`M${X(res.launchTotal) + ffW},${y1} H${dataX} V${y2} H${X(res.captureTotal) + ffW + 6}`} fill="none" stroke={ui.blue} strokeWidth="2" markerEnd="" />
          <path d={`M${X(res.captureTotal) + ffW + 6},${y2 - 5} l-6,5 l6,5`} fill="none" stroke={ui.blue} strokeWidth="2" />
          <text x={dataX + 6} y={yMid - 6} fontSize={fs - 0.5} fill={ui.blue} fontWeight="700">{narrow ? 'data' : 'data path'}</text>
          {!narrow && (
            <>
              <text x={dataX + 6} y={yMid + 9} fontSize={fs - 1} fill={ui.ink2}>{dataText[0]}</text>
              <text x={dataX + 6} y={yMid + 23} fontSize={fs - 1} fill={ui.ink2}>{dataText[1]}</text>
            </>
          )}
          {st.crpr && res.crpr > 0 && (
            <g>
              <path d={`M${x0},${yMid + 10} V${yMid + 16} H${X(trunk)} V${yMid + 10}`} fill="none" stroke={ui.ok} strokeWidth="1.8" />
              <text x={(x0 + X(trunk)) / 2} y={yMid + 30} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ok}>credit {res.crpr}</text>
            </g>
          )}
          <DragHandle
            svgRef={svgRef}
            x={X(trunk)}
            y={yMid}
            axis="x"
            hitRadius={18}
            label="Branch point: how much of the clock path the two flip-flops share"
            valueText={`${trunk} ps shared, slack ${signedPs(res.slack)}`}
            onDrag={(p) => setTrunk((p.x - x0) / k)}
            onStep={(d, big) => setTrunk(trunk + d * (big ? 50 : 10))}
          >
            <BarHandle h={22} />
          </DragHandle>

          {/* the three-step ladder */}
          {ladder.map((s, i) => {
            const on = s.id === stateId;
            const y = yLadder + i * 40;
            return (
              <g
                key={s.id}
                role="radio"
                aria-checked={on}
                tabIndex={0}
                aria-label={`${s.label}: ${c.check} slack ${signedPs(s.slack)}`}
                onClick={() => setStateId(s.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStateId(s.id); } }}
                style={{ cursor: 'pointer' }}
              >
                <rect x={4} y={y - 18} width={W - 8} height={38} rx="7" fill={on ? '#fde3cc' : 'transparent'} stroke={on ? ui.accent : 'none'} strokeWidth="1.6" />
                <SlackBar x={14} y={y + 2} w={W - 28} h={12} slack={s.slack} range={60} label={`${i + 1}. ${s.label}`} fs={fs} />
              </g>
            );
          })}
        </svg>
      </div>
    </FigureFrame>
  );
}

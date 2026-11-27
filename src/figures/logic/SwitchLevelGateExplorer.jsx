import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { signal, ui } from '../kit/theme.js';
import { BitButtons, InputSwitch, KitStyle, ValueTag } from './circuitKit.jsx';
import { levelColor } from './circuitGeom.js';
import { useWidth } from './circuitHooks.js';
import { GATES, badPatterns, conductingLeaves, countTransistors, evaluate, layout, networks, patterns, transistorOn } from './switchModel.js';

// Switch-level view of static CMOS gates. Each transistor is drawn on (solid) or off (faded); the
// transistors and wires that carry current from VDD or ground to the output light up in the colour of
// the level they deliver. The learner clicks inputs on the drawing (switches on the left, or the letter
// on any transistor's gate) or a truth-table row.

const W = 740;
const H = 470;
const CW = 92; // transistor cell
const CH = 64;
const NX = 300; // network centre line
const TX = 492; // truth table left edge

const STATE_TEXT = {
  high: 'Pull-up conducts: Y is connected to VDD, so Y = 1',
  low: 'Pull-down conducts: Y is connected to ground, so Y = 0',
  short: 'Both networks conduct: VDD is shorted to ground and Y is undefined',
  float: 'Neither network conducts: Y floats, connected to nothing',
};

function Transistor({ cell, kind, ox, oy, value, on, live, onToggle }) {
  const x = ox + cell.x;
  const y = oy + cell.y;
  const cx = x + CW / 2;
  const rail = kind === 'p' ? signal.high : signal.low;
  const lead = live ? rail : ui.ink;
  const lw = live ? 3.4 : 1.8;
  const ch = x + CW / 2 - 10; // channel x
  const yTop = y + 18;
  const yBot = y + CH - 18;
  const gateX = ch - 8;
  return (
    <g>
      <g opacity={on ? 1 : 0.32} style={{ transition: 'opacity 160ms' }}>
        <path d={`M${cx},${y} V${yTop} H${ch}`} fill="none" stroke={lead} strokeWidth={lw} strokeLinejoin="round" />
        <path d={`M${cx},${y + CH} V${yBot} H${ch}`} fill="none" stroke={lead} strokeWidth={lw} strokeLinejoin="round" />
        <line x1={ch} x2={ch} y1={yTop - 5} y2={yBot + 5} stroke={lead} strokeWidth={live ? 4 : 3} strokeDasharray={on ? undefined : '6 5'} />
        <line x1={gateX} x2={gateX} y1={yTop} y2={yBot} stroke={ui.ink} strokeWidth="2.4" />
        {kind === 'p' && <circle cx={gateX - 5} cy={y + CH / 2} r="4" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />}
        <line x1={kind === 'p' ? gateX - 9 : gateX} x2={x + 22} y1={y + CH / 2} y2={y + CH / 2} stroke={levelColor(value)} strokeWidth="2.2" />
        <text x={cx + 6} y={y + CH / 2 + 4} fontSize="10" fill={ui.ink2}>
          {kind === 'p' ? 'PMOS' : 'NMOS'}
        </text>
        <text x={cx + 6} y={y + CH / 2 + 16} fontSize="10" fontWeight="700" fill={on ? (live ? rail : ui.ink) : ui.ink2}>
          {on ? 'on' : 'off'}
        </text>
      </g>
      <g
        className="lg-click"
        role="switch"
        aria-checked={value === 1}
        aria-label={`Input ${cell.input} at this ${kind === 'p' ? 'PMOS' : 'NMOS'} gate, now ${value}`}
        tabIndex={0}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
      >
        <rect className="lg-click__hover" x={x - 2} y={y + CH / 2 - 14} width="30" height="28" rx="8" fill={ui.accent} opacity="0" />
        <rect x={x + 2} y={y + CH / 2 - 10} width="22" height="20" rx="6" fill={levelColor(value)} stroke={ui.ink} strokeWidth="1.2" />
        <text x={x + 13} y={y + CH / 2 + 4.5} textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" style={{ pointerEvents: 'none' }}>
          {cell.input}
        </text>
        <rect className="lg-click__focus" x={x - 1} y={y + CH / 2 - 13} width="28" height="26" rx="8" fill="none" stroke={ui.accent} strokeWidth="2.4" />
      </g>
    </g>
  );
}

function Network({ lay, kind, ox, oy, inputs, liveSet, onToggle }) {
  const rail = kind === 'p' ? signal.high : signal.low;
  return (
    <g>
      {lay.wires.map((w, i) => {
        const live = w.ids.some((id) => liveSet.has(id));
        return <line key={i} x1={ox + w.x1} y1={oy + w.y1} x2={ox + w.x2} y2={oy + w.y2} stroke={live ? rail : ui.ink} strokeWidth={live ? 3.4 : 1.8} strokeLinecap="round" />;
      })}
      {lay.leaves.map((c) => (
        <Transistor
          key={c.id}
          cell={c}
          kind={kind}
          ox={ox}
          oy={oy}
          value={inputs[c.input]}
          on={transistorOn(kind, inputs[c.input])}
          live={liveSet.has(c.id)}
          onToggle={() => onToggle(c.input)}
        />
      ))}
    </g>
  );
}

export default function SwitchLevelGateExplorer() {
  const [gate, setGate] = useState('AOI21');
  const [pun, setPun] = useState('dual');
  const [inputs, setInputs] = useState({ A: 1, B: 1, C: 0, D: 0 });
  const [wrapRef, width] = useWidth();
  const narrow = width < 560;

  const g = GATES[gate];
  const nets = useMemo(() => networks(gate, pun), [gate, pun]);
  const puLay = useMemo(() => layout(nets.pun, CW, CH), [nets]);
  const pdLay = useMemo(() => layout(nets.pdn, CW, CH), [nets]);
  const res = evaluate(gate, inputs, pun);
  const puLive = res.punOn ? conductingLeaves(nets.pun, inputs, 'p') : new Set();
  const pdLive = res.pdnOn ? conductingLeaves(nets.pdn, inputs, 'n') : new Set();
  const rows = patterns(gate);
  const bad = badPatterns(gate, pun);
  const nT = countTransistors(nets.pdn);
  const toggle = (name) => setInputs((s) => ({ ...s, [name]: s[name] ? 0 : 1 }));

  // vertical placement, centred in the stage
  const total = 30 + puLay.h + 60 + pdLay.h + 40;
  const top = (H - total) / 2 + 10;
  const vdd = top;
  const puY = vdd + 22;
  const yOut = puY + puLay.h + 30;
  const pdY = yOut + 30;
  const gnd = pdY + pdLay.h + 18;
  const puX = NX - puLay.w / 2;
  const pdX = NX - pdLay.w / 2;
  const outColor = levelColor(res.y);
  const live = (on) => (on ? 3.4 : 1.8);

  const rowH = Math.min(22, (H - 90) / rows.length);
  const cols = [...g.inputs, 'pull-up', 'pull-down', 'Y'];
  const colX = (i) => TX + 12 + (i < g.inputs.length ? i * 22 : (g.inputs.length - 1) * 22 + 40 + (i - g.inputs.length) * 60);
  const tableW = colX(cols.length - 1) + 18 - TX;
  const current = rows.findIndex((r) => g.inputs.every((n) => r[n] === inputs[n]));

  return (
    <FigureFrame
      title="Inside a CMOS gate: which transistors connect the output?"
      kind="interactive"
      hint="Click an input (or the letter on any transistor) and watch which path lights up: series transistors must all be on, parallel ones need only one."
      caption="The pull-down network of NMOS transistors conducts when its series and parallel switches make a complete path; the pull-up network of PMOS transistors is its mirror image (series and parallel swapped), so for every input exactly one of them connects Y to a supply rail. Copy the pull-down instead of mirroring it and some inputs short the supply or leave Y floating."
      description={`Switch-level ${g.label} gate, ${g.formula}, with ${nT} NMOS and ${nT} PMOS transistors. Inputs now ${g.inputs.map((n) => `${n} = ${inputs[n]}`).join(', ')}. ${STATE_TEXT[res.state]}. The pull-up network is ${pun === 'dual' ? 'the dual of the pull-down network, so no input pattern shorts or floats the output' : `a copy of the pull-down network, which is wrong: ${bad} of ${rows.length} input patterns short or float the output`}.`}
      controls={
        <>
          <Segmented label="Gate" value={gate} onChange={setGate} options={Object.keys(GATES).map((k) => ({ value: k, label: GATES[k].label }))} />
          <Segmented
            label="Pull-up network"
            value={pun}
            onChange={setPun}
            options={[
              { value: 'dual', label: 'Mirror of pull-down (correct)' },
              { value: 'copy', label: 'Copy of pull-down (broken)' },
            ]}
          />
          {narrow && (
            <BitButtons label="Inputs" bits={g.inputs.map((n) => ({ value: inputs[n], name: `Input ${n} (button)`, label: `${n}=${inputs[n]}`, onToggle: () => toggle(n) }))} />
          )}
          <Readout label="Function" value={g.formula} />
          <Readout label="Transistors" value={`${2 * nT} (${nT} NMOS + ${nT} PMOS)`} />
          <Readout label="Inputs that short or float Y" value={`${bad} of ${rows.length}`} tone={bad ? 'bad' : 'good'} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={narrow ? `112 0 ${TX - 116} ${H}` : `0 0 ${W} ${H}`} role="group" aria-label={`Transistor-level ${g.label} gate`}>
          <KitStyle />
          {/* input switches */}
          <text x={46} y={top + 6} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink2}>
            inputs
          </text>
          {g.inputs.map((n, i) => (
            <InputSwitch key={n} x={56} y={top + 40 + i * 52} value={inputs[n]} label={n} name={`Input ${n}`} onToggle={() => toggle(n)} />
          ))}

          {/* VDD rail */}
          <line x1={NX - 70} x2={NX + 70} y1={vdd} y2={vdd} stroke={signal.high} strokeWidth="3" />
          <text x={NX + 78} y={vdd + 4} fontSize="12" fontWeight="800" fill={signal.high}>
            VDD (1)
          </text>
          <line x1={NX} x2={NX} y1={vdd} y2={puY} stroke={res.punOn ? signal.high : ui.ink} strokeWidth={live(res.punOn)} />
          <text x={150} y={puY + puLay.h / 2} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink2}>
            <tspan x={150}>pull-up</tspan>
            <tspan x={150} dy="13">(PMOS)</tspan>
          </text>
          <Network lay={puLay} kind="p" ox={puX} oy={puY} inputs={inputs} liveSet={puLive} onToggle={toggle} />
          <line x1={NX} x2={NX} y1={puY + puLay.h} y2={yOut} stroke={res.punOn ? signal.high : ui.ink} strokeWidth={live(res.punOn)} />

          {/* output node */}
          <line x1={NX} x2={NX} y1={yOut} y2={pdY} stroke={res.pdnOn ? signal.low : ui.ink} strokeWidth={live(res.pdnOn)} />
          <line x1={NX} x2={NX + 120} y1={yOut} y2={yOut} stroke={outColor} strokeWidth="3" />
          <circle cx={NX} cy={yOut} r="4.5" fill={outColor} />
          <ValueTag x={NX + 136} y={yOut} value={res.y} size={22} />
          <text x={NX + 154} y={yOut + 5} fontSize="14" fontWeight="800" fill={ui.ink}>
            Y
          </text>
          {(res.state === 'short' || res.state === 'float') && (
            <text x={NX + 100} y={yOut + 24} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={signal.unknown}>
              {res.state === 'short' ? 'short circuit!' : 'floating!'}
            </text>
          )}

          <text x={150} y={pdY + pdLay.h / 2} textAnchor="middle" fontSize="11" fontWeight="700" fill={ui.ink2}>
            <tspan x={150}>pull-down</tspan>
            <tspan x={150} dy="13">(NMOS)</tspan>
          </text>
          <Network lay={pdLay} kind="n" ox={pdX} oy={pdY} inputs={inputs} liveSet={pdLive} onToggle={toggle} />
          <line x1={NX} x2={NX} y1={pdY + pdLay.h} y2={gnd} stroke={res.pdnOn ? signal.low : ui.ink} strokeWidth={live(res.pdnOn)} />
          {/* ground symbol */}
          <line x1={NX - 18} x2={NX + 18} y1={gnd} y2={gnd} stroke={signal.low} strokeWidth="3" />
          <line x1={NX - 11} x2={NX + 11} y1={gnd + 6} y2={gnd + 6} stroke={signal.low} strokeWidth="2.5" />
          <line x1={NX - 4} x2={NX + 4} y1={gnd + 12} y2={gnd + 12} stroke={signal.low} strokeWidth="2" />
          <text x={NX + 26} y={gnd + 8} fontSize="12" fontWeight="800" fill={signal.low}>
            ground (0)
          </text>

          {/* truth table (on phones the inputs are buttons below and the table is left out) */}
          {!narrow && (
          <>
          <text x={TX} y={24} fontSize="12" fontWeight="800" fill={ui.ink}>
            {g.formula}
          </text>
          <text x={TX} y={40} fontSize="10.5" fill={ui.ink2}>
            click a row to set the inputs
          </text>
          {cols.map((c, i) => (
            <text key={c} x={colX(i)} y={62} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={ui.ink2}>
              {c}
            </text>
          ))}
          {rows.map((r, k) => {
            const e = evaluate(gate, r, pun);
            const yy = 70 + k * rowH;
            const isBad = e.state === 'short' || e.state === 'float';
            return (
              <g
                key={k}
                className="lg-click"
                role="button"
                tabIndex={0}
                aria-label={`Row ${g.inputs.map((n) => `${n} ${r[n]}`).join(', ')}: Y = ${e.y}`}
                onClick={() => setInputs((s) => ({ ...s, ...r }))}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    setInputs((s) => ({ ...s, ...r }));
                  }
                }}
              >
                <rect x={TX} y={yy} width={tableW} height={rowH - 2} rx="4" fill={k === current ? ui.accent : isBad ? signal.unknown : ui.paper} opacity={k === current ? 0.2 : isBad ? 0.12 : 0.6} />
                <rect className="lg-click__focus" x={TX} y={yy} width={tableW} height={rowH - 2} rx="4" fill="none" stroke={ui.accent} strokeWidth="2" />
                {g.inputs.map((n, i) => (
                  <text key={n} x={colX(i)} y={yy + rowH / 2 + 3} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={levelColor(r[n])} className="fk-num">
                    {r[n]}
                  </text>
                ))}
                <text x={colX(g.inputs.length)} y={yy + rowH / 2 + 3} textAnchor="middle" fontSize="10.5" fill={e.punOn ? signal.high : ui.ink2} fontWeight={e.punOn ? 800 : 400}>
                  {e.punOn ? 'on' : 'off'}
                </text>
                <text x={colX(g.inputs.length + 1)} y={yy + rowH / 2 + 3} textAnchor="middle" fontSize="10.5" fill={e.pdnOn ? signal.low : ui.ink2} fontWeight={e.pdnOn ? 800 : 400}>
                  {e.pdnOn ? 'on' : 'off'}
                </text>
                <text x={colX(g.inputs.length + 2)} y={yy + rowH / 2 + 3} textAnchor="middle" fontSize="11.5" fontWeight="800" fill={levelColor(e.y)} className="fk-num">
                  {e.y}
                </text>
              </g>
            );
          })}
          <text x={TX} y={H - 14} fontSize="11.5" fontWeight="700" fill={res.state === 'short' || res.state === 'float' ? signal.unknown : ui.ink}>
            {res.state === 'high' ? 'Y pulled up to VDD' : res.state === 'low' ? 'Y pulled down to ground' : res.state === 'short' ? 'VDD shorted to ground!' : 'Y connected to nothing!'}
          </text>
          </>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}

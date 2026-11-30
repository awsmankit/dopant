import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { KitStyle } from '../logic/circuitKit.jsx';
import { useWidth } from '../logic/circuitHooks.js';
import { act } from './smcAct.js';
import { bin, codeOf, encodingInfo } from './smcModel.js';

// How many flip-flops a state machine needs. The learner drags the end of the row of states to add or
// remove states; the flip-flops and the table of every code they can hold follow. Codes no state uses
// are hatched; clicking one says what a safe design does if the machine ever lands there.

const MIN_N = 2;
const MAX_N = 16;
const EXAMPLES = { 4: 'the traffic light', 5: 'the Moore 1011 detector' };
const sup = (k) => String(k).split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');

export default function EncodingFlipFlops() {
  const svgRef = useRef(null);
  const [wrapRef, width] = useWidth();
  const narrow = width < 600;
  const [N, setN] = useState(5);
  const [style, setStyle] = useState('binary');
  const [picked, setPicked] = useState(null);
  const info = encodingInfo(N, style);
  const k = info.flipFlops;
  const binary = style === 'binary';

  const W = narrow ? 360 : 780;
  const X0 = narrow ? 14 : 30;
  const SP = narrow ? 20 : 44;
  const R = narrow ? 9 : 16;
  const ROW_Y = 66;
  const FF_Y = 132;
  const perRow = narrow ? 4 : 8;
  const TW = narrow ? 76 : 84;
  const TH = 44;
  const GRID_Y = 226;
  const rows = binary ? Math.ceil(info.codes / perRow) : 0;
  const H = binary ? GRID_Y + rows * (TH + 10) + 56 : GRID_Y + 120;

  const setCount = (n) => {
    const v = Math.max(MIN_N, Math.min(MAX_N, n));
    if (v !== N) setPicked(null);
    setN(v);
  };
  const changeStyle = (s) => {
    setStyle(s);
    setPicked(null);
  };

  const ffW = binary ? (narrow ? 60 : 64) : SP - 4;
  const ffX = (i) => (binary ? X0 + i * (ffW + 14) : X0 + i * SP + SP / 2 - ffW / 2);

  return (
    <FigureFrame
      title="k flip-flops hold up to 2ᵏ states"
      kind="interactive"
      hint="Drag the orange handle at the end of the row of states. Watch the flip-flop count jump from 2 to 3 as you go from 4 states to 5. Then click a hatched code."
      caption={`Each extra flip-flop doubles the number of codes the register can hold. Binary encoding uses the fewest flip-flops, the smallest k with 2ᵏ ≥ N; one-hot uses one flip-flop per state. Either way, codes that no state uses are still possible after a glitch or a bad power-up, so a safe design sends every unused code back to the reset state.`}
      description={`${N} states in ${binary ? 'binary' : 'one-hot'} encoding need ${k} flip-flops. ${k} flip-flops can hold 2^${k} = ${info.codes} codes, so ${info.unused} codes are unused.${EXAMPLES[N] ? ` ${N} states is ${EXAMPLES[N]}.` : ''}${binary ? ` Codes: ${Array.from({ length: N }, (_, i) => `S${i} = ${codeOf(i, N, style)}`).join(', ')}.` : ''}`}
      controls={
        <>
          {narrow && (
            <>
              <Button onClick={() => setCount(N - 1)} disabled={N <= MIN_N}>
                − state
              </Button>
              <Button onClick={() => setCount(N + 1)} disabled={N >= MAX_N}>
                + state
              </Button>
            </>
          )}
          <Segmented
            label="Encoding"
            value={style}
            onChange={changeStyle}
            options={[
              { value: 'binary', label: 'Binary' },
              { value: 'onehot', label: 'One-hot' },
            ]}
          />
          <Readout label="States" value={String(N)} />
          <Readout label="Flip-flops" value={String(k)} />
          <Readout label="Unused codes" value={info.unused.toLocaleString('en-GB')} tone={info.unused ? 'bad' : 'ok'} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="States, flip-flops and codes">
          <KitStyle />
          <defs>
            <pattern id="enc-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="#fbe7e2" />
              <line x1="0" y1="0" x2="0" y2="7" stroke={ui.bad} strokeWidth="2" opacity="0.45" />
            </pattern>
          </defs>

          {/* the states */}
          <text x={X0} y={ROW_Y - R - 14} fontSize="14" fontWeight="800" fill={ui.ink}>
            {N} states{EXAMPLES[N] ? `, like ${EXAMPLES[N]}` : ''}
          </text>
          {Array.from({ length: N }, (_, i) => (
            <g key={i}>
              <circle cx={X0 + i * SP + SP / 2} cy={ROW_Y} r={R} fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
              <text x={X0 + i * SP + SP / 2} y={ROW_Y + (narrow ? 3.5 : 4.5)} textAnchor="middle" fontSize={narrow ? 10 : 12.5} fontWeight="800" fill={ui.ink} className="fk-num">
                {narrow ? i : `S${i}`}
              </text>
            </g>
          ))}
          <DragHandle
            svgRef={svgRef}
            x={X0 + N * SP + SP / 2}
            y={ROW_Y}
            axis="x"
            label="Number of states"
            valueText={`${N} states`}
            onDrag={({ x }) => setCount(Math.round((x - X0 - SP / 2) / SP))}
            onStep={(dir) => setCount(N + dir)}
          >
            <circle r={R + 4} fill={ui.accent} opacity="0.22" className="fk-drag__halo" />
            <circle r={R - 2} fill={ui.accent} stroke="#fff" strokeWidth="2" />
            <text y={narrow ? 4 : 5.5} textAnchor="middle" fontSize={narrow ? 12 : 16} fontWeight="800" fill="#fff" style={{ pointerEvents: 'none' }}>
              ↔
            </text>
          </DragHandle>

          {/* the flip-flops */}
          <text x={X0} y={FF_Y - 14} fontSize="14" fontWeight="800" fill={ui.ink}>
            {k} flip-flop{k > 1 ? 's' : ''} {binary ? `(2${sup(k)} = ${info.codes} codes)` : '(one per state)'}
          </text>
          {Array.from({ length: k }, (_, i) => (
            <g key={i}>
              <rect x={ffX(i)} y={FF_Y} width={ffW} height={40} rx="6" fill="#fffaf0" stroke={ui.ink} strokeWidth="1.6" />
              <path d={`M${ffX(i)},${FF_Y + 26} l7,6 l-7,6`} fill="none" stroke={ui.ink} strokeWidth="1.2" />
              <text x={ffX(i) + ffW / 2} y={FF_Y + 25} textAnchor="middle" fontSize={binary ? 13 : narrow ? 8 : 11} fontWeight="800" fill={ui.ink2}>
                {binary ? `FF ${k - 1 - i}` : narrow ? '' : `S${i}`}
              </text>
            </g>
          ))}
          {binary && !narrow && (
            <text x={ffX(k - 1) + ffW + 16} y={FF_Y + 25} fontSize="12" fill={ui.ink2}>
              {k > 1 ? `${2 ** (k - 1)} codes would be too few for ${N}` : ''}
            </text>
          )}

          {/* the codes */}
          {binary ? (
            <>
              <text x={X0} y={GRID_Y - 14} fontSize="14" fontWeight="800" fill={ui.ink}>
                every code {k} flip-flops can hold
              </text>
              {Array.from({ length: info.codes }, (_, c) => {
                const col = c % perRow;
                const row = Math.floor(c / perRow);
                const x = X0 + col * (TW + 8);
                const y = GRID_Y + row * (TH + 10);
                const used = c < N;
                const on = picked === c;
                const body = (
                  <>
                    <rect x={x} y={y} width={TW} height={TH} rx="7" fill={used ? '#fffaf0' : 'url(#enc-hatch)'} stroke={on ? ui.bad : used ? ui.ink2 : ui.bad} strokeWidth={on ? 2.6 : 1.3} />
                    <text x={x + TW / 2} y={y + 18} textAnchor="middle" fontSize="13" fontWeight="800" fill={used ? ui.ink : ui.bad} className="fk-num">
                      {bin(c, k)}
                    </text>
                    <text x={x + TW / 2} y={y + 35} textAnchor="middle" fontSize="11.5" fontWeight={used ? 800 : 600} fill={used ? ui.accent : ui.bad}>
                      {used ? `S${c}` : 'unused'}
                    </text>
                  </>
                );
                if (used) return <g key={c}>{body}</g>;
                return (
                  <g key={c} className="lg-click" role="button" tabIndex={0} aria-pressed={on} aria-label={`Unused code ${bin(c, k)}`} {...act(() => setPicked(on ? null : c))}>
                    {body}
                    <rect className="lg-click__focus" x={x - 3} y={y - 3} width={TW + 6} height={TH + 6} rx="9" fill="none" stroke={ui.accent} strokeWidth="2.5" />
                  </g>
                );
              })}
              <text x={X0} y={GRID_Y + rows * (TH + 10) + 18} fontSize="12.5" fontWeight={picked === null ? 400 : 800} fill={picked === null ? ui.ink2 : ui.bad}>
                {picked === null
                  ? info.unused
                    ? `${info.unused} unused code${info.unused > 1 ? 's' : ''}: click one.`
                    : `${N} states fill all ${info.codes} codes: none unused.`
                  : `${bin(picked, k)} is never used, but a glitch can still put the register there.`}
              </text>
              {picked !== null && (
                <text x={X0} y={GRID_Y + rows * (TH + 10) + 38} fontSize="12.5" fill={ui.ink}>
                  {narrow ? 'Safe design: its next state is S0 (reset).' : 'Safe design: give it a next state anyway, S0 (the reset state), so the machine recovers.'}
                </text>
              )}
            </>
          ) : (
            <>
              <text x={X0} y={GRID_Y - 14} fontSize="14" fontWeight="800" fill={ui.ink}>
                {N} flip-flops can hold 2{sup(N)} = {info.codes.toLocaleString('en-GB')} codes
              </text>
              <rect x={X0} y={GRID_Y} width={W - 2 * X0} height={30} rx="6" fill="url(#enc-hatch)" stroke={ui.bad} strokeWidth="1.3" />
              <rect x={X0} y={GRID_Y} width={Math.max(6, ((W - 2 * X0) * N) / info.codes)} height={30} rx="4" fill={ui.accent} />
              <text x={X0} y={GRID_Y + 50} fontSize="12.5" fill={ui.ink}>
                <tspan fontWeight="800" fill={ui.accent}>
                  {N} used
                </tspan>{' '}
                (exactly one 1, such as {codeOf(0, Math.min(N, 6), 'onehot')}
                {N > 6 ? '…' : ''}),{' '}
                <tspan fontWeight="800" fill={ui.bad}>
                  {info.unused.toLocaleString('en-GB')} unused
                </tspan>
              </text>
              <text x={X0} y={GRID_Y + 72} fontSize="12.5" fill={ui.ink2}>
                {narrow ? 'Reading one bit tells you the state.' : 'More flip-flops, but reading one bit tells you the state: very little logic.'}
              </text>
              <text x={X0} y={GRID_Y + 96} fontSize="12" fill={ui.ink2}>
                The bar is to scale: used codes against all codes.
              </text>
            </>
          )}
        </svg>
      </div>
    </FigureFrame>
  );
}

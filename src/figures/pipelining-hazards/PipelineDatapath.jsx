import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { useWidth, STAGE_COLOR, pressable } from './chartUtils.js';
import { STAGES, REG_OVERHEAD_PS, CLK_TO_Q_PS, SETUP_PS, clockPeriod } from './perfModel.js';

// Aha: registers between the stages let five instructions be in the datapath at once, one per stage,
// and every stage gets the same clock period, so the slowest stage (a memory, 200 ps) plus the
// register overhead (90 ps) sets it for all. The learner clicks the clock to move the instructions
// along, and clicks a stage to see its work, its delay and the control signals it uses.

const PROGRAM = ['lw x1, 0(x2)', 'add x3, x4, x5', 'sub x6, x7, x8', 'or x9, x10, x11', 'and x12, x13, x14', 'xor x15, x16, x17', 'slt x18, x19, x20', 'sw x21, 4(x2)', 'addi x22, x0, 1'];
const TOKEN_COLOR = ['#2457b5', '#2a6b43', '#8e1f6b', '#b38600', '#d9621f', '#6a4a33', '#2457b5', '#2a6b43', '#8e1f6b'];
const TC = clockPeriod();
const MAX_CYCLE = PROGRAM.length + 4;

export default function PipelineDatapath() {
  const [wrapRef, width] = useWidth(800);
  const [cycle, setCycle] = useState(5);
  const [sel, setSel] = useState('EX');

  const narrow = width < 560;
  const W = Math.max(320, Math.min(900, width));
  const regW = narrow ? 7 : 12;
  const clockW = narrow ? 0 : 70;
  const x0 = clockW + 4;
  const stageW = (W - x0 - 6 * regW - 6) / 5;
  const stageX = (k) => x0 + regW + k * (stageW + regW);
  const fs = narrow ? 10.5 : 12.5;

  const boxY = narrow ? 52 : 40;
  const boxH = narrow ? 92 : 96;
  const barTop = boxY + boxH + 46;
  const barH = narrow ? 120 : 140; // 0 to 300 ps
  const yPs = (ps) => barTop + barH - (ps / 300) * barH;
  const H = barTop + barH + (narrow ? 30 : 34);

  const tick = () => setCycle(cycle >= MAX_CYCLE ? 1 : cycle + 1);
  const instAt = (k) => {
    const i = cycle - 1 - k;
    return i >= 0 && i < PROGRAM.length ? i : null;
  };
  const s = STAGES.find((st) => st.id === sel);
  const inSel = instAt(STAGES.indexOf(s));
  const inFlight = STAGES.filter((_, k) => instAt(k) !== null).length;

  return (
    <FigureFrame
      title="Five stages, with registers between them"
      kind="interactive"
      hint="Click the clock to move every instruction one stage on. Click a stage to see what it does."
      caption={`Each pipeline register holds one instruction's values and control signals until the next clock edge, so five instructions are in flight at once. The clock period is set by the slowest stage: ${Math.max(...STAGES.map((x) => x.ps))} ps of memory plus ${REG_OVERHEAD_PS} ps of register overhead = ${TC} ps. Faster stages wait.`}
      illustrative="Harris and Harris's textbook element delays; the split into stages is this chapter's model, not a real processor."
      description={`Five stages left to right, IF, ID, EX, MEM, WB, with pipeline registers IF/ID, ID/EX, EX/MEM and MEM/WB between them. Cycle ${cycle}: ${STAGES.map((st, k) => `${st.id} holds ${instAt(k) === null ? 'nothing' : PROGRAM[instAt(k)]}`).join('; ')}. Stage delays: ${STAGES.map((st) => `${st.id} ${st.ps} ps`).join(', ')}, each plus ${REG_OVERHEAD_PS} ps register overhead; clock period ${TC} ps. Selected: ${s.name} (${s.id}), ${s.work}`}
      controls={
        <>
          <Readout label="Cycle" value={String(cycle)} />
          <Readout label="In flight" value={`${inFlight} instructions`} />
          <Readout label="Clock period" value={`${TC} ps`} />
          <Button onClick={tick} primary>
            Clock tick
          </Button>
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The five-stage pipeline">
          {/* the clock: click it to advance */}
          {narrow ? (
            <g {...pressable(tick)} aria-label={`Clock: cycle ${cycle}. Press to advance one cycle.`}>
              <rect x={4} y={6} width={150} height={30} rx={15} fill="#fff3df" stroke={ui.accent} strokeWidth="1.6" />
              <path d="M16,28 h8 v-14 h10 v14 h10 v-14 h8" fill="none" stroke={ui.accent} strokeWidth="2" />
              <text x={62} y={26} fontSize={12.5} fontWeight="800" fill={ui.ink}>
                clock: tick
              </text>
              <rect x={1} y={3} width={156} height={36} rx={18} fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
            </g>
          ) : (
            <g {...pressable(tick)} aria-label={`Clock: cycle ${cycle}. Press to advance one cycle.`}>
              <rect x={4} y={boxY + 10} width={60} height={76} rx={10} fill="#fff3df" stroke={ui.accent} strokeWidth="1.6" />
              <path d={`M12,${boxY + 50} h8 v-16 h12 v16 h12 v-16 h8`} fill="none" stroke={ui.accent} strokeWidth="2.2" />
              <text x={34} y={boxY + 70} textAnchor="middle" fontSize={12} fontWeight="800" fill={ui.ink}>
                clock
              </text>
              <text x={34} y={boxY + 26} textAnchor="middle" fontSize={11} fill={ui.ink2}>
                click
              </text>
              <rect x={1} y={boxY + 7} width={66} height={82} rx={12} fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
            </g>
          )}

          {/* pipeline registers (the first is the PC) */}
          {['PC', 'IF/ID', 'ID/EX', 'EX/MEM', 'MEM/WB'].map((n, k) => {
            const rx = x0 + k * (stageW + regW);
            return (
              <g key={n}>
                <rect x={rx} y={boxY - 8} width={regW} height={boxH + 16} rx={2} fill="#e9d8bc" stroke={ui.ink} strokeWidth="1.3" />
                <path d={`M${rx + 1},${boxY + boxH + 8} l${regW / 2 - 1},-6 l${regW / 2 - 1},6`} fill="none" stroke={ui.ink} strokeWidth="1" />
                {!narrow && (
                  <text x={rx + regW / 2} y={boxY - 14} textAnchor="middle" fontSize={10.5} fontWeight="700" fill={ui.ink2}>
                    {n}
                  </text>
                )}
              </g>
            );
          })}

          {/* write-back wire into the register file, which lives in ID */}
          <path
            d={`M${stageX(4) + stageW - 6},${boxY + boxH - 6} V${boxY + boxH + 22} H${stageX(1) + stageW / 2} V${boxY + boxH}`}
            fill="none"
            stroke={STAGE_COLOR.WB}
            strokeWidth="1.8"
            strokeDasharray="5 3"
          />
          {!narrow && (
            <text x={(stageX(1) + stageX(4)) / 2 + 40} y={boxY + boxH + 36} textAnchor="middle" fontSize={10.5} fill={ui.ink2}>
              WB writes the result into the register file, which ID reads
            </text>
          )}

          {STAGES.map((st, k) => {
            const sx = stageX(k);
            const i = instAt(k);
            const on = sel === st.id;
            return (
              <g key={st.id} {...pressable(() => setSel(st.id))} aria-label={`${st.name} stage (${st.id}), ${st.ps} ps${i === null ? ', empty' : `, holding ${PROGRAM[i]}`}. Press to show details.`} aria-pressed={on}>
                <rect x={sx + 2} y={boxY} width={stageW - 4} height={boxH} rx={7} fill={on ? '#fff3df' : '#fffaf0'} stroke={on ? ui.accent : STAGE_COLOR[st.id]} strokeWidth={on ? 2.6 : 1.5} />
                <rect x={sx + 2} y={boxY} width={stageW - 4} height={narrow ? 20 : 24} rx={7} fill={STAGE_COLOR[st.id]} fillOpacity="0.2" />
                <text x={sx + stageW / 2} y={boxY + (narrow ? 14 : 17)} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ui.ink}>
                  {st.id}
                </text>
                {!narrow && (
                  <text x={sx + stageW / 2} y={boxY + 40} textAnchor="middle" fontSize={11} fill={ui.ink2}>
                    {st.name.toLowerCase()}
                  </text>
                )}
                {i !== null ? (
                  <g>
                    <rect x={sx + 6} y={boxY + (narrow ? 34 : 52)} width={stageW - 12} height={narrow ? 40 : 32} rx={6} fill={TOKEN_COLOR[i]} fillOpacity="0.15" stroke={TOKEN_COLOR[i]} strokeWidth="1.4" />
                    {narrow ? (
                      <>
                        <text x={sx + stageW / 2} y={boxY + 51} textAnchor="middle" fontSize={11} fontWeight="800" fill={TOKEN_COLOR[i]} style={{ fontFamily: 'var(--mono)' }}>
                          {PROGRAM[i].split(' ')[0]}
                        </text>
                        <text x={sx + stageW / 2} y={boxY + 66} textAnchor="middle" fontSize={9.5} fill={ui.ink2}>
                          #{i + 1}
                        </text>
                      </>
                    ) : (
                      <text x={sx + stageW / 2} y={boxY + 72} textAnchor="middle" fontSize={stageW < 130 ? 10.5 : 12} fontWeight="700" fill={TOKEN_COLOR[i]} style={{ fontFamily: 'var(--mono)' }}>
                        {PROGRAM[i]}
                      </text>
                    )}
                  </g>
                ) : (
                  <text x={sx + stageW / 2} y={boxY + (narrow ? 58 : 72)} textAnchor="middle" fontSize={11} fill={ui.ink2} fontStyle="italic">
                    empty
                  </text>
                )}
                <rect x={sx - 1} y={boxY - 3} width={stageW + 2} height={boxH + 6} rx={9} fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
              </g>
            );
          })}

          {/* stage delay bars against the clock period */}
          <text x={narrow ? 4 : x0} y={barTop - 12} fontSize={fs} fontWeight="800" fill={ui.ink}>
            Time each stage needs (ps)
          </text>
          {[0, 100, 200, 300].map((v) => (
            <line key={v} x1={x0} x2={W - 4} y1={yPs(v)} y2={yPs(v)} stroke={ui.grid} />
          ))}
          {!narrow &&
            [0, 100, 200, 300].map((v) => (
              <text key={v} x={x0 - 6} y={yPs(v) + 4} textAnchor="end" fontSize={10.5} fill={ui.ink2} className="fk-num">
                {v}
              </text>
            ))}
          {STAGES.map((st, k) => {
            const bx = stageX(k) + stageW * 0.22;
            const bw = stageW * 0.56;
            const slow = st.ps + REG_OVERHEAD_PS === TC;
            return (
              <g key={st.id}>
                <rect x={bx} y={yPs(st.ps)} width={bw} height={yPs(0) - yPs(st.ps)} fill={STAGE_COLOR[st.id]} fillOpacity={sel === st.id ? 0.7 : 0.45} />
                <rect x={bx} y={yPs(st.ps + REG_OVERHEAD_PS)} width={bw} height={yPs(st.ps) - yPs(st.ps + REG_OVERHEAD_PS)} fill="url(#ph-hatch)" stroke={ui.ink2} strokeWidth="0.8" />
                {!slow && (
                  <rect x={bx} y={yPs(TC)} width={bw} height={yPs(st.ps + REG_OVERHEAD_PS) - yPs(TC)} fill="none" stroke={ui.ink2} strokeDasharray="2 3" />
                )}
                <text x={bx + bw / 2} y={yPs(st.ps) + 14} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={ui.ink}>
                  {st.ps}
                </text>
                {TC - st.ps - REG_OVERHEAD_PS >= 50 && !narrow && (
                  <text x={bx + bw / 2} y={yPs(TC) + 12} textAnchor="middle" fontSize={10} fill={ui.ink2} fontStyle="italic">
                    waits
                  </text>
                )}
              </g>
            );
          })}
          <line x1={x0} x2={W - 4} y1={yPs(TC)} y2={yPs(TC)} stroke={ui.accent} strokeWidth="2.2" />
          <text x={W - 6} y={yPs(TC) - 6} textAnchor="end" fontSize={fs} fontWeight="800" fill={ui.accent}>
            clock period {TC} ps
          </text>
          <g transform={`translate(${narrow ? 4 : x0} ${H - 10})`} fontSize={fs - 1} fill={ui.ink2}>
            <rect x={0} y={-10} width={12} height={12} fill="url(#ph-hatch)" stroke={ui.ink2} strokeWidth="0.8" />
            <text x={18} y={0}>
              register overhead {CLK_TO_Q_PS} + {SETUP_PS} = {REG_OVERHEAD_PS} ps
            </text>
          </g>
          <defs>
            <pattern id="ph-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" stroke={ui.ink2} strokeWidth="1.6" opacity="0.45" />
            </pattern>
          </defs>
        </svg>
        <div className="fk-panel" aria-live="polite">
          <p className="fk-panel__title">
            {s.id}: {s.name}
          </p>
          <p>{s.work}</p>
          <p className="fk-panel__meta">
            Delay: {s.delay}. {s.id === 'ID' ? 'The control unit makes every control signal here; they ride along in the pipeline registers to the stage that uses them.' : `Control signals used here: ${s.control.length ? s.control.join(', ') : 'none'}.`}
            {inSel !== null ? ` Now holding ${PROGRAM[inSel]}.` : ''}
          </p>
        </div>
      </div>
    </FigureFrame>
  );
}

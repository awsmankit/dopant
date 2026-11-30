import { useMemo, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { SvgSwitch, StageCell, ChartDefs } from './parts.jsx';
import { useWidth } from './chartUtils.js';
import { simulate, countLine } from './pipelineModel.js';

// Aha: the pipeline keeps fetching the next instructions while the branch is still being decided in EX.
// If the branch is taken, those two are thrown away (flushed) and the target starts two cycles late.
// The learner flips the branch outcome on the chart itself.

const BRANCH = 'beq x5, x6, skip';
const SHADOW = ['addi x3, x0, 1', 'addi x4, x0, 2'];
const TARGET = 'or x7, x8, x9';
const COLS = 9;

function trace(taken) {
  return [{ text: BRANCH, taken, wrongPath: SHADOW }, ...(taken ? [] : SHADOW), TARGET];
}

export default function BranchFlush() {
  const [wrapRef, width] = useWidth(800);
  const [taken, setTaken] = useState(true);
  const r = useMemo(() => simulate(trace(taken)), [taken]);

  const narrow = width < 560;
  const W = Math.max(320, Math.min(900, width));
  const labelW = narrow ? 0 : 190;
  const padR = 8;
  const top = narrow ? 76 : 70;
  const rowH = narrow ? 46 : 46;
  const cellTop = narrow ? 20 : 9;
  const cellH = narrow ? 22 : 28;
  const colW = (W - labelW - padR) / COLS;
  const fs = narrow ? 10.5 : 12.5;
  const cx = (c) => labelW + (c - 1) * colW;

  // Rows in fetch order: the branch, then what was fetched behind it (flushed or kept), then the target.
  const rows = [
    { text: `${BRANCH}`, cells: r.rows[0].cells, kind: 'branch' },
    ...(taken
      ? r.wrong.map((w) => ({ text: w.text, cells: w.cells, kind: 'wrong', flushedAt: w.flushedAt }))
      : r.rows.slice(1, 3).map((row) => ({ text: row.inst.text, cells: row.cells, kind: 'kept' }))),
    { text: `skip: ${TARGET}`, cells: r.rows[r.rows.length - 1].cells, kind: 'target' },
  ];
  const gridBottom = top + rows.length * rowH;
  const H = gridBottom + (narrow ? 62 : 60);
  const useful = r.rows.length;
  const fetched = useful + r.wrong.length;

  const exCycle = 3; // the branch is decided in EX, cycle 3
  const targetRow = rows.length - 1;
  const targetY = top + targetRow * rowH + cellTop;

  return (
    <FigureFrame
      title="A taken branch throws away two instructions"
      kind="interactive"
      hint="Click the switch to make the branch taken or not taken, and watch the two instructions behind it."
      caption="The branch is decided in EX, in cycle 3. By then the pipeline has already fetched the next two instructions. If the branch is taken they are flushed (thrown away) and the target is fetched in cycle 4: two cycles lost. Not taken, nothing is lost."
      illustrative="the chapter's five-stage pipeline, which resolves branches in EX and always fetches the next instruction in order (predict not taken)."
      description={`Pipeline chart, cycles 1 to ${COLS}. The branch ${BRANCH} is ${taken ? 'taken' : 'not taken'}. ${
        taken
          ? 'The two instructions after it are fetched in cycles 2 and 3, then flushed at the end of cycle 3, when the branch in EX is found to be taken. The target or is fetched in cycle 4, two cycles later than it would follow a non-branch instruction.'
          : 'The two instructions after it are the right ones, so they continue, and the or follows them with no lost cycles.'
      } ${countLine(r)}.`}
      controls={
        <>
          <Readout label="Total" value={`${r.cycles} cycles`} />
          <Readout label="Useful instructions" value={`${useful} of ${fetched} fetched`} tone={taken ? 'bad' : 'good'} />
          <Readout label="Lost to the flush" value={`${taken ? 2 : 0} cycles`} tone={taken ? 'bad' : 'good'} />
        </>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Pipeline chart of a branch">
          <ChartDefs />
          <SvgSwitch x={narrow ? 8 : 10} y={8} on={taken} label="Branch taken" onToggle={() => setTaken(!taken)} fs={narrow ? 12 : 13} />

          {/* EX column of the branch: where the outcome becomes known */}
          <rect x={cx(exCycle)} y={top - 22} width={colW} height={gridBottom - top + 22} fill={ui.accent} opacity="0.1" />
          {Array.from({ length: COLS }, (_, i) => i + 1).map((c) => (
            <text key={c} x={cx(c) + colW / 2} y={top - 8} textAnchor="middle" fontSize={fs} fill={c === exCycle ? ui.accent : ui.ink2} fontWeight={c === exCycle ? 800 : 500} className="fk-num">
              {c}
            </text>
          ))}
          {!narrow && (
            <text x={labelW - 8} y={top - 8} textAnchor="end" fontSize={fs - 1} fill={ui.ink2}>
              cycle
            </text>
          )}
          {Array.from({ length: COLS + 1 }, (_, i) => (
            <line key={i} x1={labelW + i * colW} x2={labelW + i * colW} y1={top} y2={gridBottom} stroke={ui.grid} />
          ))}

          {rows.map((row, k) => {
            const y = top + k * rowH;
            const wrong = row.kind === 'wrong';
            const cells = Object.entries(row.cells).map(([c, cell]) => [Number(c), cell]);
            return (
              <g key={`${row.kind}${k}`}>
                <line x1={0} x2={W - padR} y1={y} y2={y} stroke={ui.grid} />
                <text
                  x={narrow ? 4 : 6}
                  y={narrow ? y + 14 : y + rowH / 2 + 4.5}
                  fontSize={narrow ? 12 : 13}
                  style={{ fontFamily: 'var(--mono)' }}
                  fill={wrong ? ui.bad : ui.ink}
                  fontWeight="600"
                  textDecoration={wrong ? 'line-through' : undefined}
                >
                  {row.text}
                </text>
                {cells.map(([c, cell]) => (
                  <StageCell key={c} x={cx(c)} y={y + cellTop} w={colW} h={cellH} stage={cell.stage} held={!!cell.held} fs={fs - 1} faded={wrong} />
                ))}
                {wrong && (
                  <g>
                    <line x1={cx(Number(cells[0][0])) + 4} x2={cx(row.flushedAt + 1)} y1={y + cellTop + cellH / 2} y2={y + cellTop + cellH / 2} stroke={ui.bad} strokeWidth="2.4" />
                    <text x={cx(row.flushedAt + 1) + 4} y={y + cellTop + cellH / 2 + 4.5} fontSize={fs} fontWeight="800" fill={ui.bad}>
                      flushed
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          <line x1={0} x2={W - padR} y1={gridBottom} y2={gridBottom} stroke={ui.grid} />

          {taken && (
            <g pointerEvents="none">
              {/* where the target would start if nothing were lost: right behind the branch, in cycle 2 */}
              {[2, 3].map((c) => (
                <rect key={c} x={cx(c) + 3} y={targetY} width={colW - 6} height={cellH} rx={4} fill="none" stroke={ui.ink2} strokeDasharray="3 3" />
              ))}
              <line x1={cx(2) + 6} x2={cx(4) - 3} y1={targetY + cellH + 7} y2={targetY + cellH + 7} stroke={ui.bad} strokeWidth="2" markerEnd="url(#ph-arrow-bad)" />
              <text x={cx(2) + 6} y={targetY + cellH + 22} fontSize={fs} fontWeight="800" fill={ui.bad}>
                2 cycles lost
              </text>
              {/* the redirect: decided in EX at cycle 3, the target is fetched in cycle 4 */}
              <path
                d={`M${cx(exCycle) + colW / 2},${top + cellTop + cellH} C${cx(exCycle) + colW / 2},${targetY - 30} ${cx(4) + colW / 2},${targetY - 34} ${cx(4) + colW / 2},${targetY - 2}`}
                fill="none"
                stroke={ui.accent}
                strokeWidth="2.2"
                markerEnd="url(#ph-arrow)"
              />
            </g>
          )}
          <text x={narrow ? 4 : labelW} y={H - 10} fontSize={narrow ? 13 : 15} fontWeight="800" fill={ui.ink} className="fk-num">
            {countLine(r)}
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}

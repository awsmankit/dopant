import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { CodeLine, CodePanel, FlipFlopBox, LineStyle } from '../verilog-systemverilog-basics/hdlParts.jsx';
import { CODE_INK, MONO } from '../verilog-systemverilog-basics/hdlStyle.js';
import { SHIFT_INPUT, SHIFT_LINES, SHIFT_YOSYS_BLOCKING, shiftHardware, shiftRun } from './rtlModel.js';

// Three lines in a clocked block. The learner drags the lines into any order and switches the
// operator between <= and =. The drawing is the chain of flip-flops Yosys kept for that exact code;
// the table runs the code on the input 1, 0, 1, 1, 0.

const LINE_H = 30;

function DragLine({ index, line, op, onMove, onOp, count }) {
  // Window listeners, so the drag survives React moving this line in the DOM.
  const live = useRef({ index });
  useEffect(() => {
    live.current.index = index;
  }, [index]);
  const onPointerDown = (e) => {
    e.preventDefault();
    const y0 = e.clientY;
    const i0 = index;
    const move = (ev) => {
      const target = Math.max(0, Math.min(count - 1, i0 + Math.round((ev.clientY - y0) / LINE_H)));
      if (target !== live.current.index) onMove(live.current.index, target);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const onKeyDown = (e) => {
    if (e.key === 'ArrowUp' && index > 0) {
      e.preventDefault();
      onMove(index, index - 1);
    } else if (e.key === 'ArrowDown' && index < count - 1) {
      e.preventDefault();
      onMove(index, index + 1);
    }
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', height: LINE_H, gap: 6, padding: '0 6px' }}>
      <span aria-hidden="true" style={{ width: '2ch', textAlign: 'right', opacity: 0.5 }}>
        {index + 2}
      </span>
      <button
        type="button"
        className="hdl-line"
        aria-label={`Line ${index + 2}: ${line.lhs} ${op} ${line.rhs}. Drag, or use the up and down arrow keys, to move it.`}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        style={{ cursor: 'grab', touchAction: 'none', border: `1px dashed ${ui.accentSoft}`, borderRadius: 5, background: 'transparent', color: CODE_INK, font: 'inherit', padding: '1px 6px', display: 'flex', gap: 6, alignItems: 'center' }}
      >
        <span aria-hidden="true" style={{ color: ui.accentSoft }}>⇅</span>
        <span style={{ whiteSpace: 'pre' }}>{`${line.lhs.padEnd(2)} `}</span>
      </button>
      <button
        type="button"
        className="hdl-line"
        onClick={onOp}
        aria-label={`Operator ${op}. Click to switch all three lines to ${op === '<=' ? '= (blocking)' : '<= (nonblocking)'}.`}
        style={{ border: `1.5px solid ${ui.accent}`, borderRadius: 5, background: 'rgba(217,98,31,0.25)', color: '#fff', font: 'inherit', fontWeight: 800, padding: '1px 6px', cursor: 'pointer', minWidth: '3.2ch' }}
      >
        {op}
      </button>
      <span style={{ whiteSpace: 'pre' }}>{`${line.rhs};`}</span>
    </div>
  );
}

export default function ShiftAssign() {
  const [order, setOrder] = useState([0, 1, 2]);
  const [blocking, setBlocking] = useState(false);
  const op = blocking ? '=' : '<=';
  const chain = shiftHardware(order, blocking);
  const rows = shiftRun(order, blocking);
  const key = order.join('');
  const yosysFlops = blocking ? SHIFT_YOSYS_BLOCKING[key] : 3;
  const ok = chain.length === 3;

  const move = (from, to) =>
    setOrder((o) => {
      const n = [...o];
      const [x] = n.splice(from, 1);
      n.splice(to, 0, x);
      return n;
    });
  const toggleOp = () => setBlocking((b) => !b);

  // Hardware geometry (viewBox 0 0 340 140).
  const BW = 50;
  const BH = 52;
  const gap = 100;
  const x0 = 64;
  const by = 26;
  const codeText = order.map((i) => `${SHIFT_LINES[i].lhs} ${op} ${SHIFT_LINES[i].rhs};`).join(' ');

  return (
    <FigureFrame
      title="Same three lines, one to three flip-flops"
      kind="interactive"
      hint="Drag the lines into a different order, then click an operator to switch between <= and =."
      caption="With <= every register loads the value from before the edge, so any order gives the same three-stage shift register. With = each line sees the lines above it, so the order decides the hardware."
      description={`Code: always_ff @(posedge clk) begin ${codeText} end. Yosys kept ${yosysFlops} flip-flop${yosysFlops > 1 ? 's' : ''}: ${chain.map((g, i) => `flip-flop ${i + 1} drives ${g.names.join(' and ')}, loaded from ${i === 0 ? 'd' : `flip-flop ${i}`}`).join('; ')}. For d = 1, 0, 1, 1, 0 the registers q1 q2 q3 after each edge are ${rows.map((q) => `${q.q1}${q.q2}${q.q3}`).join(', ')}.`}
    >
      <LineStyle />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, padding: '10px 12px 0', alignItems: 'center' }}>
        <CodePanel label="A clocked block whose three lines can be reordered" title={blocking ? 'Blocking =: order matters' : 'Nonblocking <=: order does not matter'} style={{ flex: '1 1 230px' }}>
          <CodeLine n={1}>always_ff @(posedge clk) begin</CodeLine>
          {order.map((li, idx) => (
            <DragLine key={li} index={idx} line={SHIFT_LINES[li]} op={op} onMove={move} onOp={toggleOp} count={order.length} />
          ))}
          <CodeLine n={5}>end</CodeLine>
        </CodePanel>

        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <svg className="fk-svg" viewBox="0 0 340 140" role="img" aria-label={`Yosys kept ${chain.length} flip-flops in a chain from d.`} style={{ maxWidth: 460 }}>
            <text x={10} y={by + 20} fontSize="13" fontWeight="800" fill={ui.ink} style={{ fontFamily: MONO }}>
              d
            </text>
            {chain.map((g, i) => {
              const x = x0 + i * gap;
              const fromX = i === 0 ? 24 : x0 + (i - 1) * gap + BW;
              return (
                <g key={g.names.join()}>
                  <line x1={fromX} y1={by + 16} x2={x} y2={by + 16} stroke={ui.ink} strokeWidth="2" />
                  <FlipFlopBox x={x} y={by} w={BW} h={BH} highlight={g.names.length > 1} />
                  <line x1={x + BW / 2} y1={by + BH} x2={x + BW / 2} y2={112} stroke={ui.ink2} strokeWidth="1.2" />
                  <text x={x + BW / 2} y={by - 8} textAnchor="middle" fontSize="12" fontWeight="800" fill={g.names.length > 1 ? ui.accent : ui.ink} style={{ fontFamily: MONO }}>
                    {g.names.join(' = ')}
                  </text>
                </g>
              );
            })}
            {(() => {
              const last = x0 + (chain.length - 1) * gap + BW;
              return <line x1={last} y1={by + 16} x2={Math.min(last + 26, 336)} y2={by + 16} stroke={ui.ink} strokeWidth="2" />;
            })()}
            <line x1={36} y1={112} x2={x0 + (chain.length - 1) * gap + BW / 2} y2={112} stroke={ui.ink2} strokeWidth="1.2" />
            <text x={10} y={116} fontSize="11" fontWeight="700" fill={ui.ink2} style={{ fontFamily: MONO }}>
              clk
            </text>
            <text x={334} y={134} textAnchor="end" fontSize="11" fontWeight="700" fill={ui.ink2}>
              flip-flops Yosys kept
            </text>
          </svg>
        </div>
      </div>

      <div className={`fk-panel fk-panel--${ok ? 'ok' : 'bad'}`} aria-live="polite">
        <p className="fk-panel__title">
          Yosys kept {yosysFlops} × <code>$_DFF_P_</code>
          {ok ? ': a shift register' : ': not a shift register'}
        </p>
        <p>
          {ok
            ? blocking
              ? 'This order happens to work: each line reads its source before the line that changes it. Move one line and it breaks. Verilator -Wall still warns BLKSEQ.'
              : 'Every right-hand side is read before any register changes, as real flip-flops do.'
            : `${chain.filter((g) => g.names.length > 1).map((g) => g.names.join(' and ')).join('; ')} load the same value, so Yosys merged them into one flip-flop. Verilator -Wall warns BLKSEQ: blocking assignment in sequential logic.`}
        </p>
      </div>

      <div style={{ overflowX: 'auto', padding: '4px 12px 6px' }}>
        <table className="fk-num" style={{ borderCollapse: 'collapse', fontSize: 13, margin: '0 auto' }} aria-label="Register values after each clock edge">
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '2px 8px', color: ui.ink2 }}>after edge</th>
              {rows.map((_, i) => (
                <th key={i} style={{ padding: '2px 8px', color: ui.ink2 }}>
                  {i + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ padding: '2px 8px', fontFamily: MONO }}>d before</td>
              {SHIFT_INPUT.map((d, i) => (
                <td key={i} style={{ padding: '2px 8px', textAlign: 'center' }}>
                  {d}
                </td>
              ))}
            </tr>
            {['q1', 'q2', 'q3'].map((q) => (
              <tr key={q} style={{ borderTop: `1px solid ${ui.grid}` }}>
                <td style={{ padding: '2px 8px', fontFamily: MONO, fontWeight: 800 }}>{q}</td>
                {rows.map((r, i) => (
                  <td key={i} style={{ padding: '2px 8px', textAlign: 'center', fontWeight: 800, color: r[q] ? ui.accent : ui.blue }}>
                    {r[q]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </FigureFrame>
  );
}

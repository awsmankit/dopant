import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { KitStyle } from '../logic/circuitKit.jsx';
import { ORDERS, allPairs, cellRow, mintermText, neighbours, rowBits } from './boolModel.js';

// Aha: a Karnaugh map only works because side-by-side cells differ in exactly one input. That needs the
// Gray order 00, 01, 11, 10 on the axis. In plain binary order (00, 01, 10, 11) some neighbours differ
// in two inputs, so grouping them would be wrong.

const W = 420;
const MX = 84;
const MY = 92;
const CW = 72;
const CH = 58;

const code = (n) => rowBits(n, 2).join('');

export default function KmapGrayNeighbours() {
  const [orderName, setOrderName] = useState('gray');
  const [sel, setSel] = useState([0, 1]);
  const order = ORDERS[orderName];
  const pairs = allPairs(order);
  const good = pairs.filter((p) => p.differ === 1).length;
  const nbs = neighbours(sel[0], sel[1], order);
  const here = cellRow(sel[0], sel[1], order);
  const H = MY + 2 * CH + 96;
  const toggleOrder = () => setOrderName(orderName === 'gray' ? 'binary' : 'gray');
  const nbOf = (r, c) => nbs.find((n) => n.r === r && n.c === c);
  const pairColour = (d) => (d === 1 ? ui.ok : ui.bad);

  return (
    <FigureFrame
      title="Neighbours differ in one input"
      kind="interactive"
      hint="Click a cell to see its neighbours, then click the BC labels to switch the column order to plain binary."
      caption="On a Karnaugh map each cell is one row of the truth table. In Gray order (00, 01, 11, 10) every neighbour, including round the wrapped edge, differs in exactly one input, so neighbouring 1s can merge. Binary order breaks this at two seams."
      description={`A 3-input map: rows A = 0 and 1, columns BC in ${orderName} order ${order.map(code).join(', ')}. ${good} of 12 neighbour pairs differ in one input. The chosen cell A B C = ${rowBits(here, 3).join('')} has neighbours ${nbs
        .map((n) => `${rowBits(cellRow(n.r, n.c, order), 3).join('')} (${n.side}, ${n.differ} input${n.differ > 1 ? 's' : ''} differ)`)
        .join(', ')}.`}
      controls={
        <>
          <Segmented
            label="Column order"
            value={orderName}
            options={[
              { value: 'gray', label: 'Gray 00 01 11 10' },
              { value: 'binary', label: 'Binary 00 01 10 11' },
            ]}
            onChange={setOrderName}
          />
          <Readout label="Neighbour pairs that differ in one input" value={`${good} of 12`} tone={good === 12 ? 'good' : 'bad'} />
        </>
      }
    >
      <svg className="fk-svg" style={{ maxWidth: 560, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Three-input Karnaugh map showing which cells are neighbours">
        <KitStyle />
        {/* clickable column header: switches the order */}
        <g
          className="lg-click"
          role="button"
          tabIndex={0}
          aria-label={`Column order is ${orderName}. Click to switch.`}
          onClick={toggleOrder}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleOrder();
            }
          }}
        >
          <rect x={MX} y={MY - 52} width={4 * CW} height={44} rx="8" fill={orderName === 'gray' ? '#eaf3ec' : '#fbe1dc'} stroke={orderName === 'gray' ? ui.ok : ui.bad} strokeWidth="1.5" />
          <rect className="lg-click__hover" x={MX} y={MY - 52} width={4 * CW} height={44} rx="8" fill={ui.accent} opacity="0" />
          <text x={MX + 2 * CW} y={MY - 38} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ui.ink2}>
            BC in {orderName === 'gray' ? 'Gray' : 'binary'} order (click to switch)
          </text>
          {order.map((n, c) => (
            <text key={c} x={MX + c * CW + CW / 2} y={MY - 15} textAnchor="middle" fontSize="16" fontWeight="800" fill={ui.ink} className="fk-num">
              {code(n)}
            </text>
          ))}
          <rect className="lg-click__focus" x={MX - 3} y={MY - 55} width={4 * CW + 6} height={50} rx="10" fill="none" stroke={ui.accent} strokeWidth="2.5" />
        </g>
        <text x={MX - 12} y={MY - 15} textAnchor="end" fontSize="13" fontWeight="800" fill={ui.ink2}>
          A \ BC
        </text>
        {[0, 1].map((r) => (
          <text key={r} x={MX - 12} y={MY + r * CH + CH / 2 + 6} textAnchor="end" fontSize="16" fontWeight="800" fill={ui.ink} className="fk-num">
            {r}
          </text>
        ))}

        {/* cells */}
        {[0, 1].map((r) =>
          [0, 1, 2, 3].map((c) => {
            const row = cellRow(r, c, order);
            const bits = rowBits(row, 3);
            const isSel = sel[0] === r && sel[1] === c;
            const nb = nbOf(r, c);
            const changed = nb ? rowBits(row ^ here, 3) : [0, 0, 0];
            const x = MX + c * CW;
            const y = MY + r * CH;
            const pick = () => setSel([r, c]);
            return (
              <g
                key={`${r}${c}`}
                className="lg-click"
                role="button"
                tabIndex={0}
                aria-pressed={isSel}
                aria-label={`Cell A B C = ${bits.join('')}${nb ? `, a neighbour, ${nb.differ} input${nb.differ > 1 ? 's' : ''} differ` : ''}. Click to choose.`}
                onClick={pick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pick();
                  }
                }}
              >
                <rect x={x} y={y} width={CW} height={CH} fill={isSel ? '#ffe6c7' : nb ? (nb.differ === 1 ? '#eaf3ec' : '#fbe1dc') : '#fffaf0'} stroke={ui.ink2} strokeWidth="1" />
                <rect className="lg-click__hover" x={x} y={y} width={CW} height={CH} fill={ui.accent} opacity="0" />
                <text x={x + CW / 2} y={y + 26} textAnchor="middle" fontSize="18" fontWeight="800" className="fk-num">
                  {bits.map((b, k) => (
                    <tspan key={k} fill={changed[k] ? (nb.differ === 1 ? ui.ok : ui.bad) : ui.ink} textDecoration={changed[k] ? 'underline' : undefined}>
                      {b}
                    </tspan>
                  ))}
                </text>
                <text x={x + CW / 2} y={y + 46} textAnchor="middle" fontSize="13" fill={ui.ink2}>
                  {nb ? `${nb.differ} bit${nb.differ === 1 ? '' : 's'} differ${nb.differ === 1 ? 's' : ''}` : isSel ? mintermText(row) : `row ${row}`}
                </text>
                <rect className="lg-click__focus" x={x + 3} y={y + 3} width={CW - 6} height={CH - 6} rx="4" fill="none" stroke={ui.accent} strokeWidth="2.5" />
              </g>
            );
          }),
        )}
        {(() => {
          const [r, c] = sel;
          return <rect x={MX + c * CW + 1.5} y={MY + r * CH + 1.5} width={CW - 3} height={CH - 3} fill="none" stroke={ui.accent} strokeWidth="3" style={{ pointerEvents: 'none' }} />;
        })()}
        <rect x={MX} y={MY} width={4 * CW} height={2 * CH} fill="none" stroke={ui.ink} strokeWidth="1.8" style={{ pointerEvents: 'none' }} />

        {/* seams: a mark on every shared edge, green for one input, red for two */}
        <g style={{ pointerEvents: 'none' }}>
          {pairs.map((p, i) => {
            const col = pairColour(p.differ);
            const [r, c] = p.a;
            if (p.b[0] !== r) {
              // vertical neighbour: mark on the middle horizontal line
              return <rect key={i} x={MX + c * CW + CW / 2 - 9} y={MY + CH - 3} width={18} height={6} rx="3" fill={col} />;
            }
            if (c === 3) {
              // wrap: marks on both outer edges
              const y = MY + r * CH + CH / 2 - 9;
              return (
                <g key={i}>
                  <rect x={MX - 3} y={y} width={6} height={18} rx="3" fill={col} />
                  <rect x={MX + 4 * CW - 3} y={y} width={6} height={18} rx="3" fill={col} />
                </g>
              );
            }
            return <rect key={i} x={MX + (c + 1) * CW - 3} y={MY + r * CH + CH / 2 - 9} width={6} height={18} rx="3" fill={col} />;
          })}
        </g>
        <text x={MX - 8} y={MY + 2 * CH + 22} fontSize="11.5" fill={ui.ink2}>
          ↺ the left and right edges touch: they are neighbours too
        </text>
        <text x={W / 2} y={MY + 2 * CH + 54} textAnchor="middle" fontSize="13.5" fontWeight="700" fill={good === 12 ? ui.ok : ui.bad}>
          {good === 12 ? 'Every seam is green: neighbours can be grouped' : `${12 - good} red seams: those neighbours differ in 2 inputs`}
        </text>
      </svg>
    </FigureFrame>
  );
}

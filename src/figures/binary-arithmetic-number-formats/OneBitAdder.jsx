import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { Gate, InputSwitch, Junction, KitStyle, ValueTag, Wire } from '../logic/circuitKit.jsx';
import { gatePins } from '../logic/circuitGeom.js';
import { FULL_ADDER_ROWS, fullAdder } from './arithModel.js';

// A one-bit full adder at gate level: two half adders (XOR + AND each) and an OR. The learner clicks
// the A, B and carry-in switches on the drawing, or a row of the truth table under it. Wires take the
// logic colours (1 orange, 0 blue). With carry-in at 0 the second half adder passes A XOR B straight
// through, so the circuit is just a half adder.

const W = 480;
const H = 280;
const GW = 40;
const GH = 32;
const xor1 = gatePins('XOR', 150, 40, GW, GH);
const and1 = gatePins('AND', 150, 104, GW, GH);
const xor2 = gatePins('XOR', 318, 40 + (xor1.out[1] - (40 + GH / 3)), GW, GH); // in0 level with xor1's output
const and2 = gatePins('AND', 318, 168, GW, GH);
const orG = gatePins('OR', 398, 124, GW, GH);
const IN = { a: 52, b: 92, cin: 236 };
const SW_X = 34;
const SW_R = SW_X + 14;

const mono = { fontFamily: 'var(--mono)' };

export default function OneBitAdder() {
  const [v, setV] = useState({ a: 1, b: 1, cin: 0 });
  const f = fullAdder(v.a, v.b, v.cin);
  const total = v.a + v.b + v.cin;
  const flip = (k) => setV((s) => ({ ...s, [k]: s[k] ^ 1 }));
  const rowIndex = v.a * 4 + v.b * 2 + v.cin;

  const aX = 82; // vertical bus for A
  const bX = 104; // vertical bus for B
  const xX = 266; // branch of A XOR B down to the second AND
  const cX = 292; // carry-in bus
  const gX = 380; // g up/down to the OR

  return (
    <FigureFrame
      title="Adding two bits, then three"
      kind="interactive"
      hint="Click A, B and carry-in on the drawing (or a row of the table). Set A and B to 1: the sum is 0 and a 1 carries."
      caption="The first half adder makes A XOR B and A AND B. The second adds the carry-in the same way, and the OR collects a carry from either. Sum is the ones digit of A + B + carry-in; carry-out is the twos digit."
      description={`Full adder with A = ${v.a}, B = ${v.b}, carry-in = ${v.cin}. A + B + carry-in = ${total}, which is ${f.cout}${f.sum} in binary: sum ${f.sum}, carry-out ${f.cout}.`}
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Full adder at gate level">
        <KitStyle />
        {/* half adder boxes */}
        <rect x={124} y={22} width={98} height={130} rx="10" fill={ui.accent} opacity="0.06" stroke={ui.ink2} strokeDasharray="5 4" />
        <text x={173} y={168} textAnchor="middle" fontSize="14" fontWeight="800" fill={ui.ink2}>half adder</text>
        <rect x={304} y={22} width={74} height={190} rx="10" fill={ui.accent} opacity="0.06" stroke={ui.ink2} strokeDasharray="5 4" />
        <text x={341} y={228} textAnchor="middle" fontSize="14" fontWeight="800" fill={ui.ink2}>half adder</text>

        {/* A */}
        <Wire points={[[SW_R, IN.a], [aX, IN.a], [aX, xor1.ins[0][1]], xor1.ins[0]]} value={v.a} />
        <Wire points={[[aX, xor1.ins[0][1]], [aX, and1.ins[0][1]], and1.ins[0]]} value={v.a} />
        <Junction x={aX} y={xor1.ins[0][1]} value={v.a} />
        {/* B */}
        <Wire points={[[SW_R, IN.b], [bX, IN.b], [bX, xor1.ins[1][1]], xor1.ins[1]]} value={v.b} />
        <Wire points={[[bX, IN.b], [bX, and1.ins[1][1]], and1.ins[1]]} value={v.b} />
        <Junction x={bX} y={IN.b} value={v.b} />
        {/* A XOR B to the second half adder */}
        <Wire points={[xor1.out, xor2.ins[0]]} value={f.x} />
        <Wire points={[[xX, xor1.out[1]], [xX, and2.ins[0][1]], and2.ins[0]]} value={f.x} />
        <Junction x={xX} y={xor1.out[1]} value={f.x} />
        {/* carry-in */}
        <Wire points={[[SW_R, IN.cin], [cX, IN.cin], [cX, xor2.ins[1][1]], xor2.ins[1]]} value={v.cin} />
        <Wire points={[[cX, and2.ins[1][1]], and2.ins[1]]} value={v.cin} />
        <Junction x={cX} y={and2.ins[1][1]} value={v.cin} />
        {/* g = A AND B to the OR */}
        <Wire points={[and1.out, [gX, and1.out[1]], [gX, orG.ins[0][1]], orG.ins[0]]} value={f.g} />
        {/* t = (A XOR B) AND cin to the OR */}
        <Wire points={[and2.out, [gX + 6, and2.out[1]], [gX + 6, orG.ins[1][1]], orG.ins[1]]} value={f.t} />
        {/* outputs */}
        <Wire points={[xor2.out, [W - 40, xor2.out[1]]]} value={f.sum} />
        <Wire points={[orG.out, [W - 40, orG.out[1]]]} value={f.cout} />

        <Gate type="XOR" x={150} y={40} w={GW} h={GH} label="XOR" />
        <Gate type="AND" x={150} y={104} w={GW} h={GH} label="AND" />
        <Gate type="XOR" x={318} y={xor2.ins[0][1] - GH / 3} w={GW} h={GH} label="XOR" />
        <Gate type="AND" x={318} y={168} w={GW} h={GH} label="AND" />
        <Gate type="OR" x={398} y={124} w={GW} h={GH} label="OR" />

        <InputSwitch x={SW_X} y={IN.a} value={v.a} onToggle={() => flip('a')} label="A" name="Input A" labelSide="top" size={30} />
        <InputSwitch x={SW_X} y={IN.b} value={v.b} onToggle={() => flip('b')} label="B" name="Input B" labelSide="bottom" size={30} />
        <InputSwitch x={SW_X} y={IN.cin} value={v.cin} onToggle={() => flip('cin')} label="carry-in" name="Carry-in" labelSide="top" size={30} />

        <ValueTag x={W - 26} y={xor2.out[1]} value={f.sum} size={22} />
        <text x={W - 26} y={xor2.out[1] + 28} textAnchor="middle" fontSize="15" fontWeight="800" fill={ui.ink}>sum</text>
        <ValueTag x={W - 26} y={orG.out[1]} value={f.cout} size={22} />
        <text x={W - 26} y={orG.out[1] + 28} textAnchor="middle" fontSize="15" fontWeight="800" fill={ui.ink}>carry</text>
        <text x={W - 26} y={orG.out[1] + 45} textAnchor="middle" fontSize="15" fontWeight="800" fill={ui.ink}>out</text>

        <text x={W - 8} y={H - 10} textAnchor="end" fontSize="19" fontWeight="800" fill={ui.ink} style={mono}>
          {v.a} + {v.b} + {v.cin} = {total} = {f.cout}{f.sum}₂
        </text>
      </svg>

      <div style={{ overflowX: 'auto', padding: '4px 12px 10px' }}>
        <table style={{ borderCollapse: 'collapse', margin: '0 auto', fontSize: '0.95rem', textAlign: 'center' }}>
          <caption style={{ fontSize: '0.85rem', color: ui.ink2, paddingBottom: 4 }}>Every input and its result (click a row)</caption>
          <thead>
            <tr style={{ color: ui.ink2 }}>
              {['A', 'B', 'carry in', 'carry out', 'sum', 'total'].map((h, i) => (
                <th key={i} style={{ padding: '2px 6px', fontWeight: 800, fontSize: '0.8rem', lineHeight: 1.15, borderLeft: i === 3 ? `2px solid ${ui.grid}` : undefined }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FULL_ADDER_ROWS.map((r, i) => {
              const on = i === rowIndex;
              const pick = () => setV({ a: r.a, b: r.b, cin: r.cin });
              return (
                <tr
                  key={i}
                  tabIndex={0}
                  role="button"
                  aria-pressed={on}
                  aria-label={`A ${r.a}, B ${r.b}, carry-in ${r.cin}: carry-out ${r.cout}, sum ${r.sum}`}
                  onClick={pick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      pick();
                    }
                  }}
                  className="fk-num"
                  style={{ cursor: 'pointer', background: on ? 'rgba(217, 98, 31, 0.16)' : undefined, fontWeight: on ? 800 : 400 }}
                >
                  <td style={{ padding: '1px 8px' }}>{r.a}</td>
                  <td style={{ padding: '1px 8px' }}>{r.b}</td>
                  <td style={{ padding: '1px 8px' }}>{r.cin}</td>
                  <td style={{ padding: '1px 8px', borderLeft: `2px solid ${ui.grid}` }}>{r.cout}</td>
                  <td style={{ padding: '1px 8px' }}>{r.sum}</td>
                  <td style={{ padding: '1px 8px', color: ui.ink2 }}>{r.total}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </FigureFrame>
  );
}

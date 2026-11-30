import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { FPGA_VS_ASIC } from './flowModel.js';
import { pressable, useWidth } from './flowLayout.js';

// Aha: the two flows start with the same RTL and the same tools in spirit, but an FPGA already exists,
// so its flow ends in a file you load; an ASIC flow builds the chip itself and ends at the factory.

const LATE = new Set(['make', 'fix']);

export default function FpgaVsAsic() {
  const [wrapRef, width] = useWidth(800);
  const narrow = width < 560;
  const [sel, setSel] = useState('clock');
  const row = FPGA_VS_ASIC.find((r) => r.id === sel);

  const W = narrow ? 360 : 710;
  const head = 30;
  const RH = narrow ? 54 : 36;
  const GAP = 16;
  const H = head + FPGA_VS_ASIC.length * RH + GAP + 6;
  const cols = narrow
    ? { fx: 4, fw: 172, ax: 184, aw: 172, boxDy: 20, bh: 28 }
    : { fx: 168, fw: 254, ax: 438, aw: 266, boxDy: 4, bh: 28 };
  const outIdx = FPGA_VS_ASIC.findIndex((r) => r.id === 'out');
  const rowY = (i) => head + i * RH + (i > outIdx ? GAP : 0);
  const tapeY = head + (outIdx + 1) * RH + GAP / 2 + (narrow ? 0 : 2);

  return (
    <FigureFrame
      title="FPGA flow and ASIC flow"
      kind="interactive"
      hint="Click a row to compare what each flow does at that point."
      caption="Both flows start from the same RTL. An FPGA already exists, so its flow ends with a file you load onto the board; an ASIC flow builds the chip itself and ends at the factory, behind the tape-out line."
      description={`Row by row, FPGA against ASIC. ${FPGA_VS_ASIC.map((r) => `${r.name}: FPGA ${r.fpgaShort}; ASIC ${r.asicShort}`).join('. ')}. Selected: ${row.name}.`}
      controls={
        <div className="fk-panel" style={{ width: '100%' }} aria-live="polite">
          <p className="fk-panel__title">{row.name}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 20px' }}>
            <p style={{ margin: '4px 0', flex: '1 1 220px' }}>
              <strong style={{ color: ui.blue }}>FPGA:</strong> {row.fpga}
            </p>
            <p style={{ margin: '4px 0', flex: '1 1 220px' }}>
              <strong style={{ color: ui.accent }}>ASIC:</strong> {row.asic}
            </p>
          </div>
        </div>
      }
    >
      <div ref={wrapRef}>
        <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="FPGA flow and ASIC flow side by side">
          <text x={cols.fx + cols.fw / 2} y={20} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.blue}>FPGA</text>
          <text x={cols.ax + cols.aw / 2} y={20} textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.accent}>ASIC</text>
          {FPGA_VS_ASIC.map((r, i) => {
            const y = rowY(i);
            const on = r.id === sel;
            const late = LATE.has(r.id);
            const fs = narrow ? 11.5 : 12.5;
            const box = (x, w, text, color, fill) => (
              <g>
                <rect x={x} y={y + cols.boxDy} width={w} height={cols.bh} rx="6" fill={on ? color : fill} stroke={color} strokeWidth={on ? 2.5 : 1.4} />
                <text x={x + w / 2} y={y + cols.boxDy + cols.bh / 2 + 4.5} textAnchor="middle" fontSize={fs} fontWeight="600" fill={on ? '#fff' : ui.ink}>
                  {text}
                </text>
              </g>
            );
            return (
              <g key={r.id} {...pressable(() => setSel(r.id), r.name, on)}>
                <rect x={0} y={y} width={W} height={RH} fill={on ? '#f5e2c2' : 'transparent'} />
                <text x={narrow ? 6 : 6} y={narrow ? y + 14 : y + 22} fontSize={narrow ? 11.5 : 12.5} fontWeight="800" fill={ui.ink2}>
                  {r.name}
                </text>
                {r.shared
                  ? box(cols.fx, cols.ax + cols.aw - cols.fx, r.fpgaShort, ui.ink2, ui.paper)
                  : (
                    <>
                      {box(cols.fx, cols.fw, r.fpgaShort, ui.blue, late ? '#dde7f6' : ui.paper)}
                      {box(cols.ax, cols.aw, r.asicShort, late ? ui.bad : ui.accent, late ? '#f6d3d6' : ui.paper)}
                    </>
                  )}
              </g>
            );
          })}
          <line x1={cols.ax - 4} x2={cols.ax + cols.aw + 2} y1={tapeY} y2={tapeY} stroke={ui.accent} strokeWidth="2.5" strokeDasharray="6 4" />
          <rect x={cols.ax + cols.aw / 2 - 34} y={tapeY - 8} width="68" height="16" rx="8" fill={ui.paper} stroke={ui.accent} />
          <text x={cols.ax + cols.aw / 2} y={tapeY + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill={ui.accent}>
            tape-out
          </text>
        </svg>
      </div>
    </FigureFrame>
  );
}

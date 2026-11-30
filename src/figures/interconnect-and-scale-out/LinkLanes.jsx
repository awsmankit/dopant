import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Button } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { log10 } from '../kit/scales.js';
import { PCIE, LANE_OPTIONS, pcieLink, H100_NVLINK_EACH_WAY, NIC_400G_EACH_WAY } from './interconnectModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow, gbpsText } from './format.js';

// A link is lanes × rate per lane. The learner drags the bottom of the lane bundle to add lanes, and clicks a
// PCIe generation on the ladder to change the rate per lane. A log bar below compares the result with a
// 400 Gb/s network card and the H100's NVLink, both per direction.

export default function LinkLanes() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [gen, setGen] = useState('5.0');
  const [laneIdx, setLaneIdx] = useState(4);
  const lanes = LANE_OPTIONS[laneIdx];
  const link = pcieLink(gen, lanes);

  const W = narrow ? 420 : 640;
  const fs = narrow ? 17 : 14;
  const chipW = narrow ? 92 : 130;
  const ax = 14;
  const bx = W - 14 - chipW;
  const top = 46;
  const laneGap = narrow ? 9 : 8.5;
  const bundleH = 16 * laneGap;
  const handleY = (i) => top + 8 + (LANE_OPTIONS[i] - 1) * laneGap + 18;
  const laneY = (k) => top + 8 + k * laneGap;
  const x0 = ax + chipW;
  const x1 = bx;

  // Generation ladder
  const ladTop = top + bundleH + 62;
  const ladH = narrow ? 120 : 104;
  const colW = (W - 28) / PCIE.length;
  const barH = (g) => 14 + (Math.log2(g.gtps / 2.5) / Math.log2(128 / 2.5)) * (ladH - 44);

  // Result scale
  const sy = ladTop + ladH + (narrow ? 84 : 74);
  const xs = log10([0.1, 1000], [28, W - 28]);
  const H = sy + (narrow ? 70 : 54);

  const setLanesFromY = (y) => {
    let best = 0;
    for (let i = 0; i < LANE_OPTIONS.length; i++) if (Math.abs(handleY(i) - y) < Math.abs(handleY(best) - y)) best = i;
    setLaneIdx(best);
  };

  return (
    <FigureFrame
      title="A link is lanes times rate"
      kind="interactive"
      hint="Drag the orange handle under the wires to add lanes, and click a PCIe generation on the ladder."
      caption="Doubling the lanes or moving up one generation doubles the bandwidth. Even a 16-lane PCIe 5.0 link carries about a seventh of what one H100's NVLink carries each way."
      illustrative="each lane is drawn as two wires, one each way; really each wire is a differential pair. The bottom scale is logarithmic."
      description={`PCIe ${gen}, ${lanes} lane${lanes > 1 ? 's' : ''} at ${link.gtps} GT/s per lane with ${link.code} coding: ${gbpsText(link.dataGBps)} each way, ${gbpsText(2 * link.rawGBps)} both ways before coding. For comparison, a 400 Gb/s network card is 50 GB/s each way and H100 NVLink 450 GB/s each way.`}
      controls={
        <>
          <Readout label="Rate per lane" value={`${link.gtps} GT/s`} />
          <Readout label="Line code" value={`${link.code} (${(link.eff * 100).toFixed(1)} %)`} />
          <Readout label="Each way" value={gbpsText(link.dataGBps)} tone="good" />
          <Readout label="Both ways, before coding" value={gbpsText(2 * link.rawGBps)} />
          <Button onClick={() => { setGen('5.0'); setLaneIdx(4); }}>Reset</Button>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two chips joined by lanes, a ladder of PCIe generations, and a bandwidth scale">
        <defs>
          <marker id="ll-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.ink2} />
          </marker>
        </defs>
        {/* chips */}
        {[ax, bx].map((x, i) => (
          <g key={x}>
            <rect x={x} y={top - 26} width={chipW} height={bundleH + 52} rx="10" fill="#fffaf0" stroke={ui.ink} strokeWidth="2" />
            <text x={x + chipW / 2} y={top - 6} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.ink}>{i === 0 ? 'Chip A' : 'Chip B'}</text>
            <rect x={i === 0 ? x + chipW - 44 : x + 4} y={top + 4} width="40" height={bundleH + 4} rx="5" fill={ui.page} stroke={ui.ink2} />
            <text
              x={i === 0 ? x + chipW - 24 : x + 24}
              y={top + 8 + bundleH / 2}
              textAnchor="middle"
              fontSize={fs - 2}
              fontWeight="700"
              fill={ui.ink2}
              transform={`rotate(-90 ${i === 0 ? x + chipW - 24 : x + 24} ${top + 8 + bundleH / 2})`}
            >
              SerDes
            </text>
            <text x={i === 0 ? x + 10 : x + chipW - 10} y={top + 26} textAnchor={i === 0 ? 'start' : 'end'} fontSize={fs - 3} fill={ui.ink2}>
              wide,
            </text>
            <text x={i === 0 ? x + 10 : x + chipW - 10} y={top + 26 + fs} textAnchor={i === 0 ? 'start' : 'end'} fontSize={fs - 3} fill={ui.ink2}>
              slow bus
            </text>
            {!narrow &&
              [0, 1, 2, 3, 4, 5].map((k) => (
                <line key={k} x1={i === 0 ? x + 12 : x + 50} x2={i === 0 ? x + chipW - 48 : x + chipW - 12} y1={top + 60 + k * 9} y2={top + 60 + k * 9} stroke={ui.ink2} strokeWidth="1.5" opacity="0.6" />
              ))}
          </g>
        ))}
        {/* lanes */}
        {Array.from({ length: 16 }, (_, k) => {
          const on = k < lanes;
          const y = laneY(k);
          return (
            <g key={k} opacity={on ? 1 : 0.18}>
              <line x1={x0 + 2} x2={x1 - 4} y1={y - 1.8} y2={y - 1.8} stroke={on ? ui.accent : ui.ink2} strokeWidth="1.6" markerEnd={on ? 'url(#ll-arrow)' : undefined} />
              <line x1={x1 - 2} x2={x0 + 4} y1={y + 1.8} y2={y + 1.8} stroke={on ? ui.blue : ui.ink2} strokeWidth="1.6" markerEnd={on ? 'url(#ll-arrow)' : undefined} />
            </g>
          );
        })}
        <text x={W / 2} y={top - 6} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.accent}>
          {`x${lanes}: ${lanes} lane${lanes > 1 ? 's' : ''}`}
        </text>
        <DragHandle
          svgRef={svgRef}
          x={W / 2}
          y={handleY(laneIdx)}
          axis="y"
          label="Number of lanes"
          valueText={`${lanes} lanes`}
          onDrag={({ y }) => setLanesFromY(y)}
          onStep={(dir) => setLaneIdx((i) => Math.max(0, Math.min(LANE_OPTIONS.length - 1, i + dir)))}
        />

        {/* generation ladder */}
        <text x={14} y={ladTop - 14} fontSize={fs} fontWeight="800" fill={ui.ink}>PCIe generation (rate per lane)</text>
        {PCIE.map((g, i) => {
          const sel = g.gen === gen;
          const cx = 14 + colW * i + colW / 2;
          const h = barH(g);
          return (
            <SvgButton key={g.gen} label={`PCIe ${g.gen}, ${g.gtps} GT/s per lane, ${g.year}`} pressed={sel} onClick={() => setGen(g.gen)}>
              <rect x={cx - colW / 2 + 2} y={ladTop} width={colW - 4} height={ladH} fill="transparent" />
              <rect x={cx - colW * 0.3} y={ladTop + ladH - 22 - h} width={colW * 0.6} height={h} rx="3" fill={sel ? ui.accent : '#d8bf94'} stroke={sel ? ui.ink : 'none'} />
              <text x={cx} y={ladTop + ladH - 26 - h} textAnchor="middle" fontSize={fs - 2} fontWeight="700" fill={sel ? ui.accent : ui.ink2}>{g.gtps}</text>
              <text x={cx} y={ladTop + ladH - 4} textAnchor="middle" fontSize={fs - 1} fontWeight={sel ? 800 : 600} fill={ui.ink}>{g.gen}</text>
            </SvgButton>
          );
        })}

        {/* result scale */}
        <text x={14} y={sy - 40} fontSize={fs} fontWeight="800" fill={ui.ink}>GB/s each way (log scale)</text>
        <line x1={xs(0.1)} x2={xs(1000)} y1={sy} y2={sy} stroke={ui.ink2} strokeWidth="2" />
        {[0.1, 1, 10, 100, 1000].map((v) => (
          <g key={v}>
            <line x1={xs(v)} x2={xs(v)} y1={sy - 5} y2={sy + 5} stroke={ui.ink2} />
            <text x={xs(v)} y={sy + 20} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2}>{v}</text>
          </g>
        ))}
        {[
          { v: NIC_400G_EACH_WAY, t: '400 Gb/s network card', c: ui.blue, dy: 38 },
          { v: H100_NVLINK_EACH_WAY, t: 'H100 NVLink', c: ui.ok, dy: narrow ? 58 : 38 },
        ].map((m) => (
          <g key={m.t}>
            <line x1={xs(m.v)} x2={xs(m.v)} y1={sy - 12} y2={sy + 6} stroke={m.c} strokeWidth="3" />
            <text x={xs(m.v)} y={sy + m.dy} textAnchor={m.v > 200 ? 'end' : 'middle'} fontSize={fs - 3} fontWeight="700" fill={m.c}>{m.t}</text>
          </g>
        ))}
        <circle cx={xs(link.dataGBps)} cy={sy} r="8" fill={ui.accent} stroke="#fff" strokeWidth="2" />
        <text
          x={Math.min(W - 20, Math.max(20, xs(link.dataGBps)))}
          y={sy - 14}
          textAnchor={xs(link.dataGBps) > W - 90 ? 'end' : xs(link.dataGBps) < 90 ? 'start' : 'middle'}
          fontSize={fs - 1}
          fontWeight="800"
          fill={ui.accent}
        >
          {`this link: ${gbpsText(link.dataGBps)}`}
        </text>
      </svg>
    </FigureFrame>
  );
}

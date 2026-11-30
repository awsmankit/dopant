import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { log10 } from '../kit/scales.js';
import { ui } from '../kit/theme.js';
import { LogTicksX, LogTicksY, HaloText } from '../ai/PlotAxes.jsx';
import { useNarrow } from '../ai/useNarrow.js';
import { TPU, TPU_APPS, attainable, tpuApp, tpuPeakOps, tpuRidgeForMode, tpuX, bandwidthForRidge } from './rooflineLessonsModel.js';

// The first TPU (Jouppi et al., ISCA 2017) with its six production networks: intensity from Table 1,
// measured TOPS from Table 3. The learner clicks a network, drags the weight-memory slope to try a
// faster memory, and switches how the x axis counts work to see what mixing MACs and operations does.

const X_MIN = 10;
const X_MAX = 20000;
const Y_MIN = 0.5;
const Y_MAX = 200;
const X_BW = 20; // where the bandwidth handle sits on the slope
const BW_MIN = TPU.bwGBs;
const BW_MAX = 250;
const GDDR5 = bandwidthForRidge(250);
const PEAK = tpuPeakOps();

const MODES = [
  { value: 'mac', label: 'MACs per byte (the paper)' },
  { value: 'op', label: 'operations per byte (×2)' },
  { value: 'mixed', label: 'mixed up (wrong)' },
];
const AXIS = { mac: 'MACs per byte of weights read (log scale)', op: 'operations per byte of weights read (log scale)', mixed: 'MACs per byte, but roof drawn as if operations (log scale)' };
const LABEL = { mlp0: [-9, -10, 'end'], mlp1: [9, 17, 'start'], lstm0: [-9, -9, 'end'], lstm1: [9, 16, 'start'], cnn0: [-10, 18, 'end'], cnn1: [10, 5, 'start'] };
const fmt1 = (v) => String(Number(v >= 10 ? v.toFixed(1) : v.toFixed(2)));
const fmt0 = (v) => Math.round(v).toLocaleString('en-US');

export default function TpuRoofline() {
  const svgRef = useRef(null);
  const narrow = useNarrow();
  const [mode, setMode] = useState('mac');
  const [bw, setBwRaw] = useState(BW_MIN);
  const [sel, setSel] = useState('mlp0');
  const W = narrow ? 460 : 680;
  const H = narrow ? 450 : 420;
  const M = { l: narrow ? 60 : 62, r: 16, t: 22, b: 56 };
  const fs = narrow ? 14 : 12.5;
  const x = log10([X_MIN, X_MAX], [M.l, W - M.r]);
  const y = log10([Y_MIN, Y_MAX], [H - M.b, M.t]);

  const slope = mode === 'mac' ? 2 * bw : bw; // GB/s worth of roof per unit on the x axis
  const roofAt = (xv) => attainable(xv, PEAK, slope);
  const ridgeX = tpuRidgeForMode(mode, bw);
  const apps = TPU_APPS.map((a) => ({ ...tpuApp(a, { mode, bwGBs: bw }), px: tpuX(a.I, mode) }));
  const cur = apps.find((a) => a.id === sel);
  const broken = apps.filter((a) => a.aboveRoof);
  const setBw = (b) => setBwRaw(Math.min(BW_MAX, Math.max(BW_MIN, b)));
  const unit = mode === 'op' ? 'operations' : 'MACs';
  const ridgeSum =
    mode === 'mac'
      ? `65,536 × 700 MHz ÷ ${fmt1(bw)} GB/s = ${fmt0(ridgeX)} MACs per byte`
      : mode === 'op'
        ? `2 × 65,536 × 700 MHz ÷ ${fmt1(bw)} GB/s = ${fmt0(ridgeX)} operations per byte`
        : `${fmt0(ridgeX)}, but the axis is in MACs: wrong by 2×`;

  return (
    <FigureFrame
      title="The first TPU against its roofline"
      kind="interactive"
      hint="Click a network to read its roof. Drag the slope up to try faster weight memory, then switch the x axis to mixed up."
      caption="The paper's ridge of about 1,350 is 65,536 MACs × 700 MHz ÷ 34 GB/s: it counts a multiply-accumulate as one operation, while the 92 TOPS peak counts it as two. Counted consistently either way, the picture is the same; mixed up, MLP0, MLP1 and LSTM0 appear to beat their own roof, which is impossible."
      illustrative="Intensities are the paper's Table 1 values and measurements its Table 3; reading the x axis as MACs is this course's reading, checked against the paper's own numbers, not a statement in the paper. The flat roof uses the unrounded 91.75 TOPS."
      description={`First TPU roofline: peak 91.75 TOPS (the paper rounds to 92), weight-memory bandwidth ${fmt1(bw)} GB/s, ridge ${ridgeSum}. Networks (measured TOPS, roof): ${apps.map((a) => `${a.name} ${a.measured} of ${fmt1(a.bound)}${a.aboveRoof ? ' (above the roof: impossible)' : ''}`).join('; ')}.`}
      controls={
        <>
          <Readout label={`${cur.name} (${cur.kind}, batch ${cur.batch})`} value={`${fmt0(cur.px)} ${unit} per byte`} />
          <Readout
            label="Roof allows, measured"
            value={`${fmt1(cur.bound)} TOPS, measured ${cur.measured} (${Math.round(cur.ratio * 100)}%)`}
            tone={cur.aboveRoof ? 'bad' : undefined}
          />
          <Readout label="Ridge" value={ridgeSum} tone={mode === 'mixed' ? 'bad' : undefined} />
          <Segmented label="The x axis counts" value={mode} onChange={setMode} options={MODES} />
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <Button onClick={() => setBw(BW_MIN)} disabled={bw === BW_MIN}>
              DDR3, 34 GB/s
            </Button>
            <Button onClick={() => setBw(GDDR5)} primary={Math.abs(bw - GDDR5) < 0.5}>
              Paper&apos;s GDDR5 what-if (250 MACs per byte)
            </Button>
          </div>
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="TPU roofline with six networks">
        <LogTicksX x={x} y0={M.t} y1={H - M.b} label={narrow ? `${unit} per weight byte (log)` : AXIS[mode]} fs={fs - 0.5} />
        <LogTicksY y={y} x0={M.l} x1={W - M.r} label="TOPS (log scale)" fs={fs - 0.5} titleGap={42} />

        <path d={`M${x(X_MIN)},${y(roofAt(X_MIN))} L${x(ridgeX)},${y(PEAK)} L${x(X_MAX)},${y(PEAK)}`} fill="none" stroke={mode === 'mixed' ? ui.bad : ui.ink} strokeWidth="3" strokeLinejoin="round" />
        <HaloText x={x(X_MAX) - 4} y={y(PEAK) - 8} textAnchor="end" fontSize={fs} fontWeight="700" fill={ui.ink}>
          peak 91.75 TOPS
        </HaloText>
        <line x1={x(ridgeX)} x2={x(ridgeX)} y1={y(PEAK)} y2={H - M.b} stroke={ui.ink2} strokeDasharray="2 4" />
        <circle cx={x(ridgeX)} cy={y(PEAK)} r="6" fill={ui.paper} stroke={mode === 'mixed' ? ui.bad : ui.ink} strokeWidth="2.5" />
        <HaloText x={x(ridgeX) - 9} y={y(PEAK) - 10} textAnchor="end" fontSize={fs} fontWeight="800" fill={mode === 'mixed' ? ui.bad : ui.ink}>
          ridge {fmt0(ridgeX)}
        </HaloText>
        <HaloText x={x(X_BW) + 14} y={y(roofAt(X_BW)) + 22} fontSize={fs - 0.5} fontWeight="700" fill={ui.blue}>
          {fmt1(bw)} GB/s{bw === BW_MIN ? ' DDR3' : ''}
        </HaloText>

        {/* selected network: its roof directly above it */}
        {!cur.aboveRoof && y(cur.bound) + 12 < y(cur.measured) && (
          <line x1={x(cur.px)} x2={x(cur.px)} y1={y(cur.bound) + 3} y2={y(cur.measured) - 9} stroke={ui.ink2} strokeWidth="1.5" strokeDasharray="3 3" />
        )}
        <circle cx={x(cur.px)} cy={y(cur.bound)} r="4" fill={ui.ink2} />

        {apps.map((a) => {
          const on = a.id === sel;
          const [dx, dy, anchor] = LABEL[a.id];
          const fill = a.aboveRoof ? ui.bad : a.region === 'memory' ? ui.blue : ui.accent;
          return (
            <g
              key={a.id}
              onClick={() => setSel(a.id)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(a.id))}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${a.name}: ${fmt0(a.px)} ${unit} per byte, measured ${a.measured} TOPS, roof ${fmt1(a.bound)}`}
              style={{ cursor: 'pointer' }}
              className="fk-drag"
            >
              <circle cx={x(a.px)} cy={y(a.measured)} r="15" fill="transparent" />
              {a.aboveRoof && <circle cx={x(a.px)} cy={y(a.measured)} r="12" fill="none" stroke={ui.bad} strokeWidth="2" />}
              <circle cx={x(a.px)} cy={y(a.measured)} r={on ? 8 : 6} fill={fill} stroke={on ? ui.ink : '#fff'} strokeWidth="2" />
              <HaloText x={x(a.px) + dx} y={y(a.measured) + dy} textAnchor={anchor} fontSize={fs - 0.5} fontWeight={on ? 800 : 600} fill={a.aboveRoof ? ui.bad : ui.ink}>
                {a.name}
              </HaloText>
            </g>
          );
        })}
        {broken.length > 0 && (
          <HaloText x={x(X_MIN) + 8} y={M.t + 16} fontSize={fs} fontWeight="800" fill={ui.bad}>
            {broken.map((a) => a.name).join(', ')} above the roof: impossible
          </HaloText>
        )}

        <DragHandle
          svgRef={svgRef}
          x={x(X_BW)}
          y={y(roofAt(X_BW))}
          axis="y"
          label="Weight-memory bandwidth"
          valueText={`${fmt1(bw)} GB/s, ridge ${fmt0(ridgeX)}`}
          onDrag={(p) => setBw((y.invert(p.y) * 1000) / ((mode === 'mac' ? 2 : 1) * X_BW))}
          onStep={(dir, big) => setBw(bw * (big ? 1.5 : 1.1) ** dir)}
        />
      </svg>
    </FigureFrame>
  );
}

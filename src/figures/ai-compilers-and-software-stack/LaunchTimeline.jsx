import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { ui } from '../kit/theme.js';
import { LAUNCH_US, mlpBlockKernels, schedule } from './compilerModel.js';
import { fmtUs } from './format.js';

// A profiler-style timeline: the CPU lane launches kernels, the GPU lane runs them. Drag the end of
// the first launch to change what one launch costs; switch to a CUDA graph to launch them all at once.

const W = 560;
const H = 214;
const X0 = 64;
const X1 = 546;
const CPU_Y = 46;
const GPU_Y = 112;
const AXIS_Y = 172;
const SCENES = {
  big: { label: 'Hidden size 8,192', h: 8192, domain: 380, tick: 50 },
  small: { label: 'Hidden size 1,024', h: 1024, domain: 110, tick: 20 },
};

export default function LaunchTimeline() {
  const svgRef = useRef(null);
  const [scene, setScene] = useState('big');
  const [launch, setLaunch] = useState(LAUNCH_US);
  const [mode, setMode] = useState('each');
  const sc = SCENES[scene];
  const kernels = mlpBlockKernels(sc.h);
  const s = schedule(kernels, launch, mode === 'graph');
  const xs = (t) => X0 + (t / sc.domain) * (X1 - X0);
  const idlePct = (100 * s.idle) / s.total;

  const gaps = [];
  let prev = 0;
  for (const k of s.gpu) {
    if (k.start > prev + 1e-9) gaps.push([prev, k.start]);
    prev = k.end;
  }

  const ticks = [];
  for (let t = 0; t <= sc.domain; t += sc.tick) ticks.push(t);

  return (
    <FigureFrame
      title="Kernel launches on a timeline"
      kind="interactive"
      hint="Drag the orange handle at the end of the first launch to change what one launch costs. Then try the small block, and a CUDA graph."
      caption="Launches are asynchronous: the CPU queues the next kernel while the GPU works, so a long kernel hides the next launch. When kernels are shorter than a launch, the GPU waits (red). A CUDA graph sends the whole sequence with one launch."
      illustrative="kernel times are weight bytes ÷ 3.35 TB/s with an assumed 3 µs minimum; the launch cost (5 µs to start) is an assumption, not a measurement."
      description={`${sc.label}, ${mode === 'graph' ? 'one CUDA graph launch' : 'one launch per kernel'}, launch cost ${launch} µs. Kernels ${kernels.map((k) => `${k.name} ${fmtUs(k.us)}`).join(', ')}. The block takes ${fmtUs(s.total)}, of which the GPU is idle ${fmtUs(s.idle)} (${idlePct.toFixed(0)} %).`}
      controls={
        <>
          <Segmented label="Block" value={scene} options={Object.entries(SCENES).map(([value, v]) => ({ value, label: v.label }))} onChange={setScene} />
          <Segmented label="Launch" value={mode} options={[{ value: 'each', label: 'One by one' }, { value: 'graph', label: 'CUDA graph' }]} onChange={setMode} />
          <Readout label="Block time" value={fmtUs(s.total)} />
          <Readout label="GPU idle" value={`${fmtUs(s.idle)} (${idlePct.toFixed(0)} %)`} tone={idlePct > 20 ? 'bad' : 'good'} />
        </>
      }
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="CPU launches and GPU kernels over time">
        <text x={10} y={CPU_Y + 18} fontSize="14" fontWeight="800" fill={ui.ink}>CPU</text>
        <text x={10} y={GPU_Y + 22} fontSize="14" fontWeight="800" fill={ui.ink}>GPU</text>
        <line x1={X0} x2={X1} y1={CPU_Y + 13} y2={CPU_Y + 13} stroke={ui.grid} />
        <line x1={X0} x2={X1} y1={GPU_Y + 17} y2={GPU_Y + 17} stroke={ui.grid} />

        {/* dependency lines: launch done -> kernel may start */}
        {mode === 'each' &&
          s.cpu.map((c, i) => (
            <line key={`d${i}`} x1={xs(c.end)} x2={xs(s.gpu[i].start)} y1={CPU_Y + 26} y2={GPU_Y} stroke={ui.ink2} strokeWidth="1" strokeDasharray="2 3" />
          ))}

        {s.cpu.map((c, i) => (
          <rect key={`c${i}`} x={xs(c.start)} y={CPU_Y} width={Math.max(1, xs(c.end) - xs(c.start) - 0.8)} height={26} rx="2" fill={i % 2 ? '#c9a0bb' : '#8e1f6b'} />
        ))}
        <text x={xs(s.cpu[s.cpu.length - 1].end) + 6} y={CPU_Y + 18} fontSize="12" fill={ui.ink2}>
          {mode === 'graph' ? '1 launch' : `${s.cpu.length} launches`}
        </text>

        {gaps.map(([a, b], i) => (
          <rect key={`g${i}`} x={xs(a)} y={GPU_Y} width={xs(b) - xs(a)} height={34} fill={ui.bad} opacity="0.28" />
        ))}
        {s.gpu.map((k, i) => {
          const w = xs(k.end) - xs(k.start);
          return (
            <g key={`k${i}`}>
              <rect x={xs(k.start)} y={GPU_Y} width={Math.max(1.5, w - 0.8)} height={34} rx="2" fill={k.us > 5 ? ui.blue : i % 2 ? '#7fa0d8' : ui.blue} />
              {w > 46 && (
                <text x={xs(k.start) + w / 2} y={GPU_Y + 22} textAnchor="middle" fontSize="13" fontWeight="700" fill="#fff">{k.name} {fmtUs(k.us)}</text>
              )}
            </g>
          );
        })}

        {ticks.map((t) => (
          <g key={t}>
            <line x1={xs(t)} x2={xs(t)} y1={AXIS_Y - 4} y2={AXIS_Y + 4} stroke={ui.ink2} />
            <text x={xs(t)} y={AXIS_Y + 18} textAnchor="middle" fontSize="11.5" fill={ui.ink2}>{t}</text>
          </g>
        ))}
        <line x1={X0} x2={X1} y1={AXIS_Y} y2={AXIS_Y} stroke={ui.ink2} />
        <text x={X1} y={AXIS_Y + 36} textAnchor="end" fontSize="12.5" fill={ui.ink}>time (µs)</text>

        <DragHandle
          svgRef={svgRef}
          x={xs(launch)}
          y={CPU_Y + 13}
          axis="x"
          label="Launch cost"
          valueText={`${launch} microseconds per launch`}
          onDrag={({ x }) => setLaunch(Math.min(20, Math.max(1, Math.round(((x - X0) / (X1 - X0)) * sc.domain))))}
          onStep={(dir) => setLaunch((v) => Math.min(20, Math.max(1, v + dir)))}
        />
        <text x={xs(launch)} y={CPU_Y - 12} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={ui.accent}>{launch} µs per launch</text>
      </svg>
    </FigureFrame>
  );
}

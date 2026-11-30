import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { parallelismPlan, TOY_MODEL, H100_NVLINK_EACH_WAY, NIC_400G_EACH_WAY, seconds } from './interconnectModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow, bytesText, timeText } from './format.js';

// Three ways to split one model over four GPUs. Each GPU box shows the model's 8 layers as bars; the coloured
// part is what that GPU holds. Arrows show what the GPUs send each other, how often, and how much, computed
// in interconnectModel.js for a toy model (8 layers, hidden size 8,192, 4,096 tokens, BF16).

const STRATS = [
  { id: 'data', label: 'Data' },
  { id: 'tensor', label: 'Tensor' },
  { id: 'pipeline', label: 'Pipeline' },
];
const GPU_COLORS = ['#d9621f', '#2457b5', '#2a6b43', '#8e1f6b'];

export default function Parallelism() {
  const narrow = useNarrow();
  const [strategy, setStrategy] = useState('tensor');
  const plan = parallelismPlan(strategy);
  const { layers, gpus } = TOY_MODEL;

  const W = narrow ? 420 : 640;
  const fs = narrow ? 17 : 14;
  const tabsY = 8;
  const boxTop = 96;
  const barHh = narrow ? 14 : 13;
  const boxH = 42 + 8 * (barHh + 6) + 8;
  const gap = narrow ? 10 : 18;
  const boxW = (W - 28 - gap * (gpus - 1)) / gpus;
  const bx = (g) => 14 + g * (boxW + gap);
  const barH = narrow ? 14 : 13;
  const barGap = 6;
  const barTop = boxTop + 42;
  const arrowsY = boxTop + boxH + (strategy === 'data' ? 34 : 4);
  const H = arrowsY + 92;
  const tabW = (W - 28) / STRATS.length;

  const holds = (g, layer) => {
    if (strategy === 'data') return [[0, 1]];
    if (strategy === 'tensor') return [[g / gpus, (g + 1) / gpus]];
    const per = layers / gpus;
    return layer >= g * per && layer < (g + 1) * per ? [[0, 1]] : [];
  };

  const msg = {
    data: { line1: 'all-reduce of all gradients', line2: 'once per training step, overlaps the backward pass' },
    tensor: { line1: 'all-reduce after every layer', line2: `4 per layer: ${plan.messages} per micro-batch, each one blocks` },
    pipeline: { line1: 'activations forward, gradients back', line2: 'one each way per micro-batch, neighbours only' },
  }[strategy];

  return (
    <FigureFrame
      title="Split the model: data, tensor, pipeline"
      kind="interactive"
      hint="Click Data, Tensor or Pipeline at the top of the drawing to split the model a different way."
      caption="Tensor parallelism talks after every layer and the next layer waits for it, so it needs the fastest link, inside one server. Pipeline traffic is small. Data-parallel traffic is large but once per step and can hide behind compute, so it can cross the slowest links."
      illustrative="a toy model of 8 transformer layers (hidden size 8,192, 4,096 tokens per micro-batch, 2-byte BF16 numbers) on 4 GPUs. A micro-batch is the slice of the batch that passes through the model at once. Times count bandwidth only."
      description={`${STRATS.find((s) => s.id === strategy).label} parallel on 4 GPUs: each GPU holds ${bytesText(plan.weightsPerGpu)} of weights and sends ${bytesText(plan.bytesPerGpu)} (${plan.collective}, ${plan.howOften}). That takes ${timeText(seconds(plan.bytesPerGpu, H100_NVLINK_EACH_WAY))} over NVLink and ${timeText(seconds(plan.bytesPerGpu, NIC_400G_EACH_WAY))} over a 400 Gb/s network card. Best link: ${plan.link}.`}
      controls={
        <>
          <Readout label="Weights per GPU" value={bytesText(plan.weightsPerGpu)} />
          <Readout label={strategy === 'data' ? 'Sent per GPU, per step' : 'Sent per GPU, per micro-batch'} value={bytesText(plan.bytesPerGpu)} />
          <Readout label="Over NVLink (450 GB/s)" value={timeText(seconds(plan.bytesPerGpu, H100_NVLINK_EACH_WAY))} tone="good" />
          <Readout label="Over a network card (50 GB/s)" value={timeText(seconds(plan.bytesPerGpu, NIC_400G_EACH_WAY))} tone={plan.hides ? undefined : 'bad'} />
          <Readout label="Best link" value={plan.link} />
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="One model split over four GPUs">
        <defs>
          <marker id="par-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.accent} />
          </marker>
          <marker id="par-arrow-b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 Z" fill={ui.blue} />
          </marker>
        </defs>
        {STRATS.map((s, i) => {
          const sel = s.id === strategy;
          return (
            <SvgButton key={s.id} label={`${s.label} parallelism`} pressed={sel} onClick={() => setStrategy(s.id)}>
              <rect x={14 + i * tabW + 3} y={tabsY} width={tabW - 6} height="36" rx="8" fill={sel ? ui.accent : '#fffaf0'} stroke={sel ? ui.accent : '#dfc59a'} strokeWidth="1.5" />
              <text x={14 + i * tabW + tabW / 2} y={tabsY + 24} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={sel ? '#fff' : ui.ink}>{s.label}</text>
            </SvgButton>
          );
        })}
        <text x={14} y={boxTop - 30} fontSize={fs} fontWeight="700" fill={ui.ink2}>
          {strategy === 'data'
            ? (narrow ? 'Each GPU: whole model, ¼ of the batch' : 'Every GPU: the whole model, a quarter of the batch')
            : strategy === 'tensor'
              ? 'Every GPU: a quarter of every layer'
              : 'Every GPU: two whole layers in a row'}
        </text>
        <text x={14} y={boxTop - 12} fontSize={fs - 2} fill={ui.ink2}>{narrow ? 'Bars: 8 layers. Coloured: held here.' : "Bars: the model's 8 layers, first at the top. Coloured: held by this GPU."}</text>

        {Array.from({ length: gpus }, (_, g) => (
          <g key={g}>
            <rect x={bx(g)} y={boxTop} width={boxW} height={boxH} rx="10" fill="#fff" stroke={GPU_COLORS[g]} strokeWidth="2.5" />
            <text x={bx(g) + boxW / 2} y={boxTop + 20} textAnchor="middle" fontSize={fs} fontWeight="800" fill={GPU_COLORS[g]}>{`GPU ${g}`}</text>
            {strategy === 'data' && (
              <text x={bx(g) + boxW / 2} y={boxTop + 35} textAnchor="middle" fontSize={fs - 3} fill={ui.ink2}>{`batch part ${g + 1}`}</text>
            )}
            {Array.from({ length: layers }, (_, l) => {
              const y = barTop + l * (barH + barGap);
              const x0 = bx(g) + 8;
              const w = boxW - 16;
              return (
                <g key={l}>
                  <rect x={x0} y={y} width={w} height={barH} rx="2" fill="#f3e6cf" stroke="#dfc59a" />
                  {holds(g, l).map(([a, b]) => (
                    <rect key={a} x={x0 + a * w} y={y} width={(b - a) * w} height={barH} rx="2" fill={GPU_COLORS[g]} opacity="0.85" />
                  ))}
                  {strategy === 'tensor' && [1, 2, 3].map((k) => <line key={k} x1={x0 + (k * w) / 4} x2={x0 + (k * w) / 4} y1={y} y2={y + barH} stroke="#fff" strokeWidth="1.5" />)}
                </g>
              );
            })}
          </g>
        ))}

        {/* traffic */}
        {strategy === 'pipeline' &&
          [0, 1, 2].map((g) => {
            const yOut = barTop + (2 * g + 1) * (barH + barGap) + barH / 2;
            const yIn = barTop + (2 * g + 2) * (barH + barGap) + barH / 2;
            const x1 = bx(g) + boxW - 12;
            const x2 = bx(g + 1) + 12;
            return (
              <g key={g}>
                <line x1={x1} y1={yOut} x2={x2} y2={yIn} stroke={ui.accent} strokeWidth="2.5" markerEnd="url(#par-arrow)" />
                <line x1={x2} y1={yIn + 8} x2={x1} y2={yOut + 8} stroke={ui.blue} strokeWidth="2.5" markerEnd="url(#par-arrow-b)" />
              </g>
            );
          })}
        {strategy === 'tensor' &&
          Array.from({ length: layers }, (_, l) => {
            const y = barTop + l * (barH + barGap) + barH / 2;
            return [0, 1, 2].map((g) => <line key={`${l}-${g}`} x1={bx(g) + boxW - 6} x2={bx(g + 1) + 6} y1={y} y2={y} stroke={ui.accent} strokeWidth="2.5" />);
          })}
        {strategy === 'data' && (
          <g>
            {[0, 1, 2].map((g) => (
              <line key={g} x1={bx(g) + boxW - 4} x2={bx(g + 1) + 4} y1={boxTop + boxH - 24} y2={boxTop + boxH - 24} stroke={ui.accent} strokeWidth="3" markerEnd="url(#par-arrow)" />
            ))}
            <path
              d={`M${bx(3) + boxW / 2},${boxTop + boxH + 2} C${bx(3) + boxW / 2},${arrowsY + 2} ${bx(0) + boxW / 2},${arrowsY + 2} ${bx(0) + boxW / 2},${boxTop + boxH + 6}`}
              fill="none"
              stroke={ui.accent}
              strokeWidth="3"
              strokeDasharray="8 5"
              markerEnd="url(#par-arrow)"
            />
          </g>
        )}
        <text x={W / 2} y={arrowsY + 34} textAnchor="middle" fontSize={fs + 1} fontWeight="800" fill={ui.accent}>{msg.line1}</text>
        <text x={W / 2} y={arrowsY + 56} textAnchor="middle" fontSize={fs - 1} fill={ui.ink}>{msg.line2}</text>
        <text x={W / 2} y={arrowsY + 78} textAnchor="middle" fontSize={fs - 1} fontWeight="700" fill={plan.hides ? ui.ok : ui.bad}>
          {plan.hides ? 'can run while the GPUs compute' : 'the GPUs wait for it: needs the fastest link'}
        </text>
      </svg>
    </FigureFrame>
  );
}

import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { pathBetween, SERVER_GPUS } from './interconnectModel.js';
import { SvgButton } from './parts.jsx';
import { useNarrow, timeText } from './format.js';

// Two 8-GPU servers like a DGX H100. Inside a server every GPU reaches every other through NVLink and the
// NVSwitch chips (scale-up). Between servers a message goes out through a network card, a cable and a network
// switch (scale-out). The learner clicks any GPU to send it 1 GB from GPU 0 and sees the path and the time.

const SIZE = 1e9;

export default function ScaleUpOut() {
  const narrow = useNarrow();
  const [dest, setDest] = useState(5);
  const src = 0;
  const path = pathBetween(src, dest);
  const W = narrow ? 420 : 640;
  const fs = narrow ? 16 : 14;
  const m = 14;
  const gpuW = (W - 2 * m - 24) / SERVER_GPUS;
  const gx = (i) => m + 12 + (i % SERVER_GPUS) * gpuW + gpuW / 2;

  // Vertical layout: server 1 on top (NVSwitch, GPUs, network cards), the network switch, server 2 mirrored.
  const A = { top: 8, sw: 52, gpu: 104, nic: 158, bottom: 180 };
  const netY = 218;
  const B = { top: 256, nic: 278, gpu: 332, sw: 384, bottom: 428 };
  const H = 436;
  const gy = (i) => (i < SERVER_GPUS ? A.gpu : B.gpu);
  const ny = (i) => (i < SERVER_GPUS ? A.nic : B.nic);
  const swy = (i) => (i < SERVER_GPUS ? A.sw : B.sw);

  const up = path.kind === 'scale-up';
  const out = path.kind === 'scale-out';
  const hot = (i) => (i === src || i === dest) && path.kind !== 'self';
  const gpuH = 34;

  return (
    <FigureFrame
      title="Scale up inside the box, scale out between boxes"
      kind="interactive"
      hint="Click any GPU to send it 1 GB from GPU 0 (orange)."
      caption="Inside one server a GPU reaches any other over NVLink through the NVSwitch chips. To leave the server it goes through a network card, at about a ninth of the bandwidth."
      illustrative="drawn after a DGX H100 (8 GPUs, NVLink 4, one 400 Gb/s network card per GPU). Its four NVSwitch chips are drawn as one bar, and the PCIe switches between GPUs and network cards are left out. Times ignore latency and protocol overhead."
      description={`Sending 1 GB from GPU 0 in server 1 to GPU ${dest % SERVER_GPUS} in server ${dest < SERVER_GPUS ? 1 : 2}: ${path.kind === 'self' ? 'no transfer needed' : `${path.hops.join(', ')}; ${path.eachWayGBps} GB/s each way, about ${timeText(SIZE / (path.eachWayGBps * 1e9))}`}.`}
      controls={
        <>
          <Readout label="Path" value={path.kind === 'self' ? 'same GPU' : up ? 'scale-up (NVLink)' : 'scale-out (network)'} />
          <Readout label="Each way, per GPU" value={path.eachWayGBps ? `${path.eachWayGBps} GB/s` : '-'} tone={up ? 'good' : out ? 'bad' : undefined} />
          <Readout label="Time for 1 GB" value={path.eachWayGBps ? timeText(SIZE / (path.eachWayGBps * 1e9)) : '-'} />
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Two servers of eight GPUs joined by a network switch">
        {/* server boxes */}
        {[A, B].map((S, k) => (
          <g key={k}>
            <rect x={m} y={S.top} width={W - 2 * m} height={S.bottom - S.top} rx="12" fill="#fffaf0" stroke={ui.ink2} strokeWidth="1.5" />
            <text x={m + 12} y={k === 0 ? S.top + 18 : S.bottom - 8} fontSize={fs - 1} fontWeight="800" fill={ui.ink2}>
              {`Server ${k + 1}`}
            </text>
            <rect x={m + 12} y={S.sw - 13} width={W - 2 * m - 24} height="26" rx="6" fill={up && k === 0 ? '#dcebdc' : ui.page} stroke={ui.ok} strokeWidth="2" />
            <text x={W / 2} y={S.sw + 5} textAnchor="middle" fontSize={fs - 1} fontWeight="800" fill={ui.ok}>
              {narrow ? 'NVSwitch: NVLink 450 GB/s each way' : 'NVSwitch chips: NVLink, 450 GB/s each way per GPU'}
            </text>
          </g>
        ))}
        {/* network switch */}
        <rect x={W / 2 - 110} y={netY - 16} width="220" height="32" rx="8" fill={out ? '#dce6f5' : ui.page} stroke={ui.blue} strokeWidth="2" />
        <text x={W / 2} y={netY + 5} textAnchor="middle" fontSize={fs} fontWeight="800" fill={ui.blue}>network switch</text>

        {/* links: NVLink GPU to NVSwitch, PCIe GPU to card, cable card to network switch */}
        {Array.from({ length: 2 * SERVER_GPUS }, (_, i) => {
          const x = gx(i);
          const top = i < SERVER_GPUS;
          const onUp = up && hot(i);
          const onOut = out && hot(i);
          const swEdge = top ? swy(i) + 13 : swy(i) - 13;
          const gEdgeSw = top ? gy(i) - gpuH / 2 : gy(i) + gpuH / 2;
          const gEdgeNic = top ? gy(i) + gpuH / 2 : gy(i) - gpuH / 2;
          const nicEdge = top ? ny(i) - 8 : ny(i) + 8;
          const nicOut = top ? ny(i) + 8 : ny(i) - 8;
          const netEdge = top ? netY - 16 : netY + 16;
          return (
            <g key={`l${i}`}>
              <line x1={x} x2={x} y1={swEdge} y2={gEdgeSw} stroke={onUp ? ui.accent : ui.ok} strokeWidth={onUp ? 6 : 4} opacity={onUp ? 1 : 0.55} />
              <line x1={x} x2={x} y1={gEdgeNic} y2={nicEdge} stroke={onOut ? ui.accent : ui.ink2} strokeWidth={onOut ? 3 : 1.4} opacity={onOut ? 1 : 0.6} />
              <line x1={x} x2={W / 2 + (x - W / 2) * 0.45} y1={nicOut} y2={netEdge} stroke={onOut ? ui.accent : ui.blue} strokeWidth={onOut ? 3 : 1.2} opacity={onOut ? 1 : 0.45} />
            </g>
          );
        })}

        {/* network cards */}
        {Array.from({ length: 2 * SERVER_GPUS }, (_, i) => (
          <rect key={`n${i}`} x={gx(i) - gpuW * 0.3} y={ny(i) - 8} width={gpuW * 0.6} height="16" rx="3" fill={out && hot(i) ? ui.accent : '#e8eef8'} stroke={ui.blue} />
        ))}

        {/* GPUs */}
        {Array.from({ length: 2 * SERVER_GPUS }, (_, i) => {
          const isSrc = i === src;
          const isDest = i === dest && !isSrc;
          const fill = isSrc ? ui.accent : isDest ? (up ? ui.ok : ui.blue) : '#fff';
          return (
            <SvgButton key={`g${i}`} label={`GPU ${i % SERVER_GPUS} in server ${i < SERVER_GPUS ? 1 : 2}${isSrc ? ' (sender)' : ''}`} pressed={isDest} onClick={() => setDest(i)}>
              <rect x={gx(i) - gpuW * 0.42} y={gy(i) - gpuH / 2} width={gpuW * 0.84} height={gpuH} rx="5" fill={fill} stroke={ui.ink} strokeWidth={isSrc || isDest ? 2.5 : 1.5} />
              <text x={gx(i)} y={gy(i) + 6} textAnchor="middle" fontSize={fs} fontWeight="800" fill={isSrc || isDest ? '#fff' : ui.ink}>
                {i % SERVER_GPUS}
              </text>
            </SvgButton>
          );
        })}

        {/* labels */}
        {[netY - 24, netY + 32].map((y, k) => (
          <text key={y} x={W / 2 + 118} y={y} fontSize={fs - 2} fontWeight="700" fill={ui.blue} stroke={ui.paper} strokeWidth="4" paintOrder="stroke">
            {k === 0 ? (narrow ? '400 Gb/s' : 'network cards: 400 Gb/s') : narrow ? '= 50 GB/s' : '= 50 GB/s each way'}
          </text>
        ))}
      </svg>
    </FigureFrame>
  );
}

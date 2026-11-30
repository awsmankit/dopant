import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Segmented } from '../kit/controls.jsx';
import { ui, materials } from '../kit/theme.js';
import { partsFor, PI_SPECS } from './piModel.js';

// A simplified Raspberry Pi from above. Every part is clickable (or focusable, Enter/Space) and the
// panel says what it does, with the numbers for the Pi 4 or the Pi 5.

const BOARD = '#1d6b45';
const FILL = {
  soc: '#c3c8cf', ram: '#2b2b2e', rp1: '#2b2b2e', sd: 'none', power: '#c3c8cf', hdmi: '#c3c8cf',
  mipi: '#f3e6cf', header: '#2b2b2e', usb: '#c3c8cf', eth: '#c3c8cf', button: '#2b2b2e',
};

function PartShape({ p }) {
  const f = FILL[p.id];
  if (p.id === 'sd') {
    return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="6" fill="#fffaf0" opacity="0.25" stroke="#fff" strokeWidth="3" strokeDasharray="8 6" />;
  }
  if (p.id === 'header') {
    return (
      <g>
        <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="3" fill={f} />
        {Array.from({ length: 40 }, (_, i) => (
          <rect key={i} x={p.x + 8 + Math.floor(i / 2) * 25.2} y={p.y + (i % 2 ? 8 : 28)} width="11" height="11" fill={materials.gold.color} />
        ))}
      </g>
    );
  }
  if (p.id === 'usb') {
    return (
      <g>
        {[0, 1].map((k) => (
          <g key={k}>
            <rect x={p.x} y={p.y + k * 170} width={p.w} height={150} rx="4" fill={f} />
            <rect x={p.x + 30} y={p.y + k * 170 + 22} width={p.w - 40} height={34} fill={k === 0 ? '#2457b5' : '#222'} />
            <rect x={p.x + 30} y={p.y + k * 170 + 92} width={p.w - 40} height={34} fill={k === 0 ? '#2457b5' : '#222'} />
          </g>
        ))}
      </g>
    );
  }
  if (p.id === 'hdmi') {
    return [0, 1].map((k) => <rect key={k} x={p.x + k * 140} y={p.y} width={90} height={p.h} rx="6" fill={f} />);
  }
  if (p.id === 'mipi') {
    return [0, 1].map((k) => <rect key={k} x={p.x + k * 95} y={p.y} width={75} height={p.h} rx="3" fill={f} stroke="#8a7a68" strokeWidth="2" />);
  }
  if (p.id === 'button') return <circle cx={p.x + p.w / 2} cy={p.y + p.h / 2} r={p.w / 2} fill={f} stroke="#888" strokeWidth="3" />;
  if (p.id === 'soc') {
    return (
      <g>
        <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="6" fill={f} />
        <rect x={p.x + 14} y={p.y + 14} width={p.w - 28} height={p.h - 28} rx="4" fill="none" stroke="#8f949b" strokeWidth="3" />
      </g>
    );
  }
  return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="5" fill={f} />;
}

const LABEL = { soc: 'processor', ram: 'RAM', rp1: 'RP1', sd: 'microSD', power: 'USB-C', hdmi: 'micro HDMI', mipi: 'camera / display', header: '40-pin header', usb: 'USB', eth: 'Ethernet', button: '' };

function Part({ p, selected, onSelect }) {
  const select = () => onSelect(p.id);
  const dark = ['ram', 'rp1', 'header'].includes(p.id);
  const lx = p.x + p.w / 2;
  const ly = p.id === 'header' ? p.y + p.h + 30 : p.id === 'usb' ? p.y + 82 : p.id === 'hdmi' || p.id === 'power' || p.id === 'mipi' ? p.y - 12 : p.y + p.h / 2 + 8;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={p.name}
      aria-pressed={selected}
      onClick={select}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select();
        }
      }}
      style={{ cursor: 'pointer', outline: 'none' }}
      className="pi-part"
    >
      <rect x={p.x - 8} y={p.y - 8} width={p.w + 16} height={p.h + 16} rx="8" fill={selected ? ui.accent : '#fff'} opacity={selected ? 0.3 : 0} className="pi-part__hover" />
      <PartShape p={p} />
      {LABEL[p.id] && (
        <text x={lx} y={ly} textAnchor="middle" fontSize={p.id === 'sd' ? 18 : 22} fontWeight="700" fill={dark || p.id === 'sd' || ['hdmi', 'power', 'mipi', 'header'].includes(p.id) ? '#fff' : ui.ink} style={{ pointerEvents: 'none' }}>
          {LABEL[p.id]}
        </text>
      )}
      <rect x={p.x - 4} y={p.y - 4} width={p.w + 8} height={p.h + 8} rx="6" fill="none" stroke={selected ? ui.accent : 'transparent'} strokeWidth="6" />
    </g>
  );
}

export default function PiBoardExplorer() {
  const [model, setModel] = useState('pi5');
  const [sel, setSel] = useState('soc');
  const parts = partsFor(model);
  const part = parts.find((p) => p.id === sel) ?? parts[0];
  const s = PI_SPECS[model];
  return (
    <FigureFrame
      title="A whole computer on one board"
      kind="interactive"
      hint="Click any part of the board (or Tab to it and press Enter), then switch between Pi 4 and Pi 5."
      caption={`A processor at ${s.clockGHz} GHz, gigabytes of memory, video, USB and networking: a full Linux computer. The 40-pin header along the top edge is where your circuits connect.`}
      illustrative="parts are simple shapes in roughly their places; the Pi 4 and Pi 5 layouts differ in detail."
      description={`Simplified ${s.name} seen from above, with clickable parts: ${parts.map((p) => p.name).join(', ')}. Selected: ${part.name}. ${part.text(model)}`}
      controls={<Segmented label="Model" value={model} options={[{ value: 'pi4', label: 'Pi 4' }, { value: 'pi5', label: 'Pi 5' }]} onChange={setModel} />}
    >
      <style>{'.pi-part:hover .pi-part__hover{opacity:.22} .pi-part:focus-visible .pi-part__hover{opacity:.4}'}</style>
      <svg className="fk-svg" viewBox="-20 -14 890 594" role="group" aria-label={`${s.name} with clickable parts`} style={{ maxWidth: 640, margin: '0 auto', display: 'block' }}>
        <rect x="0" y="0" width="850" height="560" rx="30" fill={BOARD} />
        {[[35, 35], [615, 35], [35, 525], [615, 525]].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="17" fill="#d8b04c" stroke="#fffaf0" strokeWidth="6" />
        ))}
        <text x="330" y="150" textAnchor="middle" fontSize="30" fontWeight="800" fill="#fff" opacity="0.85">{model === 'pi5' ? 'Raspberry Pi 5' : 'Raspberry Pi 4'}</text>
        {parts.map((p) => (
          <Part key={p.id} p={p} selected={p.id === part.id} onSelect={setSel} />
        ))}
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{part.name}</p>
        <p>{part.text(model)}</p>
      </div>
    </FigureFrame>
  );
}

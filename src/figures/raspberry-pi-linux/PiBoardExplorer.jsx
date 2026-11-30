import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import BoardArt from '../kit/BoardArt.jsx';
import { Segmented } from '../kit/controls.jsx';
import { BOARD_ART, boardCredits } from '../kit/boards/index.js';
import { partsFor, PI_SPECS } from './piModel.js';

// A Raspberry Pi from above: the Fritzing Pi 4 artwork, or Dopant's Pi 5 drawn from Raspberry Pi's
// mechanical drawing (kit/boards). Every part is clickable (or focusable, Enter/Space) and the panel
// says what it does, with the numbers for the Pi 4 or the Pi 5.

// Which drawn parts make up each clickable part, per model (positions live in kit/boards/index.js).
const AREAS = {
  soc: ['soc'],
  ram: ['ram'],
  rp1: ['rp1'],
  sd: ['sd'],
  power: ['power'],
  hdmi: ['hdmi0', 'hdmi1'],
  mipi: { pi4: ['display', 'camera'], pi5: ['mipi0', 'mipi1'] },
  header: ['header'],
  usb: ['usb'],
  eth: ['eth', 'wireless'],
  button: ['button'],
};

const LABEL = { soc: 'processor', ram: 'RAM', rp1: 'RP1', sd: 'microSD', power: 'USB-C', hdmi: 'micro HDMI', mipi: 'camera / display', header: '40-pin header', usb: 'USB', eth: 'Ethernet', button: '' };

function areasFor(id, model) {
  const names = Array.isArray(AREAS[id]) ? AREAS[id] : AREAS[id][model];
  return names.map((n) => BOARD_ART[model].parts[n]);
}

/** A part's name on a dark tag, placed beside or over the part (millimetres on the board). */
function Tag({ id, areas, model }) {
  const a = id === 'mipi' && model === 'pi4' ? areas[1] : areas[0];
  const text = LABEL[id];
  if (!text) return null;
  const size = 2.5;
  const w = text.length * size * 0.56 + 1.8;
  let x = a.x + a.w / 2;
  let y = a.y + a.h / 2;
  if (id === 'power' || id === 'hdmi') y = a.y - 2.2;
  if (id === 'hdmi') x = a.x + a.w + (model === 'pi5' ? 3.4 : 5); // between the two sockets
  if (id === 'mipi') {
    x = model === 'pi5' ? a.x + a.w + 3.1 : a.x - 9.5; // pi4: beside the camera connector
    y = model === 'pi5' ? a.y - 2.2 : a.y + a.h / 2 - 3;
  }
  if (id === 'sd') x = a.x + a.w / 2 + 1;
  return (
    <g style={{ pointerEvents: 'none' }}>
      <rect x={x - w / 2} y={y - size * 0.78} width={w} height={size * 1.3} rx="0.7" fill="#101010" opacity="0.74" />
      <text x={x} y={y + size * 0.3} textAnchor="middle" fontSize={size} fontWeight="700" fill="#fff">{text}</text>
    </g>
  );
}

export default function PiBoardExplorer() {
  const [model, setModel] = useState('pi5');
  const [sel, setSel] = useState('soc');
  const parts = partsFor(model);
  const part = parts.find((p) => p.id === sel) ?? parts[0];
  const s = PI_SPECS[model];
  const art = BOARD_ART[model];
  const spots = parts.map((p) => ({ id: p.id, name: p.name, areas: areasFor(p.id, model) }));
  const sd = art.parts.sd;
  return (
    <FigureFrame
      title="A whole computer on one board"
      kind="interactive"
      hint="Click any part of the board (or Tab to it and press Enter), then switch between Pi 4 and Pi 5."
      caption={`A processor at ${s.clockGHz} GHz, gigabytes of memory, video, USB and networking: a full Linux computer. The 40-pin header along the top edge is where your circuits connect.`}
      illustrative={`the microSD slot is on the underside; its dashed outline is approximate. ${boardCredits('pi4', 'pi5')}`}
      description={`${s.name} seen from above, with clickable parts: ${parts.map((p) => p.name).join(', ')}. Selected: ${part.name}. ${part.text(model)}`}
      controls={<Segmented label="Model" value={model} options={[{ value: 'pi4', label: 'Pi 4' }, { value: 'pi5', label: 'Pi 5' }]} onChange={setModel} />}
    >
      <BoardArt art={art} parts={spots} selected={part.id} onSelect={setSel} label={`${s.name} with clickable parts`}>
        <rect x={sd.x} y={sd.y} width={sd.w} height={sd.h} rx="1" fill="#fffaf0" fillOpacity="0.12" stroke="#fff" strokeWidth="0.45" strokeDasharray="1.6 1.2" />
        {spots.map((p) => <Tag key={p.id} id={p.id} areas={p.areas} model={model} />)}
      </BoardArt>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{part.name}</p>
        <p>{part.text(model)}</p>
      </div>
    </FigureFrame>
  );
}

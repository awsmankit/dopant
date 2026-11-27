import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { ExplorableDoc, Hot } from './ExplorableDoc.jsx';
import { useExplorer } from './explorer.js';
import { CASES, netsOf, dotMatters } from './junctionModel.js';

const NET_COLOURS = [ui.accent, ui.blue];
const TITLES = { 'cross-dot': 'Crossing 1', cross: 'Crossing 2', tee: 'Wire ending on a wire' };
const tileTitle = (id, dot) => (id === 'tee' ? TITLES.tee : dot ? 'Crossing with a dot' : 'Crossing, no dot');

export default function JunctionVsCrossing() {
  const [dots, setDots] = useState(() => Object.fromEntries(CASES.map((c) => [c.id, c.dot])));
  const state = CASES.map((c) => {
    const nets = netsOf(c.wires, dots[c.id] ? [c.at] : []);
    const netOf = Object.fromEntries(nets.flatMap((n, k) => n.wires.map((w) => [w, k])));
    return { c, nets, netOf, connected: nets.length === 1 };
  });

  const related = (id) => {
    const [caseId, wireId] = splitId(id);
    const s = state.find((t) => t.c.id === caseId);
    if (!s || wireId === 'dot') return s ? s.c.wires.map((w) => `${caseId}:${w.id}`) : [];
    const k = s.netOf[wireId];
    return s.nets[k].wires.map((w) => `${caseId}:${w}`);
  };
  const ex = useExplorer({ related });

  const items = {};
  for (const s of state) {
    const { c, nets, netOf } = s;
    const matters = dotMatters(c.wires[0], c.wires[1]);
    for (const w of c.wires) {
      const net = nets[netOf[w.id]];
      const pins = net.wires.flatMap((id) => c.wires.find((x) => x.id === id).ends.filter(Boolean));
      items[`${c.id}:${w.id}`] = {
        tag: net.name,
        tone: NET_COLOURS[netOf[w.id]],
        title: `This wire is on ${net.name}`,
        body: s.connected
          ? 'Both wires light up: they are one net, so every end is at the same voltage.'
          : 'Only this wire lights up. The other wire passes over it without touching: a separate net.',
        facts: [['Ends on this net', pins.join(', ')]],
      };
    }
    items[`${c.id}:dot`] = {
      tag: matters ? 'Crossing · click to toggle' : 'T junction · click to toggle',
      title: dots[c.id] ? 'Junction dot: connected' : matters ? 'No dot: not connected' : 'No dot drawn, still connected',
      body: matters
        ? dots[c.id]
          ? 'The dot joins the two wires into one net. Click to remove it and watch them split into NET1 and NET2.'
          : 'Two wires that only cross mid-way are not connected. Click to add a dot and they become one net.'
        : 'A wire that ends on another wire connects to it, dot or not: in KiCad only wire ends make connections, and the tool draws the dot for you. Leave it out on paper and a reader may doubt it, so always draw it.',
    };
  }

  const intro = {
    title: 'Does a crossing connect?',
    body: 'Hover or tap a wire: everything on the same net lights up. Click a crossing point to add or remove its junction dot. Wires of the same colour are one net.',
  };

  const toggle = (id) => setDots((d) => ({ ...d, [id]: !d[id] }));
  const summary = state.map((s) => `${tileTitle(s.c.id, dots[s.c.id])}: ${dots[s.c.id] ? 'dot' : 'no dot'}, ${s.nets.length === 1 ? 'one net NET1' : 'two nets NET1 and NET2'}`).join('; ');

  return (
    <FigureFrame
      title="A dot connects, a crossing does not"
      hint="Click the circled crossing points to add or remove the dot, and watch the net names change."
      caption="Two wires that cross are only connected if a junction dot sits on the crossing. A wire that ends on another always connects, and tools draw the dot for you."
      description={`Three small drawings. ${summary}. A crossing without a dot is two separate nets; a dot joins them; a wire ending on the middle of another is always connected.`}
    >
      <ExplorableDoc ex={ex} items={items} intro={intro} minDrawing={440}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 6, maxWidth: 640, margin: '0 auto' }}>
          {state.map((s) => (
            <Tile key={s.c.id} s={s} dot={dots[s.c.id]} onToggle={() => toggle(s.c.id)} ex={ex} />
          ))}
        </div>
      </ExplorableDoc>
    </FigureFrame>
  );
}

function splitId(id) {
  const i = id.indexOf(':');
  return [id.slice(0, i), id.slice(i + 1)];
}

function Tile({ s, dot, onToggle, ex }) {
  const { c, nets, netOf, connected } = s;
  const anyLitHere = c.wires.some((w) => ex.lit.has(`${c.id}:${w.id}`));
  return (
    <svg viewBox="0 0 200 276" style={{ width: '100%', display: 'block' }} role="group" aria-label={tileTitle(c.id, dot)}>
      <text x="100" y="16" textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
        {tileTitle(c.id, dot)}
      </text>
      <rect x="40" y="25" width="120" height="22" rx="11" fill={connected ? ui.ok : ui.bad} />
      <text x="100" y="40" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">
        {connected ? (c.id === 'tee' ? 'connected (T)' : 'connected') : 'not connected'}
      </text>
      <g transform="translate(0 40)">
        {c.wires.map((w) => {
          const id = `${c.id}:${w.id}`;
          const col = NET_COLOURS[netOf[w.id]];
          const lit = ex.lit.has(id);
          const dim = anyLitHere && !lit;
          return (
            <Hot key={w.id} id={id} label={`${TITLES[c.id]}: wire ${w.ends.filter(Boolean).join(' to ')}`}>
              {() => (
                <g opacity={dim ? 0.3 : 1} style={{ transition: 'opacity 150ms' }}>
                  <line x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} stroke="transparent" strokeWidth="18" />
                  <line x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} stroke={col} strokeWidth={lit ? 5 : 3} strokeLinecap="round" style={{ transition: 'stroke 200ms' }} />
                  {w.ends.map((name, k) =>
                    name ? (
                      <g key={name}>
                        <circle cx={k ? w.x2 : w.x1} cy={k ? w.y2 : w.y1} r="5" fill="#fffaf0" stroke={col} strokeWidth="2.5" />
                        <text
                          x={(k ? w.x2 : w.x1) + (w.y1 === w.y2 ? (k ? 0 : 0) : 12)}
                          y={(k ? w.y2 : w.y1) + (w.y1 === w.y2 ? -10 : 4)}
                          textAnchor={w.y1 === w.y2 ? 'middle' : 'start'}
                          fontSize="12"
                          fontWeight="700"
                          fill={col}
                        >
                          {name}
                        </text>
                      </g>
                    ) : null,
                  )}
                </g>
              )}
            </Hot>
          );
        })}
        <Hot id={`${c.id}:dot`} onActivate={onToggle} label={`${TITLES[c.id]}: junction dot ${dot ? 'on' : 'off'}. Press to toggle.`}>
          {({ active }) => (
            <g>
              <circle cx={c.at[0]} cy={c.at[1]} r="16" fill={active ? '#fde3cc' : 'transparent'} stroke={ui.accent} strokeWidth="1.8" strokeDasharray="4 3" />
              {dot && <circle cx={c.at[0]} cy={c.at[1]} r="6.5" fill={NET_COLOURS[0]} />}
            </g>
          )}
        </Hot>
      </g>
      <g transform="translate(100 250)">
        {nets.map((n, k) => {
          const pins = n.wires.flatMap((id) => c.wires.find((x) => x.id === id).ends.filter(Boolean));
          return (
            <text key={n.name} x="0" y={k * 17 - (nets.length - 1) * 8} textAnchor="middle" fontSize="12" fontWeight="700" fill={NET_COLOURS[k]}>
              {n.name}: {pins.join(', ')}
            </text>
          );
        })}
      </g>
    </svg>
  );
}

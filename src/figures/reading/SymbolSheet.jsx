import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { ExplorableDoc, Hot } from './ExplorableDoc.jsx';
import { useExplorer, useWidth } from './explorer.js';
import {
  Place,
  ResistorUS,
  ResistorIEC,
  Capacitor,
  PolarisedCap,
  Inductor,
  Diode,
  BJT,
  MOSFET,
  OpAmp,
  Switch,
  Crystal,
  Connector,
  Fuse,
  Ground,
  RailFlag,
} from './symbols.jsx';
import { SYMBOLS } from './symbolSheet.js';

function Pin({ x, y, t, hl, anchor = 'start' }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize="13" fontWeight="800" fill={hl ?? ui.blue}>
      {t}
    </text>
  );
}

// Each symbol drawn in a 150 x 120 box, centred near (75, 60). `hl` colours the part to look at.
function drawSymbol(id, c, hl) {
  const two = (el) => <Place x={75} y={30}>{el}</Place>;
  switch (id) {
    case 'res-us':
      return two(<ResistorUS c={c} />);
    case 'res-iec':
      return two(<ResistorIEC c={c} />);
    case 'cap':
      return two(<Capacitor c={c} />);
    case 'polcap':
      return (
        <>
          {two(<PolarisedCap c={c} plus={false} />)}
          <Pin x={95} y={50} t="+" hl={hl} />
          <Pin x={95} y={88} t="−" hl={hl} />
        </>
      );
    case 'ind':
      return two(<Inductor c={c} />);
    case 'diode':
    case 'led':
    case 'zener':
      return (
        <>
          {two(<Diode c={c} kind={id === 'diode' ? 'plain' : id} barColor={hl} />)}
          <Pin x={61} y={36} t="A" anchor="end" />
          <Pin x={61} y={88} t="K" anchor="end" hl={hl} />
          <text x="40" y="50" textAnchor="end" fontSize="10" fill={ui.ink2}>anode</text>
          <text x="40" y="76" textAnchor="end" fontSize="10" fill={hl ?? ui.ink2}>cathode</text>
        </>
      );
    case 'npn':
    case 'pnp': {
      const npn = id === 'npn';
      return (
        <>
          <Place x={80} y={60}>
            <BJT type={id} c={c} arrowColor={hl} />
          </Place>
          <Pin x={50} y={54} t="B" anchor="end" />
          <Pin x={96} y={34} t={npn ? 'C' : 'E'} hl={npn ? undefined : hl} />
          <Pin x={96} y={94} t={npn ? 'E' : 'C'} hl={npn ? hl : undefined} />
        </>
      );
    }
    case 'nmos':
    case 'pmos': {
      const n = id === 'nmos';
      return (
        <>
          <Place x={80} y={60}>
            <MOSFET type={n ? 'n' : 'p'} c={c} arrowColor={hl} />
          </Place>
          <Pin x={50} y={54} t="G" anchor="end" />
          <Pin x={96} y={34} t={n ? 'D' : 'S'} hl={n ? undefined : hl} />
          <Pin x={96} y={94} t={n ? 'S' : 'D'} hl={n ? hl : undefined} />
        </>
      );
    }
    case 'opamp':
      return (
        <>
          <Place x={75} y={60}>
            <OpAmp c={c} />
          </Place>
          <Pin x={38} y={44} t="−" anchor="end" hl={hl} />
          <Pin x={38} y={80} t="+" anchor="end" hl={hl} />
          <Pin x={112} y={54} t="out" />
        </>
      );
    case 'switch':
      return two(<Switch c={c} />);
    case 'crystal':
      return two(<Crystal c={c} />);
    case 'conn':
      return (
        <Place x={58} y={30}>
          <Connector pins={4} c={c} />
        </Place>
      );
    case 'fuse':
      return two(<Fuse c={c} />);
    case 'gnd-signal':
    case 'gnd-chassis':
    case 'gnd-earth': {
      const kind = id.slice(4);
      return (
        <>
          <Place x={75} y={40}>
            <Ground kind={kind} c={hl ?? c} />
          </Place>
          <path d="M75,22 L75,40" stroke={c} strokeWidth="2" />
          <text x="75" y="84" textAnchor="middle" fontSize="12" fontWeight="700" fill={hl ?? ui.ink2}>
            {kind === 'signal' ? 'GND' : kind === 'chassis' ? 'CHASSIS' : 'EARTH'}
          </text>
        </>
      );
    }
    case 'rail':
      return (
        <>
          <Place x={75} y={64}>
            <RailFlag name="+3V3" c={hl ?? c} fontSize={13} />
          </Place>
          <path d="M75,64 L75,90" stroke={c} strokeWidth="2" />
        </>
      );
    default:
      return null;
  }
}

export default function SymbolSheet() {
  const ex = useExplorer({ track: SYMBOLS.map((s) => s.id) });
  const [gridRef, gw] = useWidth();
  const cols = gw > 640 ? 5 : gw > 460 ? 4 : 3;

  const items = Object.fromEntries(
    SYMBOLS.map((s) => [
      s.id,
      {
        tag: s.part,
        title: s.name,
        body: <BigSymbol s={s} />,
        facts: [
          ['Looks like', s.looks.replace(/`/g, '')],
          ['Check', s.check],
          ...(s.tell ? [['Tell the ends apart', s.tell]] : []),
        ],
      },
    ]),
  );
  const intro = {
    title: 'A page of symbols to read against',
    body: 'Hover or tap any symbol to see it large, with the part to look at highlighted. Pin names in blue are the ones that are easy to confuse.',
  };

  return (
    <FigureFrame
      title="Schematic symbols and their pin names"
      hint="Hover or tap a symbol: the part that tells its ends apart lights up in orange."
      caption="Read the value and the reference designator and the drawing style hardly matters. What matters is which end is which: the cathode bar, the emitter arrow, the MOSFET arrow and the + mark."
      description={`A reference sheet of ${SYMBOLS.length} schematic symbols: ${SYMBOLS.map((s) => `${s.name}${s.pins.length ? ` (pins ${s.pins.join(', ')})` : ''}`).join('; ')}. The emitter arrow points out of an NPN and into a PNP; the diode bar is the cathode.`}
    >
      <ExplorableDoc ex={ex} items={items} intro={intro} minDrawing={440} panelWidth={280}>
        <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 6 }}>
          {SYMBOLS.map((s) => (
            <svg key={s.id} viewBox="0 0 150 140" style={{ width: '100%', display: 'block' }} role="group" aria-label={s.name}>
              <Hot id={s.id}>
                {({ lit }) => (
                  <g>
                    <rect x="1" y="1" width="148" height="138" rx="10" fill={lit ? '#fff7ea' : '#fffaf0'} stroke={lit ? ui.accent : '#dfc59a'} strokeWidth={lit ? 2.5 : 1.2} />
                    {drawSymbol(s.id, ui.ink, lit && s.tell ? ui.accent : undefined)}
                    <text x="75" y="128" textAnchor="middle" fontSize="13" fontWeight="800" fill={ui.ink}>
                      {s.name}
                    </text>
                  </g>
                )}
              </Hot>
            </svg>
          ))}
        </div>
      </ExplorableDoc>
    </FigureFrame>
  );
}

function BigSymbol({ s }) {
  return (
    <svg viewBox="0 10 150 100" style={{ width: '100%', maxWidth: 240, display: 'block', margin: '4px auto 6px' }} aria-hidden="true">
      {drawSymbol(s.id, ui.ink, s.tell ? ui.accent : undefined)}
    </svg>
  );
}

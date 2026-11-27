import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { ExplorableDoc, Hot } from './ExplorableDoc.jsx';
import { useExplorer, useWidth } from './explorer.js';
import { Place, ResistorUS, Capacitor, PushButton, Diode, BJT, MOSFET, Crystal, Ground, RailFlag, Dot } from './symbols.jsx';
import { SUBCIRCUITS, QUIZ_ORDER } from './subcircuits.js';

const BY_ID = Object.fromEntries(SUBCIRCUITS.map((s) => [s.id, s]));

function Wire({ d, c }) {
  return <path d={d} fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />;
}
function T({ x, y, children, anchor = 'start', c = ui.ink2, size = 12, weight = 600 }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={weight} fill={c}>
      {children}
    </text>
  );
}

// Each drawing lives in a 200 x 165 box. `tell` is the rectangle outlined when the tile is active.
const DRAWINGS = {
  divider: {
    tell: [112, 78, 80, 24],
    draw: (c) => (
      <>
        <Place x={100} y={30}><RailFlag name="+V" c={c} fontSize={11} /></Place>
        <Place x={100} y={30}><ResistorUS c={c} /></Place>
        <Place x={100} y={90}><ResistorUS c={c} /></Place>
        <Place x={100} y={150}><Ground c={c} /></Place>
        <Wire d="M100,90 L170,90" c={c} />
        <Dot x={100} y={90} c={c} />
        <circle cx="172" cy="90" r="3" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <T x={70} y={64} anchor="end">R1</T>
        <T x={70} y={124} anchor="end">R2</T>
        <T x={172} y={82} anchor="middle">out</T>
      </>
    ),
  },
  rc: {
    tell: [98, 64, 46, 84],
    draw: (c) => (
      <>
        <circle cx="20" cy="70" r="3" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <Wire d="M23,70 L40,70" c={c} />
        <Place x={40} y={70} rot={-90}><ResistorUS c={c} /></Place>
        <Wire d="M100,70 L177,70" c={c} />
        <circle cx="180" cy="70" r="3" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <Dot x={120} y={70} c={c} />
        <Place x={120} y={70}><Capacitor c={c} /></Place>
        <Place x={120} y={130}><Ground c={c} /></Place>
        <T x={20} y={58} anchor="middle">in</T>
        <T x={180} y={58} anchor="middle">out</T>
        <T x={70} y={58} anchor="middle">R</T>
        <T x={140} y={104}>C</T>
      </>
    ),
  },
  pullup: {
    tell: [36, 26, 48, 70],
    draw: (c) => (
      <>
        <Place x={60} y={30}><RailFlag name="+5V" c={c} fontSize={11} /></Place>
        <Place x={60} y={30}><ResistorUS c={c} /></Place>
        <Wire d="M60,90 L140,90" c={c} />
        <Dot x={60} y={90} c={c} />
        <Place x={60} y={90}><PushButton c={c} /></Place>
        <Place x={60} y={150}><Ground c={c} /></Place>
        <rect x="140" y="70" width="44" height="40" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <T x={146} y={94}>pin</T>
        <T x={78} y={64}>10 kΩ</T>
      </>
    ),
  },
  decoupling: {
    tell: [26, 50, 52, 82],
    draw: (c) => (
      <>
        <Place x={50} y={36}><RailFlag name="VCC" c={c} fontSize={11} /></Place>
        <Wire d="M50,36 L50,60 L110,60" c={c} />
        <Dot x={50} y={60} c={c} />
        <Place x={50} y={60}><Capacitor c={c} /></Place>
        <Wire d="M50,120 L110,120" c={c} />
        <Dot x={50} y={120} c={c} />
        <Wire d="M50,120 L50,134" c={c} />
        <Place x={50} y={134}><Ground c={c} /></Place>
        <rect x="110" y="44" width="64" height="92" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <Wire d="M174,64 L188,64 M174,116 L188,116" c={c} />
        <T x={115} y={64}>VCC</T>
        <T x={115} y={124}>GND</T>
        <T x={142} y={94} anchor="middle" weight={800} c={ui.ink}>IC</T>
        <T x={70} y={86}>100</T>
        <T x={70} y={98}>nF</T>
      </>
    ),
  },
  led: {
    tell: [34, 52, 72, 36],
    draw: (c) => (
      <>
        <rect x="4" y="50" width="30" height="40" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <T x={8} y={74}>pin</T>
        <Place x={40} y={70} rot={-90}><ResistorUS c={c} /></Place>
        <Wire d="M34,70 L40,70 M100,70 L140,70" c={c} />
        <Place x={140} y={70}><Diode kind="led" c={c} /></Place>
        <Place x={140} y={130}><Ground c={c} /></Place>
        <T x={70} y={58} anchor="middle">R</T>
        <T x={118} y={104} anchor="end">LED</T>
      </>
    ),
  },
  npn: {
    tell: [104, 22, 52, 62],
    draw: (c) => (
      <>
        <Place x={130} y={24}><RailFlag name="+5V" c={c} fontSize={11} /></Place>
        <Wire d="M130,24 L130,32 M130,68 L130,75" c={c} />
        <rect x="116" y="32" width="28" height="36" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <T x={130} y={54} anchor="middle" size={10}>load</T>
        <Place x={120} y={105}><BJT type="npn" c={c} /></Place>
        <Place x={30} y={105} rot={-90}><ResistorUS c={c} /></Place>
        <Wire d="M14,105 L30,105" c={c} />
        <circle cx="12" cy="105" r="3" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <Place x={130} y={135}><Ground c={c} /></Place>
        <T x={12} y={94} anchor="middle">in</T>
        <T x={60} y={94} anchor="middle">R</T>
        <T x={146} y={110}>NPN</T>
      </>
    ),
  },
  crystal: {
    tell: [56, 30, 88, 40],
    draw: (c) => (
      <>
        <rect x="30" y="4" width="140" height="22" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <T x={44} y={19} size={10}>XTAL1</T>
        <T x={156} y={19} size={10} anchor="end">XTAL2</T>
        <Wire d="M60,26 L60,50 L70,50 M130,50 L140,50 L140,26" c={c} />
        <Place x={70} y={50} rot={-90}><Crystal c={c} /></Place>
        <Dot x={60} y={50} c={c} />
        <Dot x={140} y={50} c={c} />
        <Place x={60} y={50}><Capacitor c={c} /></Place>
        <Place x={140} y={50}><Capacitor c={c} /></Place>
        <Place x={60} y={110}><Ground c={c} /></Place>
        <Place x={140} y={110}><Ground c={c} /></Place>
        <T x={40} y={86} anchor="end">22 pF</T>
        <T x={160} y={86}>22 pF</T>
      </>
    ),
  },
  reset: {
    tell: [136, 66, 56, 48],
    draw: (c) => (
      <>
        <Place x={60} y={30}><RailFlag name="+5V" c={c} fontSize={11} /></Place>
        <Place x={60} y={30}><ResistorUS c={c} /></Place>
        <Wire d="M60,90 L140,90" c={c} />
        <Dot x={60} y={90} c={c} />
        <Place x={60} y={90}><PushButton c={c} /></Place>
        <Place x={60} y={150}><Ground c={c} /></Place>
        <rect x="140" y="70" width="48" height="40" fill="#fffaf0" stroke={c} strokeWidth="2" />
        <text x="164" y="94" textAnchor="middle" fontSize="10" fontWeight="800" fill={ui.ink}>RESET</text>
        <line x1="148" x2="180" y1="83" y2="83" stroke={ui.ink} strokeWidth="1.2" />
        <T x={78} y={64}>10 kΩ</T>
      </>
    ),
  },
  level: {
    tell: [6, 6, 188, 32],
    draw: (c) => (
      <>
        <Place x={36} y={36}><RailFlag name="3V3" c={c} fontSize={10} /></Place>
        <Place x={100} y={36}><RailFlag name="3V3" c={c} fontSize={10} /></Place>
        <Place x={164} y={36}><RailFlag name="5V" c={c} fontSize={10} /></Place>
        <Place x={36} y={36} scale={0.8}><ResistorUS c={c} /></Place>
        <Place x={164} y={36} scale={0.8}><ResistorUS c={c} /></Place>
        <Wire d="M100,36 L100,82" c={c} />
        <Place x={100} y={112} rot={90}><MOSFET type="n" c={c} /></Place>
        <Wire d="M36,84 L36,122 L70,122 M164,84 L164,122 L130,122 M36,122 L10,122 M164,122 L190,122" c={c} />
        <Dot x={36} y={122} c={c} />
        <Dot x={164} y={122} c={c} />
        <T x={12} y={140} size={10}>3.3 V side</T>
        <T x={190} y={140} size={10} anchor="end">5 V side</T>
      </>
    ),
  },
};

export default function SubcircuitGallery() {
  const ex = useExplorer({ track: SUBCIRCUITS.map((s) => s.id) });
  const [gridRef, gridWidth] = useWidth();
  const cols = gridWidth > 480 ? 3 : 2;
  const [quiz, setQuiz] = useState(null);
  const quizRef = useRef(null);
  const quizOn = quiz !== null;
  useEffect(() => {
    if (quizOn) quizRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [quizOn]); // { i, score, misses, found: Set, msg }

  const items = Object.fromEntries(
    SUBCIRCUITS.map((s) => [
      s.id,
      quiz && !quiz.found.has(s.id)
        ? { tag: 'Quiz', title: 'Which one is this?', body: 'Click the drawing that matches the name in the prompt.' }
        : { tag: 'Sub-circuit', title: s.name, body: s.looks, facts: [['Does', s.does], ['Spot it by', s.tell]] },
    ]),
  );

  const target = quiz ? QUIZ_ORDER[quiz.i] : null;
  const answer = (id) => {
    if (!quiz || quiz.i >= QUIZ_ORDER.length) return;
    if (id === target) {
      const found = new Set(quiz.found).add(id);
      setQuiz({ ...quiz, i: quiz.i + 1, score: quiz.score + 1, found, msg: `Yes: that is the ${BY_ID[id].name.toLowerCase()}. ${BY_ID[id].tell}` });
    } else {
      setQuiz({ ...quiz, misses: quiz.misses + 1, msg: `Not that one. Look for this: ${BY_ID[target].tell}` });
    }
  };
  const done = quiz && quiz.i >= QUIZ_ORDER.length;

  const intro = quiz
    ? {
        tag: 'Quiz',
        title: done ? `All nine found, with ${quiz.misses} wrong ${quiz.misses === 1 ? 'click' : 'clicks'}` : `Find the ${BY_ID[target].name.toLowerCase()}`,
        body: quiz.msg ?? 'Names are hidden. Click the drawing that matches.',
      }
    : { title: 'Nine shapes to know on sight', body: 'Hover or tap a drawing to see how to recognise it and what it does. When you are ready, test yourself with the names hidden.' };

  const quizPanel = quiz && (
    <div aria-live="polite" style={{ padding: '8px 10px', borderRadius: 8, background: done ? '#e3f1e8' : '#fff3df', border: `1.5px solid ${done ? ui.ok : ui.accent}` }}>
      <div style={{ fontWeight: 800 }}>{done ? 'Done' : `Find: ${BY_ID[target].name}`}</div>
      {quiz.msg && <div style={{ fontSize: '0.84rem', color: ui.ink2, marginTop: 2 }}>{quiz.msg}</div>}
    </div>
  );

  return (
    <FigureFrame
      title="Nine sub-circuits to spot on sight"
      hint="Hover a drawing to learn its tell, then press “Test yourself” and find each one with the names hidden."
      caption="Most of any schematic is built from these nine small blocks. Spot them first and a large drawing breaks into a handful of named parts around the main chip."
      description={`A gallery of nine small schematics: ${SUBCIRCUITS.map((s) => `${s.name} (${s.looks})`).join(' ')}${quiz ? ` Quiz in progress: ${quiz.score} of 9 found.` : ''}`}
      controls={
        <>
          {quiz ? (
            <>
              <Readout label="Found" value={`${quiz.score} / 9`} tone={done ? 'good' : undefined} />
              <Readout label="Wrong clicks" value={String(quiz.misses)} />
              <Button onClick={() => setQuiz(null)}>Show the names</Button>
            </>
          ) : (
            <Button primary onClick={() => setQuiz({ i: 0, score: 0, misses: 0, found: new Set(), msg: null })}>
              Test yourself
            </Button>
          )}
        </>
      }
    >
      <ExplorableDoc ex={ex} items={items} intro={intro} minDrawing={460}>
        {quizPanel && <div ref={quizRef} style={{ maxWidth: 720, margin: '0 auto 8px' }}>{quizPanel}</div>}
        <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 8, maxWidth: 720, margin: '0 auto' }}>
          {SUBCIRCUITS.map((s) => {
            const hidden = quiz && !quiz.found.has(s.id);
            return (
              <svg key={s.id} viewBox="0 0 200 206" style={{ width: '100%', display: 'block' }} role="group" aria-label={hidden ? 'Hidden sub-circuit' : s.name}>
                <Hot id={s.id} onActivate={() => answer(s.id)} label={hidden ? 'Unnamed sub-circuit: is this the one?' : s.name}>
                  {({ lit }) => {
                    const c = lit && !hidden ? ui.accent : ui.ink;
                    const [tx, ty, tw, th] = DRAWINGS[s.id].tell;
                    const justFound = quiz && quiz.found.has(s.id);
                    return (
                      <g>
                        <rect x="1" y="1" width="198" height="204" rx="10" fill={lit ? '#fff7ea' : '#fffaf0'} stroke={justFound ? ui.ok : lit ? ui.accent : '#dfc59a'} strokeWidth={lit || justFound ? 2.5 : 1.5} />
                        <g transform="translate(0 8)">
                          {DRAWINGS[s.id].draw(c)}
                          {lit && !hidden && <rect x={tx} y={ty} width={tw} height={th} rx="8" fill="none" stroke={ui.ok} strokeWidth="2" strokeDasharray="5 4" />}
                        </g>
                        <text x="100" y="197" textAnchor="middle" fontSize="14" fontWeight="800" fill={hidden ? ui.ink2 : ui.ink}>
                          {hidden ? '?' : s.name}
                        </text>
                      </g>
                    );
                  }}
                </Hot>
              </svg>
            );
          })}
        </div>
      </ExplorableDoc>
    </FigureFrame>
  );
}

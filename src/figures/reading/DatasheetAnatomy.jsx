import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout, Segmented } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { ExplorableDoc, Hot } from './ExplorableDoc.jsx';
import { useExplorer, useWidth } from './explorer.js';
import { PAGES, REGIONS, GRADE, FIRST_READ, DETAILED_READ, QUESTIONS } from './datasheetAnatomy.js';

// Region rectangles inside a 100 x 130 page.
const RECT = {
  absmax: [9, 12, 82, 26],
  esd: [9, 42, 82, 14],
  recommended: [9, 60, 82, 28],
  thermal: [9, 92, 82, 30],
  electrical: [9, 12, 82, 62],
  timing: [9, 78, 82, 44],
};
const WHOLE = [5, 5, 90, 120];
const SPEC_LABEL = { absmax: 'ABS MAX', esd: 'ESD', recommended: 'RECOMMENDED', thermal: 'THERMAL', electrical: 'ELECTRICAL', timing: 'TIMING' };

function Lines({ x, y, w, n, gap = 6, c = '#cbbfae' }) {
  return Array.from({ length: n }, (_, i) => <rect key={i} x={x} y={y + i * gap} width={i === n - 1 ? w * 0.6 : w} height="2.4" rx="1" fill={c} />);
}
function Table({ x, y, w, rows, c = '#cbbfae' }) {
  return (
    <g>
      {Array.from({ length: rows }, (_, i) => (
        <line key={i} x1={x} x2={x + w} y1={y + i * 5} y2={y + i * 5} stroke={c} strokeWidth="1" />
      ))}
      <line x1={x + w * 0.45} x2={x + w * 0.45} y1={y} y2={y + (rows - 1) * 5} stroke={c} />
      <line x1={x + w * 0.7} x2={x + w * 0.7} y1={y} y2={y + (rows - 1) * 5} stroke={c} />
    </g>
  );
}

function PageArt({ id }) {
  const g = '#b9ab95';
  switch (id) {
    case 'front':
      return (
        <g>
          <rect x="12" y="12" width="50" height="6" fill="#6a4a33" />
          <Lines x={12} y={26} w={34} n={6} />
          <Lines x={54} y={26} w={34} n={4} />
          <Table x={12} y={70} w={76} rows={6} />
          <rect x="54" y="48" width="30" height="16" fill="none" stroke={g} />
        </g>
      );
    case 'rev':
      return <Table x={12} y={16} w={76} rows={18} />;
    case 'pins':
      return (
        <g>
          <rect x="34" y="14" width="32" height="56" fill="none" stroke="#6a4a33" strokeWidth="1.5" />
          <path d="M45,14 A5,5 0 0 0 55,14" fill="none" stroke="#6a4a33" />
          {Array.from({ length: 7 }, (_, i) => (
            <g key={i}>
              <line x1="27" x2="34" y1={20 + i * 7.5} y2={20 + i * 7.5} stroke="#6a4a33" />
              <line x1="66" x2="73" y1={20 + i * 7.5} y2={20 + i * 7.5} stroke="#6a4a33" />
            </g>
          ))}
          <Table x={12} y={80} w={76} rows={9} />
        </g>
      );
    case 'typical':
      return (
        <g>
          {[14, 70].map((y) => (
            <g key={y}>
              <path d={`M14,${y} L14,${y + 44} L88,${y + 44}`} fill="none" stroke="#6a4a33" />
              <path d={`M16,${y + 40} C40,${y + 36} 56,${y + 20} 86,${y + 4}`} fill="none" stroke={GRADE.typical.colour} strokeWidth="1.6" />
              <path d={`M16,${y + 42} C44,${y + 40} 60,${y + 28} 86,${y + 14}`} fill="none" stroke={GRADE.typical.colour} strokeWidth="1.6" strokeDasharray="3 2" />
            </g>
          ))}
        </g>
      );
    case 'measure':
      return (
        <g>
          <path d="M14,20 L30,20 L30,40 L50,40 L50,20 L70,20 L70,40 L86,40" fill="none" stroke="#6a4a33" />
          <path d="M14,60 L28,60 L32,76 L50,76 L54,60 L86,60" fill="none" stroke="#6a4a33" />
          <Lines x={14} y={90} w={72} n={5} />
        </g>
      );
    case 'detail':
      return (
        <g>
          {[
            [14, 16],
            [54, 16],
            [14, 44],
            [54, 44],
          ].map(([x, y]) => (
            <rect key={`${x}${y}`} x={x} y={y} width="30" height="18" fill="#f3e6cf" stroke="#6a4a33" />
          ))}
          <path d="M44,25 L54,25 M29,34 L29,44 M69,34 L69,44 M44,53 L54,53" stroke="#6a4a33" />
          <Lines x={14} y={74} w={72} n={8} />
        </g>
      );
    case 'app':
      return (
        <g>
          <rect x="40" y="18" width="24" height="30" fill="none" stroke="#6a4a33" strokeWidth="1.5" />
          <path d="M14,26 L40,26 M64,26 L86,26 M22,26 L22,40 M18,40 L26,40 M18,43 L26,43 M78,26 L78,36 L75,38 L81,41 L75,44 L78,46 L78,52" fill="none" stroke="#6a4a33" />
          <Lines x={14} y={62} w={72} n={9} />
        </g>
      );
    case 'layout':
      return (
        <g>
          <rect x="30" y="16" width="40" height="40" fill="#e9d9b8" stroke="#6a4a33" />
          {[22, 34, 46].map((y) => (
            <rect key={y} x="74" y={y} width="8" height="5" fill="#c47a45" />
          ))}
          <Lines x={14} y={66} w={72} n={9} />
        </g>
      );
    case 'mech':
      return (
        <g>
          <rect x="24" y="16" width="52" height="30" fill="none" stroke="#6a4a33" strokeWidth="1.5" />
          {Array.from({ length: 6 }, (_, i) => (
            <line key={i} x1={30 + i * 8} x2={30 + i * 8} y1="46" y2="54" stroke="#6a4a33" />
          ))}
          <path d="M24,60 L76,60 M24,58 L24,62 M76,58 L76,62" stroke={g} />
          <Table x={12} y={72} w={76} rows={10} />
        </g>
      );
    default:
      return null;
  }
}

export default function DatasheetAnatomy() {
  const [path, setPath] = useState('first');
  const [quiz, setQuiz] = useState(null);
  const quizRef = useRef(null);
  const quizOn = quiz !== null;
  useEffect(() => {
    if (quizOn) quizRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [quizOn]); // { i, score, misses, msg }
  const ex = useExplorer({ track: Object.keys(REGIONS) });
  const [gridRef, gw] = useWidth();
  const cols = gw > 640 ? 6 : gw > 420 ? 4 : 3;

  const items = Object.fromEntries(
    Object.entries(REGIONS).map(([id, r]) => [
      id,
      {
        tag: r.grade ? GRADE[r.grade].label : 'Section',
        tone: r.grade ? GRADE[r.grade].colour : ui.ink2,
        title: r.title,
        body: r.body,
        facts: [
          ...(r.example ? [['Example', r.example]] : []),
          ...(FIRST_READ.includes(id) ? [['First read', `step ${FIRST_READ.indexOf(id) + 1} of ${FIRST_READ.length}`]] : [['First read', 'later, for the detailed read']]),
        ],
      },
    ]),
  );

  const q = quiz && quiz.i < QUESTIONS.length ? QUESTIONS[quiz.i] : null;
  const done = quiz && !q;
  const answer = (id) => {
    if (!q) return;
    if (id === q.a) setQuiz({ ...quiz, i: quiz.i + 1, score: quiz.score + 1, msg: `Right. ${q.why}` });
    else setQuiz({ ...quiz, misses: quiz.misses + 1, msg: `Not there: that is ${REGIONS[id].title.toLowerCase()}. Try again.` });
  };

  const order = path === 'first' ? FIRST_READ : path === 'detailed' ? DETAILED_READ : [];
  const intro = {
    title: 'A datasheet, page by page',
    body: 'Hover or tap any page or block to see what lives there. The numbers show the path for a first read. Coloured blocks are the grades of number: red never exceed, amber design inside, green guaranteed, blue timing, grey typical only.',
  };

  return (
    <FigureFrame
      title="Where everything lives in a datasheet"
      hint="Hover the pages to see what each holds, then press “Where would you look?” and click the right block for each question."
      caption="You never read a datasheet from page 1. First read: front page, pinout, absolute maximums, recommended conditions, electrical characteristics, then the application circuit. The rest is for when you need it."
      description={`A generic datasheet as ${PAGES.length} page thumbnails in reading order: ${PAGES.map((p) => p.short).join(', ')}. The specification pages are split into absolute maximum ratings (red), ESD, recommended operating conditions (amber), thermal information, electrical characteristics (green) and timing (blue); typical graphs are grey. First-read path: ${FIRST_READ.map((r) => REGIONS[r].title).join(', ')}.${quiz ? ` Quiz: ${quiz.score} of ${QUESTIONS.length} answered.` : ''}`}
      controls={
        <>
          <Segmented
            label="Reading path"
            value={path}
            options={[
              { value: 'first', label: 'First read' },
              { value: 'detailed', label: 'Detailed read' },
              { value: 'none', label: 'Hide' },
            ]}
            onChange={setPath}
          />
          {quiz ? (
            <>
              <Readout label="Answered" value={`${quiz.score} / ${QUESTIONS.length}`} tone={done ? 'good' : undefined} />
              <Readout label="Wrong clicks" value={String(quiz.misses)} />
              <Button onClick={() => setQuiz(null)}>End the quiz</Button>
            </>
          ) : (
            <Button primary onClick={() => setQuiz({ i: 0, score: 0, misses: 0, msg: null })}>
              Where would you look?
            </Button>
          )}
        </>
      }
    >
      <ExplorableDoc ex={ex} items={items} intro={intro} minDrawing={460}>
        {quiz && (
          <div ref={quizRef} aria-live="polite" style={{ marginBottom: 8, padding: '8px 10px', borderRadius: 8, background: done ? '#e3f1e8' : '#fff3df', border: `1.5px solid ${done ? ui.ok : ui.accent}` }}>
            <div style={{ fontWeight: 800 }}>{done ? `All ${QUESTIONS.length} answered, with ${quiz.misses} wrong ${quiz.misses === 1 ? 'click' : 'clicks'}.` : `Q${quiz.i + 1}. ${q.q}`}</div>
            {quiz.msg && <div style={{ fontSize: '0.86rem', color: ui.ink2, marginTop: 2 }}>{quiz.msg}</div>}
          </div>
        )}
        <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 6 }}>
          {PAGES.map((p, pi) => (
            <svg key={p.id} viewBox="0 0 100 154" style={{ width: '100%', display: 'block' }} role="group" aria-label={`Page ${pi + 1}: ${p.short}`}>
              <rect x="4" y="5" width="92" height="122" fill="#d9c49d" />
              <rect x="2" y="3" width="92" height="122" fill="#fff" stroke="#b99a62" />
              {p.regions.length === 1 ? (
                <Region id={p.id} rect={WHOLE} order={order} onAnswer={answer}>
                  <PageArt id={p.id} />
                </Region>
              ) : (
                p.regions.map((r) => (
                  <Region key={r} id={r} rect={RECT[r]} order={order} onAnswer={answer} spec>
                    <SpecArt id={r} rect={RECT[r]} />
                  </Region>
                ))
              )}
              <text x="50" y="142" textAnchor="middle" fontSize="11.5" fontWeight="800" fill={ui.ink}>
                {p.short}
              </text>
              <text x="50" y="153" textAnchor="middle" fontSize="8.5" fill={ui.ink2}>
                p. {pi + 1}
              </text>
            </svg>
          ))}
        </div>
      </ExplorableDoc>
    </FigureFrame>
  );
}

function SpecArt({ id, rect: [x, y, w, h] }) {
  const grade = REGIONS[id].grade;
  const col = grade ? GRADE[grade].colour : '#8a7a68';
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={col} opacity={grade ? 0.13 : 0.06} />
      <rect x={x} y={y} width="3" height={h} fill={col} />
      <text x={x + 6} y={y + 8} fontSize="7" fontWeight="800" fill={col}>
        {SPEC_LABEL[id]}
      </text>
      <Table x={x + 6} y={y + 12} w={w - 10} rows={Math.max(2, Math.floor((h - 12) / 5))} />
    </g>
  );
}

function Region({ id, rect: [x, y, w, h], order, onAnswer, children }) {
  const step = order.indexOf(id);
  const first = order === FIRST_READ;
  return (
    <Hot id={id} onActivate={() => onAnswer(id)}>
      {({ lit }) => (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="transparent" />
          {children}
          {lit && <rect x={x - 1} y={y - 1} width={w + 2} height={h + 2} rx="3" fill="none" stroke={ui.accent} strokeWidth="2.5" />}
          {step >= 0 && (
            <g>
              <circle cx={x + w - 8} cy={y + 9} r="8" fill={first ? ui.accent : '#fff'} stroke={first ? '#fff' : ui.ink2} strokeWidth="1.5" strokeDasharray={first ? '' : '2 2'} />
              <text x={x + w - 8} y={y + 12.5} textAnchor="middle" fontSize="10" fontWeight="800" fill={first ? '#fff' : ui.ink2}>
                {step + 1}
              </text>
            </g>
          )}
        </g>
      )}
    </Hot>
  );
}

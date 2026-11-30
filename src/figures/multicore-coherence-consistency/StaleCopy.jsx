import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button, Readout } from '../kit/controls.jsx';
import { ui } from '../kit/theme.js';
import { SvgButton } from './parts.jsx';
import { initialPair, plainAccess } from './multicoreModel.js';

// Aha: two private caches can hold two different values for the same address. Coherence fixes it by
// deleting (invalidating) the other copies whenever one core writes, so the next read must fetch the
// new value.

const W = 420;
const H = 330;
const MEM0 = 4;
const EXAMPLE = [
  { core: 0, op: 'read' },
  { core: 1, op: 'read' },
  { core: 1, op: 'write' },
  { core: 0, op: 'read' },
];
const CX = [14, 220];
const CWID = 186;

function sentence(step, coherent) {
  if (!step) return 'Both caches start empty and memory holds A = 4. Press Read on core 0, then on core 1, then Write on core 1, then Read on core 0.';
  const c = `Core ${step.core}`;
  if (step.op === 'write') {
    if (coherent && step.invalidated.length) return `${c} writes A = ${step.value} in its own cache. Coherence first deletes core ${step.invalidated[0]}'s copy.`;
    if (coherent) return `${c} writes A = ${step.value} in its own cache. No other copy exists, so nothing else changes.`;
    return `${c} writes A = ${step.value} in its own cache only. The other cache and memory still hold the old value.`;
  }
  const where = step.miss ? 'misses and fetches it' : 'finds its own copy';
  if (step.stale) return `${c} reads A, ${where}, and gets ${step.readValue}: a stale value. The latest write was different.`;
  return `${c} reads A, ${where}, and gets ${step.readValue}, the latest value.`;
}

export default function StaleCopy() {
  const [coherent, setCoherent] = useState(false);
  const [sys, setSys] = useState(() => initialPair(2, MEM0));
  const [step, setStep] = useState(null);
  const [staleReads, setStaleReads] = useState(0);
  const [k, setK] = useState(0);

  const doAccess = (base, core, op, count) => {
    const value = op === 'write' ? base.latest + 1 : undefined;
    const r = plainAccess(base, core, op, value, coherent);
    setSys(r.sys);
    setStep(r.step);
    setStaleReads(count + (r.step.stale ? 1 : 0));
  };
  const reset = (c = coherent) => {
    setSys(initialPair(2, MEM0));
    setStep(null);
    setStaleReads(0);
    setK(0);
    setCoherent(c);
  };
  const example = () => {
    const fresh = k === 0 || k >= EXAMPLE.length;
    const base = fresh ? initialPair(2, MEM0) : sys;
    const i = fresh ? 0 : k;
    doAccess(base, EXAMPLE[i].core, EXAMPLE[i].op, fresh ? 0 : staleReads);
    setK(i + 1);
  };

  const text = sentence(step, coherent);
  const memStale = sys.mem !== sys.latest;
  const linkColor = coherent ? ui.blue : '#c9b79c';

  return (
    <FigureFrame
      title="Two private caches, two different answers"
      kind="interactive"
      hint="Run the example with coherence off and watch core 0 read an old value. Then click the coherence link to switch it on and run it again."
      caption="Without coherence, core 0 keeps reading its own old copy after core 1 writes A. With coherence, core 1's write first deletes core 0's copy, so core 0's next read misses and fetches the new value."
      illustrative="Write-back caches holding one variable; memory is only updated when a coherent cache hands over a changed line."
      description={`Two cores, each with a private cache, above a shared memory. Coherence is ${coherent ? 'on' : 'off'}. Core 0's cache holds ${sys.copies[0] ?? 'nothing'}, core 1's holds ${sys.copies[1] ?? 'nothing'}, memory holds ${sys.mem}, and the latest value written is ${sys.latest}. Stale reads so far: ${staleReads}. ${text}`}
      controls={
        <>
          <Button primary onClick={example}>
            {k === 0 || k >= EXAMPLE.length ? 'Run the example, step 1' : `Example step ${k + 1} of ${EXAMPLE.length}`}
          </Button>
          <Button onClick={() => reset()}>Reset</Button>
          <Readout label="Latest value written" value={sys.latest} />
          <Readout label="Stale reads" value={staleReads} tone={staleReads ? 'bad' : 'good'} />
        </>
      }
    >
      <svg className="fk-svg" viewBox={`0 0 ${W} ${H}`} style={{ maxWidth: 560, margin: '0 auto' }} role="group" aria-label="Two cores with private caches and a coherence link">
        {[0, 1].map((c) => {
          const x = CX[c];
          const mine = step?.core === c;
          const copy = sys.copies[c];
          const staleHere = copy !== null && copy !== sys.latest;
          const justInvalidated = step?.invalidated?.includes(c);
          return (
            <g key={c}>
              <rect x={x} y={10} width={CWID} height={170} rx="10" fill={mine ? '#fff3df' : '#fffaf0'} stroke={mine ? ui.accent : ui.ink2} strokeWidth={mine ? 2.4 : 1.3} />
              <text x={x + 12} y={32} fontSize="14" fontWeight="800" fill={ui.ink}>
                Core {c}
              </text>
              <SvgButton x={x + 70} y={17} w={52} h={26} fontSize={12} label="Read" tone={ui.blue} ariaLabel={`Core ${c} reads A`} onClick={() => doAccess(sys, c, 'read', staleReads)} />
              <SvgButton x={x + 128} y={17} w={52} h={26} fontSize={12} label="Write" tone={ui.accent} ariaLabel={`Core ${c} writes the next value to A`} onClick={() => doAccess(sys, c, 'write', staleReads)} />
              <text x={x + 12} y={66} fontSize="12" fill={ui.ink2}>
                its private cache
              </text>
              <rect x={x + 12} y={74} width={CWID - 24} height={62} rx="8" fill={staleHere ? '#fbe7e2' : '#fff'} stroke={staleHere ? ui.bad : ui.grid} strokeWidth={staleHere ? 2.2 : 1.2} />
              <text x={x + 24} y={112} fontSize="20" fontWeight="800" fill={copy === null ? ui.ink2 : staleHere ? ui.bad : ui.ink} className="fk-num">
                {copy === null ? 'A: —' : `A = ${copy}`}
              </text>
              {staleHere && (
                <text x={x + CWID - 20} y={112} fontSize="12" fontWeight="800" textAnchor="end" fill={ui.bad}>
                  stale
                </text>
              )}
              {justInvalidated && (
                <text x={x + CWID - 20} y={112} fontSize="12" fontWeight="800" textAnchor="end" fill={ui.blue}>
                  deleted
                </text>
              )}
              {step && mine && step.op === 'read' && (
                <text x={x + 12} y={160} fontSize="13" fontWeight="800" fill={step.stale ? ui.bad : ui.ok}>
                  read {step.readValue}
                  {step.stale ? ` (latest is ${sys.latest})` : ''}
                </text>
              )}
              {step && mine && step.op === 'write' && (
                <text x={x + 12} y={160} fontSize="13" fontWeight="800" fill={ui.accent}>
                  wrote {step.value}
                </text>
              )}
              <line x1={x + CWID / 2} x2={x + CWID / 2} y1={180} y2={250} stroke={ui.ink2} strokeWidth="2" />
            </g>
          );
        })}
        {/* the coherence link between the caches: click to switch */}
        <g
          role="switch"
          tabIndex={0}
          aria-checked={coherent}
          aria-label="Coherence between the two caches"
          onClick={() => reset(!coherent)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              reset(!coherent);
            }
          }}
          style={{ cursor: 'pointer' }}
          className="fk-drag"
        >
          <rect x={188} y={88} width={44} height={102} fill="transparent" />
          <line
            x1={CX[0] + CWID - 12}
            x2={CX[1] + 12}
            y1={105}
            y2={105}
            stroke={linkColor}
            strokeWidth={coherent ? 4 : 3}
            strokeDasharray={coherent ? undefined : '3 5'}
          />
          <rect x={150} y={190} width={120} height={40} rx="8" fill={coherent ? ui.blue : '#fffaf0'} stroke={coherent ? ui.blue : ui.ink2} strokeDasharray={coherent ? undefined : '4 3'} />
          <text x={210} y={206} textAnchor="middle" fontSize="12" fontWeight="800" fill={coherent ? '#fff' : ui.ink2}>
            coherence {coherent ? 'ON' : 'OFF'}
          </text>
          <text x={210} y={222} textAnchor="middle" fontSize="11" fill={coherent ? '#fff' : ui.ink2}>
            click to switch
          </text>
          <line x1={210} x2={210} y1={108} y2={190} stroke={linkColor} strokeWidth="2" strokeDasharray="3 3" />
          <rect x={147} y={187} width={126} height={46} rx="10" fill="none" stroke={ui.accent} strokeWidth="2" className="fk-drag__focus" />
        </g>
        <line x1={20} x2={W - 20} y1={250} y2={250} stroke={ui.ink2} strokeWidth="3" />
        <rect x={130} y={266} width={160} height={54} rx="8" fill="#fffaf0" stroke={ui.ink2} />
        <text x={210} y={285} textAnchor="middle" fontSize="12" fontWeight="800" fill={ui.ink}>
          Memory
        </text>
        <text x={210} y={308} textAnchor="middle" fontSize="17" fontWeight="800" fill={memStale ? ui.bad : ui.ink} className="fk-num">
          A = {sys.mem}
        </text>
        <line x1={210} x2={210} y1={250} y2={266} stroke={ui.ink2} strokeWidth="2" />
        {memStale && (
          <text x={298} y={300} fontSize="11.5" fill={ui.bad}>
            out of date
          </text>
        )}
      </svg>
      <p aria-live="polite" style={{ margin: 0, padding: '6px 16px 12px', fontSize: '0.95rem', fontWeight: 700, color: ui.ink, minHeight: '3em' }}>
        {text}
      </p>
    </FigureFrame>
  );
}

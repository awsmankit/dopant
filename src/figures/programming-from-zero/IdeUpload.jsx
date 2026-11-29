import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { DragHandle } from '../kit/drag.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { CodeLine, CodePanel, MONO } from './codeParts.jsx';
import { IDE_CODE, IDE_START, TYPO_LINE, ideStep } from './programModel.js';

// A pretend Arduino IDE 2 window beside an Uno. Drag the USB plug into the board, then press Verify
// (the tick) and Upload (the arrow) in the drawing. Click the ; at the end of line 6 to make a typo.

const PLUG_OUT = 62;
const PLUG_IN = 104;

function ToolButton({ label, symbol, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      style={{
        width: 34, height: 34, borderRadius: '50%', border: `2px solid ${ui.ok}`, background: '#e2f0e6', color: ui.ok,
        fontSize: 17, fontWeight: 900, cursor: 'pointer', lineHeight: 1, flex: 'none',
      }}
    >
      {symbol}
    </button>
  );
}

export default function IdeUpload() {
  const [s, setS] = useState(IDE_START);
  const [plugX, setPlugX] = useState(PLUG_OUT);
  const [blink, setBlink] = useState(false);
  const svgRef = useRef(null);
  const reduced = useReducedMotion();
  const act = (a) => setS((prev) => ideStep(prev, a));

  useEffect(() => {
    if (!s.uploaded || reduced) return undefined;
    const id = setInterval(() => setBlink((b) => !b), 1000);
    return () => clearInterval(id);
  }, [s.uploaded, reduced]);
  const ledL = s.uploaded && (reduced || blink);

  const plugIn = () => {
    setPlugX(PLUG_IN);
    if (!s.plugged) act('plug');
  };
  const plugOut = () => {
    setPlugX(PLUG_OUT);
    if (s.plugged) act('unplug');
  };

  const toneColor = s.tone === 'bad' ? ui.bad : s.tone === 'ok' ? ui.ok : ui.ink2;

  return (
    <FigureFrame
      title="Plug in, Verify, Upload"
      kind="interactive"
      hint="Drag the USB plug into the board, then press the tick (Verify) and the arrow (Upload). Click the ; at the end of line 6 to make a typo."
      caption="Verify turns your sketch into the chip's own code and reports mistakes. Upload does the same, then sends it down the USB cable, and the board starts running it. A compile error often points at the line after the real mistake."
      illustrative="a simplified IDE 2 window; console messages are shortened."
      description={`Board ${s.plugged ? 'plugged in and shown as Arduino Uno' : 'not plugged in'}. ${s.missingSemicolon ? 'Line 6 is missing its semicolon. ' : ''}Console: ${s.log} ${s.uploaded ? 'The L LED on the board blinks once a second.' : ''}`}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 12, padding: '10px 12px 4px', alignItems: 'center' }}>
        {/* the IDE window */}
        <div style={{ border: `2px solid ${ui.ink}`, borderRadius: 10, overflow: 'hidden', background: '#fffaf0', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: '#e8eef0', borderBottom: `1px solid ${ui.grid}`, flexWrap: 'wrap' }}>
            <ToolButton label="Verify" symbol="✓" onClick={() => act('verify')} />
            <ToolButton label="Upload" symbol="→" onClick={() => act('upload')} />
            <span
              aria-label="Board list"
              style={{
                flex: '1 1 110px', minWidth: 0, border: `1px solid ${ui.ink2}`, borderRadius: 6, padding: '4px 8px', fontSize: 13, background: '#fff',
                fontWeight: s.plugged ? 800 : 400, color: s.plugged ? ui.ink : ui.ink2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}
            >
              {s.plugged ? 'Arduino Uno' : 'Select board'}
            </span>
          </div>
          <CodePanel label="The Blink sketch in the editor" style={{ borderRadius: 0 }}>
            {IDE_CODE.map((ln, i) =>
              i === TYPO_LINE ? (
                <CodeLine key={i} n={i + 1}>
                  {ln.slice(0, -1)}
                  <button
                    type="button"
                    onClick={() => act('typo')}
                    aria-label={s.missingSemicolon ? 'Put the semicolon back on line 6' : 'Delete the semicolon on line 6'}
                    style={{
                      font: 'inherit', color: s.missingSemicolon ? ui.accentSoft : '#fff', background: 'transparent', cursor: 'pointer',
                      border: `1.5px dashed ${ui.accentSoft}`, borderRadius: 4, padding: '0 3px', marginLeft: 1, minWidth: '1.6ch',
                    }}
                  >
                    {s.missingSemicolon ? ' ' : ';'}
                  </button>
                </CodeLine>
              ) : (
                <CodeLine key={i} n={i + 1} active={s.tone === 'bad' && i === TYPO_LINE + 1}>{ln}</CodeLine>
              ),
            )}
          </CodePanel>
          <div aria-live="polite" style={{ padding: '6px 10px', fontFamily: MONO, fontSize: 12.5, color: toneColor, background: '#f6ecd9', minHeight: 40, borderTop: `1px solid ${ui.grid}` }}>
            {s.log}
          </div>
        </div>

        {/* the board and the cable */}
        <svg ref={svgRef} className="fk-svg" viewBox="0 0 330 210" role="group" aria-label="An Arduino Uno and a USB cable" style={{ maxWidth: 420, margin: '0 auto', touchAction: 'none' }}>
          {/* cable from the computer */}
          <path d={`M0 104 C ${plugX * 0.4} 104, ${plugX * 0.5} 104, ${plugX - 26} 104`} fill="none" stroke="#555" strokeWidth="7" strokeLinecap="round" />
          <text x="4" y="138" fontSize="12" fill={ui.ink2}>to your computer</text>
          {/* board */}
          <rect x="128" y="20" width="196" height="170" rx="10" fill="#1f6f8b" stroke={ui.ink} strokeWidth="2" />
          <rect x="112" y="86" width="34" height="36" rx="3" fill="#c3c8cf" stroke={ui.ink} strokeWidth="1.5" />
          <text x="128" y="140" fontSize="11" fill="#fff" textAnchor="start" dx="4">USB</text>
          <rect x="200" y="92" width="86" height="34" rx="4" fill="#222" />
          <text x="243" y="113" fontSize="10.5" fill="#ddd" textAnchor="middle">ATmega328P</text>
          <text x="226" y="178" fontSize="14" fill="#fff" fontWeight="800" textAnchor="middle">Arduino Uno</text>
          {/* LEDs: ON (power) and L (pin 13) */}
          <rect x="186" y="40" width="12" height="8" rx="2" fill={s.plugged ? '#3ddc6c' : '#335'} />
          <text x="192" y="62" fontSize="11" fill="#fff" textAnchor="middle">ON</text>
          {ledL && <circle cx="232" cy="44" r="12" fill="#ffb020" opacity="0.45" />}
          <rect x="226" y="40" width="12" height="8" rx="2" fill={ledL ? '#ffb020' : '#335'} />
          <text x="232" y="62" fontSize="11" fill="#fff" textAnchor="middle">L (pin 13)</text>
          {!s.plugged && (
            <text x="170" y="206" fontSize="12" fill={ui.accent} textAnchor="middle" fontWeight="700">drag the plug in</text>
          )}
          <DragHandle
            svgRef={svgRef}
            x={plugX}
            y={104}
            axis="x"
            label="USB plug"
            valueText={s.plugged ? 'plugged in' : 'unplugged'}
            onDrag={({ x }) => setPlugX(Math.max(PLUG_OUT, Math.min(PLUG_IN, x)))}
            onDragEnd={() => (plugX > (PLUG_OUT + PLUG_IN) / 2 ? plugIn() : plugOut())}
            onStep={(dir) => (dir > 0 ? plugIn() : plugOut())}
          >
            <rect x="-28" y="-15" width="30" height="30" rx="4" fill={ui.accent} stroke={ui.ink} strokeWidth="1.5" />
            <rect x="2" y="-10" width="10" height="20" fill="#c3c8cf" stroke={ui.ink} strokeWidth="1" />
          </DragHandle>
        </svg>
      </div>
    </FigureFrame>
  );
}

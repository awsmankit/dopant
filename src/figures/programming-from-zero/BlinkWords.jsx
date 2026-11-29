import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { CodeLine, CodePanel } from './codeParts.jsx';
import { BLINK_TOKENS, WORDS } from './programModel.js';

// Blink, with every word and symbol a button. Clicking one outlines it and every word of the same
// kind, and the panel says what it is.

const KIND_COLOR = {
  comment: '#9fbf8f',
  void: '#f08a3c',
  setup: '#8fc1ff',
  loop: '#8fc1ff',
  pinMode: '#8fc1ff',
  digitalWrite: '#8fc1ff',
  delay: '#8fc1ff',
  ms: '#ffd27a',
  high: '#ffd27a',
  low: '#ffd27a',
  output: '#ffd27a',
  ledBuiltin: '#ffd27a',
};

// Words that are "the same kind" for the outline: every function call, every argument, and so on.
const GROUP = {
  pinMode: 'call', digitalWrite: 'call', delay: 'call',
  ledBuiltin: 'arg', output: 'arg', high: 'arg', low: 'arg', ms: 'arg',
  setup: 'fname', loop: 'fname',
};
const groupOf = (k) => GROUP[k] ?? k;

export default function BlinkWords() {
  const [sel, setSel] = useState({ key: 'semicolon', line: 2, idx: 8 });
  const word = sel ? WORDS[sel.key] : null;

  return (
    <FigureFrame
      title="Blink, word by word"
      kind="interactive"
      hint="Click any word or symbol in the code. Words of the same kind are outlined too."
      caption="Every sketch is built from the same few parts: functions (setup and loop), calls with arguments in parentheses, a semicolon after each instruction, and braces around each group of steps."
      illustrative="the comments are shortened from the official Blink example, which waits 1000 ms on each side."
      description={`The Blink sketch. Selected: ${word ? `${word.name}, a ${word.kind}. ${word.text}` : 'nothing'}`}
    >
      <div style={{ padding: '10px 12px 0' }}>
        <CodePanel label="The Blink sketch; every word is a button">
          {BLINK_TOKENS.map((line, li) => (
            <CodeLine key={li} n={li + 1}>
              {line.map(([text, key], ti) => {
                if (!key) return <span key={ti}>{text}</span>;
                const on = sel && sel.line === li && sel.idx === ti;
                const same = sel && !on && groupOf(sel.key) === groupOf(key);
                return (
                  <button
                    key={ti}
                    type="button"
                    onClick={() => setSel({ key, line: li, idx: ti })}
                    aria-pressed={on}
                    aria-label={`${text.trim() || key}: ${WORDS[key].kind}`}
                    style={{
                      font: 'inherit',
                      color: on ? '#fff' : KIND_COLOR[key] ?? 'inherit',
                      background: on ? ui.accent : 'transparent',
                      border: same ? `1.5px dashed ${ui.accentSoft}` : '1.5px solid transparent',
                      borderRadius: 4,
                      padding: '0 1px',
                      margin: 0,
                      cursor: 'pointer',
                      whiteSpace: 'pre',
                    }}
                  >
                    {text}
                  </button>
                );
              })}
            </CodeLine>
          ))}
        </CodePanel>
      </div>
      <div className="fk-panel" aria-live="polite">
        {word ? (
          <>
            <p className="fk-panel__title">
              <code>{word.name}</code> <span className="fk-panel__meta">· {word.kind}</span>
            </p>
            <p>{word.text}</p>
          </>
        ) : (
          <p>Click a word.</p>
        )}
      </div>
    </FigureFrame>
  );
}

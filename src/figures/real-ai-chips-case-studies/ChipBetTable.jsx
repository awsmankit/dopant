import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { CHIP, METRICS, METRIC, logShare, sortChips } from './chipsModel.js';
import { RacStyle } from './chipParts.jsx';

// Aha: sorting four real chips by any one spec column only works when the column measures the same thing
// for every chip. Each sort shows which rows break the match (precision, memory level, power basis), and
// clicking a chip shows the bet it made and what that bet cost.

const ROW_H = 64;
const GAP = 8;

export default function ChipBetTable() {
  const [metricId, setMetricId] = useState('peak');
  const [desc, setDesc] = useState(true);
  const [open, setOpen] = useState('tpuv1');
  const metric = METRIC[metricId];
  const order = sortChips(metricId, desc);
  const chip = CHIP[open];

  const pick = (id) => {
    if (id === metricId) setDesc((d) => !d);
    else {
      setMetricId(id);
      setDesc(true);
    }
  };

  return (
    <FigureFrame
      title="Four chips, four bets"
      kind="interactive"
      hint="Click a column name to sort the chips by it (click again to reverse), then click a chip to read its bet."
      caption="Sorting by one spec only ranks the chips when every row measures the same thing. Red tags mark the rows that do not match the others."
      illustrative="bars use a log scale. Peaks count a multiply-accumulate as two operations and are dense (no sparsity). The H100 values are from its 2023 datasheet."
      description={`Sorted by ${metric.label.toLowerCase()}, ${desc ? 'largest' : 'smallest'} first: ${order.map((c) => `${c.name} ${metric.text(c)} (${metric.tag[c.id]})`).join('; ')}. ${metric.warn} Selected: ${chip.name}. Bet: ${chip.bet} Cost: ${chip.cost}`}
    >
      <RacStyle />
      <div className="rac-wrap">
        <div className="rac-heads" role="group" aria-label="Sort the chips by">
          {METRICS.map((m) => (
            <button key={m.id} type="button" className="rac-head" aria-pressed={m.id === metricId} onClick={() => pick(m.id)}>
              {m.label}
              {m.id === metricId ? (desc ? ' ▼' : ' ▲') : ''}
            </button>
          ))}
        </div>
        <ol className="rac-rows" style={{ height: order.length * (ROW_H + GAP), margin: 0, padding: 0, listStyle: 'none' }} aria-label={`Chips sorted by ${metric.label.toLowerCase()}`}>
          {Object.values(CHIP).map((c) => {
            const rank = order.indexOf(c);
            const v = metric.get(c);
            const odd = metric.odd.includes(c.id);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  className="rac-row"
                  style={{ top: rank * (ROW_H + GAP), height: ROW_H, '--chip': c.color }}
                  aria-expanded={open === c.id}
                  onClick={() => setOpen(c.id)}
                >
                  <span className="rac-rank" aria-hidden="true">{v == null ? '–' : rank + 1}</span>
                  <span className="rac-name">
                    {c.name}
                    <small>{c.maker}</small>
                  </span>
                  <span className="rac-val">
                    <svg width="100%" height="12" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 12">
                      <rect x="0" y="1" width="100" height="10" rx="3" fill="#efe0c4" />
                      {v != null && <rect x="0" y="1" width={Math.max(2, 100 * logShare(metricId, v))} height="10" rx="3" fill={c.color} />}
                    </svg>
                    <span className="rac-val__text">
                      <strong>{metric.text(c)}</strong>
                      <span className={`rac-tag${odd ? ' rac-tag--odd' : ''}`}>{metric.tag[c.id]}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {metric.odd.length > 0 && (
          <div className="fk-panel fk-panel--bad" style={{ margin: 0 }} aria-live="polite">
            <p>{metric.warn}</p>
          </div>
        )}
        <div className="fk-panel" style={{ margin: 0, '--c': chip.color }} aria-live="polite">
          <p className="fk-panel__title">{chip.name}: the bet</p>
          <p>{chip.bet}</p>
          <p><strong>What it cost.</strong> {chip.cost}</p>
          <p><strong>Not published.</strong> {chip.unknown}</p>
          <p className="fk-panel__meta">{metric.label}: {metric.text(chip)}, {metric.cond(chip)}. Source: {chip.source}.</p>
        </div>
      </div>
    </FigureFrame>
  );
}

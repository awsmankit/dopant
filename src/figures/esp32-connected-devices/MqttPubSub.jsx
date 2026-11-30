import { useEffect, useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Button } from '../kit/controls.jsx';
import { useReducedMotion } from '../kit/hooks.js';
import { ui } from '../kit/theme.js';
import { useContainerWidth } from '../signals/useContainerWidth.js';
import { PUBLISHERS, SUBSCRIBERS, deliveries, explainMatch } from './esp32Model.js';
import { clickable, HALO } from './clickable.js';

// Click a publisher: its message goes through the router to the broker, and the broker forwards a copy
// to every subscriber whose topic filter matches.

const DURATION = 1400; // ms for the whole trip

const lerp = (a, b, t) => a + (b - a) * t;
const along = (pts, t) => {
  // position along a polyline at fraction t (equal time per segment)
  const segs = pts.length - 1;
  const k = Math.min(segs - 1, Math.floor(t * segs));
  const u = t * segs - k;
  return { x: lerp(pts[k].x, pts[k + 1].x, u), y: lerp(pts[k].y, pts[k + 1].y, u) };
};

export default function MqttPubSub() {
  const svgRef = useRef(null);
  const narrow = useContainerWidth(svgRef) < 560;
  const reduced = useReducedMotion();
  const [pubId, setPubId] = useState(null);
  const [t, setT] = useState(1);
  const [inbox, setInbox] = useState({});

  const pub = PUBLISHERS.find((p) => p.id === pubId);
  const hits = pub ? deliveries(pub.topic) : [];

  useEffect(() => {
    if (!pubId || reduced) return undefined;
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const f = Math.min(1, (now - start) / DURATION);
      setT(f);
      if (f < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pubId, reduced, inbox]);

  const publish = (p) => {
    setPubId(p.id);
    setT(reduced ? 1 : 0);
    setInbox((box) => {
      const nb = { ...box };
      for (const id of deliveries(p.topic)) nb[id] = { topic: p.topic, payload: p.payload };
      return nb;
    });
  };
  const reset = () => {
    setPubId(null);
    setInbox({});
  };

  // layout
  const W = narrow ? 360 : 680;
  let P;
  let S;
  let router;
  let broker;
  let H;
  const boxW = narrow ? 108 : 170;
  const boxH = narrow ? 58 : 50;
  if (narrow) {
    P = PUBLISHERS.map((p, i) => ({ x: 12 + i * 116 + boxW / 2, y: 40 }));
    router = { x: W / 2, y: 120 };
    broker = { x: W / 2, y: 196 };
    S = SUBSCRIBERS.map((s, i) => ({ x: 12 + i * 116 + boxW / 2, y: 300 }));
    H = 372;
  } else {
    P = PUBLISHERS.map((p, i) => ({ x: 14 + boxW / 2, y: 50 + i * 80 }));
    router = { x: 236, y: 130 };
    broker = { x: 360, y: 130 };
    S = SUBSCRIBERS.map((s, i) => ({ x: W - 14 - boxW / 2, y: 50 + i * 80 }));
    H = 268;
  }
  const pubEdge = (i) => (narrow ? { x: P[i].x, y: P[i].y + boxH / 2 } : { x: P[i].x + boxW / 2, y: P[i].y });
  const subEdge = (i) => (narrow ? { x: S[i].x, y: S[i].y - boxH / 2 } : { x: S[i].x - boxW / 2, y: S[i].y });

  const pi = pub ? PUBLISHERS.indexOf(pub) : -1;
  const leg1 = t < 0.5 ? t / 0.5 : 1;
  const leg2 = t < 0.5 ? 0 : (t - 0.5) / 0.5;
  const dot1 = pub ? along([pubEdge(pi), router, broker], leg1) : null;

  const fs = narrow ? 12 : 12.5;
  const description = pub
    ? `${pub.name} published "${pub.payload}" on ${pub.topic}. ${SUBSCRIBERS.map((s) => `${s.name} (${s.filter}): ${hits.includes(s.id) ? 'receives it' : 'does not'}, ${explainMatch(s.filter, pub.topic)}`).join('. ')}.`
    : 'Three publishers, a router, a broker and three subscribers. Click a publisher to send a message.';

  return (
    <FigureFrame
      title="MQTT: the broker matches topics"
      kind="interactive"
      hint="Click a sensor on the publishing side to publish its reading."
      caption="A publisher never names its receivers. The broker compares the message's topic with every subscription and sends a copy to each match."
      illustrative="each sensor is an ESP32 on the same Wi-Fi router; the broker could be on your laptop or on the internet."
      description={description}
      controls={<Button onClick={reset}>Clear</Button>}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="MQTT publishers, broker and subscribers">
        {/* wires */}
        {PUBLISHERS.map((p, i) => {
          const e = pubEdge(i);
          return <line key={p.id} x1={e.x} y1={e.y} x2={router.x} y2={router.y} stroke={ui.grid} strokeWidth="2" strokeDasharray="4 4" />;
        })}
        <line x1={router.x} y1={router.y} x2={broker.x} y2={broker.y} stroke={ui.grid} strokeWidth="3" />
        {SUBSCRIBERS.map((s, i) => {
          const e = subEdge(i);
          const hot = pub && hits.includes(s.id) && t >= 0.5;
          return <line key={s.id} x1={broker.x} y1={broker.y} x2={e.x} y2={e.y} stroke={hot ? ui.ok : ui.grid} strokeWidth={hot ? 3 : 2} />;
        })}

        {/* router */}
        <g transform={`translate(${router.x} ${router.y})`}>
          <rect x="-24" y="-11" width="48" height="22" rx="5" fill="#4a4a50" />
          <line x1="-14" y1="-11" x2="-18" y2="-26" stroke="#4a4a50" strokeWidth="3" />
          <line x1="14" y1="-11" x2="18" y2="-26" stroke="#4a4a50" strokeWidth="3" />
          <text y={narrow ? 4 : 28} x={narrow ? 34 : 0} textAnchor={narrow ? 'start' : 'middle'} fontSize={fs} fill={ui.ink2} {...HALO}>Wi-Fi router</text>
        </g>

        {/* broker */}
        <g transform={`translate(${broker.x} ${broker.y})`}>
          <rect x="-48" y="-26" width="96" height="52" rx="10" fill={ui.ink} />
          <text y="-4" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff">Broker</text>
          <text y="14" textAnchor="middle" fontSize="11" fill="#e6cfa4">matches topics</text>
        </g>

        {/* publishers */}
        {PUBLISHERS.map((p, i) => {
          const sel = p.id === pubId;
          return (
            <g key={p.id} {...clickable(() => publish(p), `${p.name}: publish ${p.payload} on ${p.topic}`)}>
              <rect x={P[i].x - boxW / 2} y={P[i].y - boxH / 2} width={boxW} height={boxH} rx="8" fill={sel ? ui.accent : '#fffaf0'} stroke={ui.accent} strokeWidth="2" />
              <text x={P[i].x} y={P[i].y - (narrow ? 10 : 5)} textAnchor="middle" fontSize={fs} fontWeight="700" fill={sel ? '#fff' : ui.ink}>
                {narrow ? p.name.replace(' sensor', '').replace(' switch', '') : p.name}
              </text>
              <text x={P[i].x} y={P[i].y + (narrow ? 6 : 12)} textAnchor="middle" fontSize={fs - 1} fontFamily="ui-monospace, Menlo, monospace" fill={sel ? '#fff' : ui.ink2}>
                {narrow ? p.topic.replace('home/', '…/') : p.topic}
              </text>
              {narrow && (
                <text x={P[i].x} y={P[i].y + 21} textAnchor="middle" fontSize={fs - 1} fill={sel ? '#fff' : ui.ink2}>publish</text>
              )}
            </g>
          );
        })}

        {/* subscribers */}
        {SUBSCRIBERS.map((s, i) => {
          const got = pub && hits.includes(s.id) && t >= 1;
          const missed = pub && !hits.includes(s.id) && t >= 1;
          const last = inbox[s.id];
          return (
            <g key={s.id}>
              <rect x={S[i].x - boxW / 2} y={S[i].y - boxH / 2} width={boxW} height={boxH} rx="8" fill={got ? '#e3f1e7' : '#fffaf0'} stroke={got ? ui.ok : ui.grid} strokeWidth="2" opacity={missed ? 0.6 : 1} />
              <text x={S[i].x} y={S[i].y - (narrow ? 12 : 8)} textAnchor="middle" fontSize={fs} fontWeight="700" fill={ui.ink}>
                {narrow ? s.name.replace('Temperature', 'Temp.').replace('Kitchen display', 'Display') : s.name}
              </text>
              <text x={S[i].x} y={S[i].y + (narrow ? 3 : 7)} textAnchor="middle" fontSize={fs - 1} fontFamily="ui-monospace, Menlo, monospace" fill={ui.blue}>
                {s.filter}
              </text>
              <text x={S[i].x} y={S[i].y + (narrow ? 19 : 21)} textAnchor="middle" fontSize={fs - 1} fill={got ? ui.ok : ui.ink2}>
                {last ? `got ${last.payload}` : 'nothing yet'}
              </text>
            </g>
          );
        })}
        <text x={narrow ? 12 : S[0].x} y={narrow ? S[0].y - boxH / 2 - 10 : 14} textAnchor={narrow ? 'start' : 'middle'} fontSize={fs - 1} fill={ui.ink2}>
          subscribers and their filters
        </text>
        {!narrow && <text x={P[0].x} y={14} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>publishers: click one</text>}

        {/* moving messages */}
        {pub && t < 0.5 && dot1 && <circle cx={dot1.x} cy={dot1.y} r="7" fill={ui.accent} stroke="#fff" strokeWidth="2" />}
        {pub && t >= 0.5 && t < 1 &&
          SUBSCRIBERS.map((s, i) =>
            hits.includes(s.id) ? (() => {
              const p = along([broker, subEdge(i)], leg2);
              return <circle key={s.id} cx={p.x} cy={p.y} r="6" fill={ui.ok} stroke="#fff" strokeWidth="2" />;
            })() : null,
          )}

        {/* key */}
        <text x={narrow ? W / 2 : broker.x} y={H - 12} textAnchor="middle" fontSize={fs - 1} fill={ui.ink2}>
          + = any one level · # = everything below
        </text>
      </svg>
      <div className="fk-panel" aria-live="polite">
        {pub ? (
          <>
            <p className="fk-panel__title">
              {pub.name} published “{pub.payload}” on <code>{pub.topic}</code>
            </p>
            {SUBSCRIBERS.map((s) => (
              <p key={s.id}>
                <strong style={{ color: hits.includes(s.id) ? ui.ok : ui.bad }}>{hits.includes(s.id) ? 'Gets it' : 'Skipped'}</strong>
                {' · '}
                {s.name} (<code>{s.filter}</code>): {explainMatch(s.filter, pub.topic)}
              </p>
            ))}
          </>
        ) : (
          <p>Click a sensor. The broker will show who gets a copy, and why.</p>
        )}
      </div>
    </FigureFrame>
  );
}

import { useRef } from 'react';
import { DragHandle, svgPoint } from '../kit/drag.jsx';
import { ui, signal } from '../kit/theme.js';
import { X, Z, valueAt } from './simModel.js';
import { MONO } from './viewLayout.js';

// A small waveform viewer in the style of GTKWave or Surfer: signal names and the value under the
// cursor on the left, waves on a shared time axis on the right. Click or drag anywhere on the waves to
// move the cursor; the cursor tab is also a keyboard slider (arrows: 1 ns, Shift: 10 ns).

const isUnknown = (v) => v === X;

function segments(wave, t0, t1) {
  const out = [];
  for (let i = 0; i < wave.length; i++) {
    const a = Math.max(wave[i].t, t0);
    const b = Math.min(i + 1 < wave.length ? wave[i + 1].t : t1, t1);
    if (b > a) out.push({ a, b, v: wave[i].v });
    else if (b === a && i + 1 >= wave.length && a < t1) out.push({ a, b: t1, v: wave[i].v });
  }
  return out;
}

/** One-bit signal: a step line, X as a red band, Z as a line at mid height. */
export function BitWave({ L, wave, y, ghost = false, color = ui.ink }) {
  const top = y + 6;
  const bot = y + L.rowH - 6;
  const mid = (top + bot) / 2;
  const segs = segments(wave, L.t0, L.t1);
  const parts = [];
  let d = '';
  let prevY = null;
  for (const s of segs) {
    const xa = L.x(s.a);
    const xb = L.x(s.b);
    if (isUnknown(s.v)) {
      parts.push(<rect key={`x${s.a}`} x={xa} y={top} width={xb - xa} height={bot - top} fill={signal.unknown} opacity="0.22" />);
      parts.push(<line key={`xl${s.a}`} x1={xa} x2={xb} y1={mid} y2={mid} stroke={signal.unknown} strokeWidth="2" />);
      prevY = null;
      continue;
    }
    const yy = s.v === Z ? mid : s.v ? top : bot;
    if (s.v === 1) parts.push(<rect key={`h${s.a}`} x={xa} y={top} width={xb - xa} height={bot - top} fill={signal.high} opacity={ghost ? 0.06 : 0.12} />);
    d += prevY === null ? `M${xa},${yy}` : `L${xa},${prevY}L${xa},${yy}`;
    d += `L${xb},${yy}`;
    prevY = yy;
  }
  return (
    <g>
      {parts}
      <path d={d} fill="none" stroke={color} strokeWidth={ghost ? 1.6 : 2} strokeDasharray={ghost ? '5 3' : undefined} />
    </g>
  );
}

/** Multi-bit signal: a band with the value written in it; X filled red. */
export function BusWave({ L, wave, y, fmt, ghost = false, color = ui.ink2 }) {
  const top = y + 6;
  const bot = y + L.rowH - 6;
  const mid = (top + bot) / 2;
  const segs = segments(wave, L.t0, L.t1);
  return (
    <g>
      {segs.map((s) => {
        const xa = L.x(s.a);
        const xb = L.x(s.b);
        const k = Math.min(3, (xb - xa) / 2);
        const unknown = isUnknown(s.v);
        const label = fmt(s.v);
        const fits = xb - xa > label.length * (L.fs * 0.62) + 6;
        return (
          <g key={s.a}>
            <polygon
              points={`${xa},${mid} ${xa + k},${top} ${xb - k},${top} ${xb},${mid} ${xb - k},${bot} ${xa + k},${bot}`}
              fill={unknown ? signal.unknown : ghost ? '#eef6ef' : '#fffaf0'}
              fillOpacity={unknown ? 0.22 : 1}
              stroke={unknown ? signal.unknown : color}
              strokeWidth="1.4"
              strokeDasharray={ghost ? '5 3' : undefined}
            />
            {fits && (
              <text x={(xa + xb) / 2} y={mid + L.fs * 0.36} fontSize={L.fs} textAnchor="middle" fontFamily={MONO} fill={unknown ? signal.unknown : ghost ? ui.ok : ui.ink} fontWeight="600">
                {label}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

/** Time axis with a tick every `step` and a label every `labelEvery`. */
export function TimeAxis({ L, step = 10, labelEvery = 20, unit = 'ns', bottom }) {
  const ticks = [];
  for (let t = Math.ceil(L.t0 / step) * step; t <= L.t1 + 1e-9; t += step) ticks.push(t);
  return (
    <g>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L.x(t)} x2={L.x(t)} y1={L.rowsTop} y2={bottom} stroke={ui.grid} strokeWidth="1" />
          <line x1={L.x(t)} x2={L.x(t)} y1={L.axisY + 2} y2={L.axisY + 8} stroke={ui.ink2} />
          {t % labelEvery === 0 && (
            <text x={L.x(t)} y={L.axisY - 3} fontSize={L.fs - 1} textAnchor="middle" fontFamily={MONO} fill={ui.ink2}>
              {t}
            </text>
          )}
        </g>
      ))}
      <text x={L.nameW - 14} y={L.axisY - 3} fontSize={L.fs - 1} textAnchor="end" fill={ui.ink2}>
        time ({unit})
      </text>
      <line x1={L.nameW} x2={L.x(L.t1)} y1={L.axisY + 8} y2={L.axisY + 8} stroke={ui.ink2} />
    </g>
  );
}

/** Legend for how the viewer draws values. */
export function WaveLegend({ L, y }) {
  const items = [
    { k: '1', label: '1 (high)' },
    { k: '0', label: '0 (low)' },
    { k: 'X', label: 'X unknown' },
    { k: 'Z', label: 'Z not driven' },
  ];
  const gap = (L.W - 16) / items.length;
  return (
    <g transform={`translate(8 ${y})`} aria-hidden="true">
      {items.map((it, i) => {
        const x0 = i * gap;
        const w = 22;
        let glyph;
        if (it.k === '1') glyph = <><rect x={x0} y={2} width={w} height={14} fill={signal.high} opacity="0.12" /><line x1={x0} x2={x0 + w} y1={2} y2={2} stroke={ui.ink} strokeWidth="2" /></>;
        else if (it.k === '0') glyph = <line x1={x0} x2={x0 + w} y1={16} y2={16} stroke={ui.ink} strokeWidth="2" />;
        else if (it.k === 'X') glyph = <><rect x={x0} y={2} width={w} height={14} fill={signal.unknown} opacity="0.22" /><line x1={x0} x2={x0 + w} y1={9} y2={9} stroke={signal.unknown} strokeWidth="2" /></>;
        else glyph = <line x1={x0} x2={x0 + w} y1={9} y2={9} stroke={signal.highZ} strokeWidth="2.4" />;
        return (
          <g key={it.k}>
            {glyph}
            <text x={x0 + w + 5} y={13} fontSize={L.fs - 1} fill={ui.ink2}>{it.label}</text>
          </g>
        );
      })}
    </g>
  );
}

/**
 * The whole viewer. rows: [{ key, name, wave, kind: 'bit' | 'bus', fmt, ghost, color, onName, nameLabel }]
 * cursors: [{ t, set, color, label }] (the first one also moves when the waves are clicked).
 */
export function WaveView({ L, svgRef, rows, cursors, marks = [], legend = true, snap = 1, ariaLabel, footer = 0, children }) {
  const dragging = useRef(false);
  const bottom = L.rowsTop + rows.length * L.rowH;
  const main = cursors[0];
  const clampT = (t) => Math.max(L.t0, Math.min(L.t1, Math.round(t / snap) * snap));
  const moveTo = (e) => {
    if (!svgRef.current) return;
    const p = svgPoint(svgRef.current, e.clientX, e.clientY);
    main.set(clampT(L.x.invert(p.x)));
  };

  return (
    <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} role="group" aria-label={ariaLabel}>
      <rect x={L.nameW} y={L.rowsTop} width={L.x(L.t1) - L.nameW} height={bottom - L.rowsTop} fill="#fffdf7" />
      <TimeAxis L={L} bottom={bottom} labelEvery={L.W < 500 ? 20 : 10} />
      {rows.map((r, i) => {
        const y = L.rowsTop + i * L.rowH;
        const v = valueAt(r.wave, main.t);
        const shown = r.fmt ? r.fmt(v) : v === X ? 'x' : String(v);
        return (
          <g key={r.key}>
            <line x1={0} x2={L.W} y1={y + L.rowH} y2={y + L.rowH} stroke={ui.grid} strokeWidth="0.8" />
            {r.onName ? (
              <g
                role="button"
                tabIndex={0}
                aria-label={r.nameLabel ?? r.name}
                onClick={r.onName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    r.onName();
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <rect x={2} y={y + 4} width={L.nameW - 46} height={L.rowH - 8} rx="5" fill="#fff3df" stroke={ui.accent} strokeWidth="1.2" />
                <text x={8} y={y + L.rowH / 2 + L.fs * 0.36} fontSize={L.fs} fill={ui.link} fontWeight="700" fontFamily={MONO}>
                  {r.name} ▾
                </text>
              </g>
            ) : (
              <text x={6} y={y + L.rowH / 2 + L.fs * 0.36} fontSize={L.fs} fill={r.ghost ? ui.ok : ui.ink} fontFamily={MONO} fontWeight={r.ghost ? 500 : 600}>
                {r.name}
              </text>
            )}
            <text x={L.nameW - 8} y={y + L.rowH / 2 + L.fs * 0.36} fontSize={L.fs} textAnchor="end" fontFamily={MONO} fontWeight="700" fill={v === X ? signal.unknown : r.ghost ? ui.ok : ui.accent}>
              {shown}
            </text>
            {r.kind === 'bus' ? (
              <BusWave L={L} wave={r.wave} y={y} fmt={r.fmt} ghost={r.ghost} />
            ) : (
              <BitWave L={L} wave={r.wave} y={y} ghost={r.ghost} color={r.ghost ? ui.ok : ui.ink} />
            )}
          </g>
        );
      })}
      <line x1={L.nameW} x2={L.nameW} y1={L.axisY} y2={bottom} stroke={ui.ink2} strokeWidth="1" />
      {children}
      {marks.map((m) => (
        <g key={`m${m.t}`}>
          <line x1={L.x(m.t)} x2={L.x(m.t)} y1={L.rowsTop} y2={bottom} stroke={m.color ?? ui.bad} strokeWidth="2" strokeDasharray="2 3" />
        </g>
      ))}
      <rect
        x={L.nameW}
        y={L.rowsTop}
        width={L.x(L.t1) - L.nameW}
        height={bottom - L.rowsTop}
        fill="transparent"
        style={{ cursor: 'crosshair', touchAction: 'pan-y' }}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          moveTo(e);
        }}
        onPointerMove={(e) => dragging.current && moveTo(e)}
        onPointerUp={(e) => {
          dragging.current = false;
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
      />
      {cursors.map((c) => (
        <g key={c.label}>
          <line x1={L.x(c.t)} x2={L.x(c.t)} y1={L.axisY + 8} y2={bottom} stroke={c.color} strokeWidth="2" pointerEvents="none" />
          <DragHandle
            svgRef={svgRef}
            x={L.x(c.t)}
            y={L.axisY + 8}
            axis="x"
            onDrag={({ x }) => c.set(clampT(L.x.invert(x)))}
            onStep={(dir, big) => c.set(clampT(c.t + dir * (big ? 10 : 1)))}
            label={c.label}
            valueText={`${c.t} ns`}
            hitRadius={16}
          >
            <circle r="9" fill={c.color} opacity="0.22" className="fk-drag__halo" />
            <path d="M-7,-7 L7,-7 L7,2 L0,9 L-7,2 Z" fill={c.color} stroke="#fff" strokeWidth="1.5" />
          </DragHandle>
          <text
            x={Math.min(Math.max(L.x(c.t), L.nameW + 22), L.W - 22)}
            y={bottom + 14 + footer}
            fontSize={L.fs - 1}
            textAnchor="middle"
            fontFamily={MONO}
            fontWeight="700"
            fill={c.color}
            pointerEvents="none"
          >
            {c.t} ns
          </text>
        </g>
      ))}
      {legend && <WaveLegend L={L} y={bottom + 20} />}
    </svg>
  );
}

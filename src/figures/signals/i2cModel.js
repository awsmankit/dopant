// Model for i2c-write-read-timing: the TMP117 temperature read from the chapter's worked example 2,
// built as SCL/SDA edge lists following the UM10204 rules: START = SDA falls while SCL is high, STOP =
// SDA rises while SCL is high, data changes only while SCL is low, MSB first, a ninth clock for
// ACK (SDA low) or NACK (SDA high). Time is in SCL periods (10 µs at 100 kHz).

export const SCL_HZ = 100e3;
export const PERIOD_S = 1 / SCL_HZ;
export const TMP117_ADDR = 0x48;
export const LSB_C = 0.0078125; // 7.8125 m°C per count

export const addressByte = (addr, read) => (addr << 1) | (read ? 1 : 0);
export const toHex = (b) => `0x${b.toString(16).toUpperCase().padStart(2, '0')}`;

/** Temperature from the TMP117's two result bytes (16-bit two's complement × 7.8125 m°C). */
export function temperatureC(msb, lsb) {
  let raw = (msb << 8) | lsb;
  if (raw & 0x8000) raw -= 0x10000;
  return raw * LSB_C;
}

/**
 * The transaction as events. If no device answers the address, the controller sees NACK and sends
 * STOP straight away.
 */
export function tmp117Read({ present = true, msb = 0x0c, lsb = 0x80 } = {}) {
  const ev = [{ type: 'start', label: 'START' }];
  ev.push({ type: 'byte', value: addressByte(TMP117_ADDR, false), from: 'controller', ack: present, ackFrom: 'target', label: 'Address 0x48 + write' });
  if (!present) return [...ev, { type: 'stop', label: 'STOP' }];
  ev.push({ type: 'byte', value: 0x00, from: 'controller', ack: true, ackFrom: 'target', label: 'Pointer = register 00h' });
  ev.push({ type: 'sr', label: 'Repeated START' });
  ev.push({ type: 'byte', value: addressByte(TMP117_ADDR, true), from: 'controller', ack: true, ackFrom: 'target', label: 'Address 0x48 + read' });
  ev.push({ type: 'byte', value: msb, from: 'target', ack: true, ackFrom: 'controller', label: 'Temperature MSB' });
  ev.push({ type: 'byte', value: lsb, from: 'target', ack: false, ackFrom: 'controller', label: 'Temperature LSB' });
  ev.push({ type: 'stop', label: 'STOP' });
  return ev;
}

/**
 * Edges for SCL and SDA. Returns { scl: [[t, level]], sda: [[t, level, owner]], parts: [{ ...event,
 * t0, t1, bits: [{ t0, t1, sampleT, level, owner, index }] }], end }. Each bit cell is one period:
 * SDA changes a quarter period in (SCL low), SCL is high for the second half.
 */
export function timeline(events) {
  const scl = [[0, 1]];
  const sda = [[0, 1, 'pull-up']];
  let s = 1;
  let d = 1;
  const setScl = (t, v) => { if (v !== s) { scl.push([t, v]); s = v; } };
  const setSda = (t, v, owner) => { if (v !== d || owner !== sda[sda.length - 1][2]) { sda.push([t, v, owner]); d = v; } };
  let t = 0.5;
  const parts = [];
  for (const e of events) {
    const t0 = t;
    if (e.type === 'start') {
      setSda(t, 0, 'controller');
      setScl(t + 0.25, 0);
      t += 0.25;
      parts.push({ ...e, t0, t1: t, mark: t0 });
    } else if (e.type === 'sr') {
      setSda(t + 0.25, 1, 'controller');
      setScl(t + 0.5, 1);
      setSda(t + 0.75, 0, 'controller');
      setScl(t + 1, 0);
      t += 1;
      parts.push({ ...e, t0, t1: t, mark: t0 + 0.75 });
    } else if (e.type === 'stop') {
      setSda(t + 0.25, 0, 'controller');
      setScl(t + 0.5, 1);
      setSda(t + 0.75, 1, 'pull-up');
      t += 1.25;
      parts.push({ ...e, t0, t1: t, mark: t0 + 0.75 });
    } else {
      const bits = [];
      for (let i = 0; i < 9; i++) {
        const isAck = i === 8;
        const level = isAck ? (e.ack ? 0 : 1) : (e.value >> (7 - i)) & 1;
        // a released line (NACK) is held high by the pull-up, not driven
        const owner = isAck ? (e.ack ? e.ackFrom : 'pull-up') : e.from;
        setSda(t + 0.25, level, owner);
        setScl(t + 0.5, 1);
        setScl(t + 1, 0);
        bits.push({ t0: t, t1: t + 1, sampleT: t + 0.75, level, owner, index: isAck ? 'ack' : 7 - i });
        t += 1;
      }
      parts.push({ ...e, t0, t1: t, bits });
    }
  }
  return { scl, sda, parts, end: t + 0.5 };
}

/** Level of an edge list at time t. */
export function levelAt(edges, t) {
  let v = edges[0][1];
  for (const e of edges) if (e[0] <= t) v = e[1];
  return v;
}

/** Number of SCL high pulses. */
export const clockPulses = (tl) => tl.scl.filter((e) => e[1] === 1 && e[0] > 0).length;

/** SDA edges that happen while SCL is high: these must be only START, Sr and STOP. */
export function sdaEdgesWhileSclHigh(tl) {
  return tl.sda.slice(1).filter(([t, v], i) => v !== tl.sda[i][1] && levelAt(tl.scl, t) === 1);
}

/** Converts an edge list to [[t, v], ...] points with vertical edges, ending at tEnd. */
export function edgesToPoints(edges, tEnd, high = 1, low = 0) {
  const pts = [];
  edges.forEach(([t, v], i) => {
    if (i > 0) pts.push([t, edges[i - 1][1] ? high : low]);
    pts.push([t, v ? high : low]);
  });
  pts.push([tEnd, edges[edges.length - 1][1] ? high : low]);
  return pts;
}

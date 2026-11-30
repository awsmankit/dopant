// Read-out formatting for the "Power for projects" figures.
export const fmt = {
  mAh: (v) => `${Math.round(v).toLocaleString('en-GB')} mAh`,
  wh: (v) => `${v.toFixed(1)} Wh`,
  v: (v, d = 2) => `${v.toFixed(d)} V`,
  pct: (v) => `${Math.round(v * 100)} %`,
  hours: (h) => (h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(h / 24 < 10 ? 1 : 0)} days`),
  mA: (v) => (v >= 1 ? `${Number(v.toPrecision(3))} mA` : `${Number((v * 1000).toPrecision(3))} µA`),
  secs: (s) => (s < 60 ? `${Number(s.toPrecision(3))} s` : s < 3600 ? `${Number((s / 60).toPrecision(3))} min` : `${Number((s / 3600).toPrecision(3))} h`),
};

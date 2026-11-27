// LM1117-3.3 linear regulator heat (power supplies chapter), with the datasheet's own power formula
//   P = (Vin - Vout) × IL + Vin × IG
// and junction temperature Tj = Tambient + P × θJA. Numbers are the chapter's datasheet table.
export const LM1117 = {
  vout: 3.3,
  dropoutMax: 1.3, // V at 800 mA, over temperature
  ig: 0.005, // A, typical quiescent (ground) current
  vinMax: 15, // V, the quiescent-current spec's limit, as far as the figure goes
  iMax: 0.8, // A
  tjMax: 125, // °C
  ambient: 25, // °C
  packages: {
    sot223: { label: 'SOT-223', thetaJA: 61.6 },
    to220: { label: 'TO-220', thetaJA: 23.8 },
  },
};

export function regulatorHeat({ vin, iload, pkg = 'sot223' }, r = LM1117) {
  const vDrop = vin - r.vout;
  const pPass = vDrop * iload;
  const pGround = vin * r.ig;
  const pTotal = pPass + pGround;
  const pLoad = r.vout * iload;
  const pIn = vin * (iload + r.ig);
  const rise = pTotal * r.packages[pkg].thetaJA;
  const tj = r.ambient + rise;
  return {
    vDrop,
    pPass,
    pGround,
    pTotal,
    pLoad,
    pIn,
    efficiency: pLoad / pIn,
    rise,
    tj,
    overTemp: tj > r.tjMax,
    inDropout: vin < r.vout + r.dropoutMax,
  };
}

import { useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { Readout, Segmented } from '../kit/controls.jsx';
import { ui, materials as mat } from '../kit/theme.js';
import { packageYield, poissonYield } from './packagingModel.js';
import { useNarrow } from './useNarrow.js';

// Known good die. Click package sites to put 1 to 8 chiplets in a package, and click the wafer to switch
// wafer-sort testing on or off. A hundred finished packages show how many are scrap.

const DIE_AREA = 213.7; // the chapter's chiplet: a quarter of 814 mm² plus 5 % interface area
const D0 = 0.1; // defects per cm², the chapter's example
const ATTACH = 0.995;
const DIE_YIELD = poissonYield(DIE_AREA, D0);
const SITES = Array.from({ length: 8 }, (_, i) => ({ i, x: 214 + (i % 4) * 56, y: 34 + Math.floor(i / 4) * 52 }));
const pc = (v) => `${(v * 100).toFixed(1)} %`;

function keyAct(fn) {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

export default function KnownGoodDie() {
  const narrow = useNarrow();
  const W = narrow ? 300 : 460;
  const H = narrow ? 512 : 296;
  const [n, setN] = useState(4);
  const [sorted, setSorted] = useState(true);
  const [testConf, setTestConf] = useState(0.99);
  const y = packageYield({ n, sorted, dieYield: DIE_YIELD, testConf, attach: ATTACH });
  const scrap = Math.round(100 * (1 - y));
  const enter = sorted ? testConf : DIE_YIELD;

  return (
    <FigureFrame
      title="Test every die before it goes in"
      kind="interactive"
      hint="Click the package sites to add or remove chiplets, and click the wafer to switch wafer-sort testing off. Watch the hundred packages below."
      caption="A package works only if every die in it works and every attach step succeeds, so the chances multiply. Without testing at wafer sort, four chiplets that each yield 81 % make a package that works 42 % of the time. Testing every die first (known good die) throws the bad ones away cheaply, before they can take good dies down with them."
      illustrative={`each chiplet is the chapter's ${DIE_AREA} mm² die at ${D0} defects per cm² (Poisson yield ${DIE_YIELD.toFixed(3)}). Test confidence is the chance a die that passed test is really good; each die needs one attach step that works ${ATTACH * 100} % of the time. The grid shows the expected count, not a random draw.`}
      description={`${n} chiplet${n === 1 ? '' : 's'} per package, wafer-sort testing ${sorted ? `on (test confidence ${pc(testConf)})` : 'off'}. Each die going in is good with probability ${enter.toFixed(3)}, each attach ${ATTACH}. Package yield = (${enter.toFixed(3)} × ${ATTACH})^${n} = ${y.toFixed(3)}, so about ${scrap} of every 100 packages are scrap.`}
      controls={
        <>
          <Segmented label="Test confidence per die" value={testConf} options={[{ value: 0.99, label: '99 %' }, { value: 0.999, label: '99.9 %' }]} onChange={setTestConf} />
          <Readout label="Chiplets per package" value={String(n)} />
          <Readout label="Package yield" value={pc(y)} tone={y > 0.9 ? 'good' : y < 0.6 ? 'bad' : undefined} />
          <Readout label="Scrap per 100" value={String(scrap)} />
        </>
      }
    >
      <svg className="fk-svg" style={{ maxWidth: 640, margin: '0 auto' }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Wafer sort, a package with chiplet sites, and a hundred finished packages">
        {/* wafer with probe: click to toggle sorting */}
        <g transform={narrow ? 'translate(57 0)' : undefined}>
        <g role="button" tabIndex={0} aria-pressed={sorted} aria-label={`Wafer-sort testing is ${sorted ? 'on' : 'off'}. Press Enter to switch it.`} onClick={() => setSorted((s) => !s)} onKeyDown={keyAct(() => setSorted((s) => !s))} style={{ cursor: 'pointer' }}>
          <rect x={8} y={8} width={170} height={124} rx="8" fill={sorted ? '#e7f1ea' : '#fbe7e2'} stroke={sorted ? ui.ok : ui.bad} strokeWidth="1.5" strokeDasharray="5 3" />
          <circle cx={62} cy={78} r={40} fill="#8aa0c0" stroke="#55657d" />
          {[-2, -1, 0, 1].flatMap((r) => [-2, -1, 0, 1].map((c) => ({ r, c }))).map(({ r, c }) => {
            const bad = (r * 7 + c * 3 + 20) % 5 === 0;
            return <rect key={`${r}${c}`} x={62 + c * 16 + 1} y={78 + r * 16 + 1} width={14} height={14} fill={sorted && bad ? ui.bad : '#6c7b92'} opacity={sorted && bad ? 0.85 : 1} />;
          })}
          {sorted && (
            <g>
              <line x1={118} y1={30} x2={80} y2={70} stroke={ui.ink} strokeWidth="2" />
              <rect x={104} y={18} width={54} height={16} rx="3" fill={ui.ink} />
              <text x={131} y={30} textAnchor="middle" fontSize="10" fill="#fff">probe</text>
            </g>
          )}
          <text x={93} y={148} textAnchor="middle" fontSize="12.5" fontWeight="700" fill={sorted ? ui.ok : ui.bad}>
            wafer sort: {sorted ? 'on' : 'off'}
          </text>
        </g>
        <text x={93} y={164} textAnchor="middle" fontSize="11" fill={ui.ink2}>{sorted ? 'bad dies (red) discarded' : 'every die goes in untested'}</text>
        </g>

        {/* arrow to the package */}
         <path d={narrow ? 'M150 170 L150 188' : 'M184 76 L204 76'} stroke={ui.ink2} strokeWidth="2" markerEnd="url(#kgd-arrow)" />
        <defs>
          <marker id="kgd-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={ui.ink2} />
          </marker>
        </defs>

        {/* the package with eight sites */}
        <g transform={narrow ? 'translate(-176 170)' : undefined}>
        <rect x={206} y={22} width={240} height={120} rx="6" fill="#8a6a45" />
        <text x={326} y={160} textAnchor="middle" fontSize="12" fill={ui.ink2}>one package: click a site</text>
        {SITES.map((s) => {
          const filled = s.i < n;
          const act = () => setN(s.i + 1 === n && n > 1 ? n - 1 : s.i + 1);
          return (
            <g key={s.i} role="button" tabIndex={0} aria-label={`Site ${s.i + 1}: ${filled ? 'chiplet placed' : 'empty'}. Press Enter to fill the package up to here.`} onClick={act} onKeyDown={keyAct(act)} style={{ cursor: 'pointer' }}>
              <rect x={s.x} y={s.y} width={48} height={44} rx="3" fill={filled ? mat.silicon.color : 'transparent'} stroke={filled ? '#3b4658' : '#f3e6cf'} strokeWidth="1.5" strokeDasharray={filled ? undefined : '4 3'} />
              {!filled && <text x={s.x + 24} y={s.y + 27} textAnchor="middle" fontSize="16" fill="#f3e6cf">+</text>}
            </g>
          );
        })}
        </g>

        {/* a hundred finished packages */}
        <g transform={narrow ? 'translate(0 162)' : undefined}>
        <text x={8} y={190} fontSize="12.5" fontWeight="700" fill={ui.ink}>100 finished packages</text>
        {Array.from({ length: 100 }, (_, k) => {
          const bad = k >= 100 - scrap;
          return <rect key={k} x={8 + (k % 20) * 14} y={198 + Math.floor(k / 20) * 14} width={11} height={11} rx="2" fill={bad ? ui.bad : ui.ok} opacity={bad ? 0.9 : 0.75} />;
        })}
        <text x={narrow ? 8 : 300} y={narrow ? 290 : 214} fontSize="13" fontWeight="700" fill={ui.ok}>{100 - scrap} work</text>
        <text x={narrow ? 110 : 300} y={narrow ? 290 : 234} fontSize="13" fontWeight="700" fill={ui.bad}>{scrap} scrap</text>
        <text x={narrow ? 8 : 300} y={narrow ? 310 : 256} fontSize="11.5" fill={ui.ink2}>yield = ({enter.toFixed(3)} × {ATTACH})</text>
        <text x={narrow ? 8 : 300} y={narrow ? 326 : 272} fontSize="11.5" fill={ui.ink2}>to the power {n} = {y.toFixed(3)}</text>
        <text x={8} y={narrow ? 344 : 290} fontSize="11" fill={ui.ink2}>a scrapped package wastes the good dies inside it</text>
        </g>
      </svg>
    </FigureFrame>
  );
}

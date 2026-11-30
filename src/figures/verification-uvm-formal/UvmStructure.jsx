import { useRef, useState } from 'react';
import FigureFrame from '../kit/FigureFrame.jsx';
import { ui } from '../kit/theme.js';
import { useWidth, activate } from './layout.js';
import { ArrowDef, Box, Pill } from './parts.jsx';

// Aha: UVM is the same testbench as before (driver, monitor, model, scoreboard, coverage), packed into
// standard, reusable boxes. An agent wraps one interface; switch it to passive and it only watches.
// Definitions paraphrase the Accellera UVM 1.2 User's Guide, section 1.1.

const PARTS = {
  tb: { name: 'Testbench (top module)', what: 'Instantiates the DUT and the UVM test and connects them. The test is chosen when the simulation starts, so the testbench is compiled once and run with many tests.' },
  test: { name: 'Test', what: 'The top UVM component. It builds the environment, configures it (through factory overrides or the configuration database) and starts sequences. Usually one base test holds the common set-up, and each test extends it with different settings or sequences.' },
  seqs: { name: 'Sequences', what: 'Objects that generate stimulus: a stream of sequence items (transactions), directed or constrained-random. They are not part of the component tree. Each runs on a sequencer, and one sequence can start others.' },
  env: { name: 'Environment', what: 'Groups related components: agents, scoreboards, or other environments. A chip-level environment holds one environment per block.' },
  agentIn: { name: 'Agent', what: 'Groups the components for one DUT interface: a sequencer, a driver and a monitor. Active, it generates stimulus; passive, it only monitors an interface that something else drives. Click active / passive to switch.' },
  agentOut: { name: 'Agent', what: 'A second agent, for the output interface. Here it is passive: only its monitor runs. The same agent class can be active in a block test and passive in a chip test, where another block drives the interface.' },
  sequencer: { name: 'Sequencer', what: 'An arbiter: it controls the flow of sequence items from one or more sequences to its driver. The plain testbench had no such part; its stimulus fed the driver directly.' },
  driver: { name: 'Driver', what: 'Receives sequence items from the sequencer and drives them onto the DUT\'s pins: transaction in, pin activity out. Same job as the driver in the plain testbench.' },
  monitor: { name: 'Monitor', what: 'Samples the DUT\'s pins and turns what it sees into transactions, which it broadcasts through an analysis port to the scoreboard and coverage. It never drives a pin.' },
  score: { name: 'Scoreboard', what: 'Checks the DUT. It receives input and output transactions from the monitors, runs the inputs through a reference model (also called the predictor) and compares expected with actual output.' },
  cov: { name: 'Coverage collector', what: 'Listens to the monitors and counts which situations occurred, bin by bin. Agents may also carry their own coverage collectors and protocol checkers.' },
  dut: { name: 'DUT', what: 'The design under test: a Verilog module, not a class. The testbench connects it to the drivers and monitors through an interface (a bundle of its pins).' },
};

const WIDE = {
  W: 760, H: 430,
  tb: [8, 8, 744, 414], test: [20, 40, 548, 374], env: [32, 88, 524, 316], seqs: [300, 46, 170, 30],
  agentIn: [246, 116, 300, 132], agentOut: [246, 258, 300, 136],
  sequencer: [258, 148, 132, 40], driver: [402, 148, 132, 40], monIn: [402, 198, 132, 40],
  seqOut: [258, 290, 132, 40], drvOut: [402, 290, 132, 40], monOut: [402, 342, 132, 40],
  pillIn: [430, 116, 110], pillOut: [430, 258, 110],
  score: [44, 124, 186, 120], cov: [44, 266, 186, 120],
  dut: [600, 150, 140, 240], bus: 580,
  seqArrow: 'M372,76 L372,146',
};

const NARROW = {
  W: 360, H: 578,
  tb: [4, 4, 352, 570], test: [10, 34, 322, 452], env: [18, 80, 306, 398], seqs: [150, 40, 150, 28],
  agentIn: [26, 108, 290, 132], agentOut: [26, 250, 290, 134],
  sequencer: [34, 138, 132, 40], driver: [176, 138, 132, 40], monIn: [176, 190, 132, 40],
  seqOut: [34, 280, 132, 40], drvOut: [176, 280, 132, 40], monOut: [176, 334, 132, 40],
  pillIn: [196, 106, 112], pillOut: [196, 248, 112],
  score: [26, 394, 142, 74], cov: [174, 394, 142, 74],
  dut: [140, 500, 210, 52], bus: 336,
  seqArrow: 'M225,68 L225,136',
};

export default function UvmStructure() {
  const svgRef = useRef(null);
  const narrow = useWidth(svgRef) < 600;
  const [sel, setSel] = useState('agentIn');
  const [inActive, setInActive] = useState(true);
  const [outActive, setOutActive] = useState(false);
  const L = narrow ? NARROW : WIDE;
  const fs = narrow ? 11.5 : 12.5;
  const cy = (r) => r[1] + r[3] / 2;
  const right = (r) => r[0] + r[2];

  // A container: an outline with a clickable title.
  const container = (id, r, title) => (
    <g key={id}>
      <rect x={r[0]} y={r[1]} width={r[2]} height={r[3]} rx="10" fill={id === 'tb' ? '#fbf3e3' : id === 'test' ? '#fdf7ec' : '#fffaf0'} stroke={sel === id ? ui.accent : ui.ink2} strokeWidth={sel === id ? 3 : 1.3} />
      <text
        x={r[0] + 10} y={r[1] + 19} fontSize={fs} fontWeight="800" fill={ui.link} textDecoration="underline"
        role="button" tabIndex={0} aria-pressed={sel === id} aria-label={`${title}: show what it does`}
        onClick={() => setSel(id)} onKeyDown={activate(() => setSel(id))} style={{ cursor: 'pointer' }}
      >
        {title}
      </text>
    </g>
  );

  const comp = (id, r, title, partKey, dim) => (
    <Box key={id} r={r} title={title} selected={sel === partKey && !dim} onSelect={() => setSel(partKey)} fs={fs} dim={dim} label={`${title}${dim ? ' (switched off: passive agent)' : ''}`} />
  );

  const wire = (d, key, dashed, color = ui.ink2) => (
    <path key={key} d={d} fill="none" stroke={color} strokeWidth="1.6" strokeDasharray={dashed ? '4 3' : undefined} markerEnd="url(#vuf-uvm-arrow)" />
  );

  const bus = L.bus;
  const part = PARTS[sel];

  return (
    <FigureFrame
      title="UVM: the same testbench in standard boxes"
      kind="interactive"
      hint="Click any box or underlined name to read what it does. Click active / passive on an agent to switch its driver off."
      caption="A UVM test builds an environment of agents (one per interface), a scoreboard and coverage. Each agent holds a sequencer, a driver and a monitor. A passive agent keeps only its monitor, so it can watch an interface that another block drives."
      description={`UVM structure after the Accellera UVM 1.2 User's Guide: a top-level testbench module holds the DUT and the test; the test holds sequences and an environment; the environment holds an input agent (${inActive ? 'active' : 'passive'}), an output agent (${outActive ? 'active' : 'passive'}), a scoreboard with a reference model, and a coverage collector. Selected: ${part.name}. ${part.what}`}
    >
      <svg ref={svgRef} className="fk-svg" viewBox={`0 0 ${L.W} ${L.H}`} role="group" aria-label="UVM testbench structure">
        <ArrowDef id="vuf-uvm-arrow" />
        {container('tb', L.tb, narrow ? 'Testbench (top module)' : 'Testbench: the top module')}
        {container('test', L.test, "Test")}
        {container('env', L.env, "Environment")}
        {container('agentIn', L.agentIn, "Input agent")}
        {container('agentOut', L.agentOut, "Output agent")}

        {/* interface bus to the DUT */}
        <line x1={bus} x2={bus} y1={cy(L.driver)} y2={narrow ? L.dut[1] : cy(L.monOut)} stroke={ui.blue} strokeWidth="3" opacity="0.5" />
        <text x={bus + (narrow ? -4 : 4)} y={narrow ? L.dut[1] - 6 : L.dut[1] - 8} fontSize={fs - 2} fill={ui.blue} fontWeight="700" textAnchor={narrow ? 'end' : 'start'}>interface (pins)</text>
        {narrow
          ? wire(`M${bus},${L.dut[1] - 2} L${bus},${L.dut[1] + 2}`, 'busdut')
          : wire(`M${bus},${cy(L.dut)} L${L.dut[0] - 2},${cy(L.dut)}`, 'busdut')}
        {inActive && wire(`M${right(L.driver)},${cy(L.driver)} L${bus - 2},${cy(L.driver)}`, 'd1')}
        {wire(`M${bus},${cy(L.monIn)} L${right(L.monIn) + 2},${cy(L.monIn)}`, 'm1')}
        {outActive && wire(`M${right(L.drvOut)},${cy(L.drvOut)} L${bus - 2},${cy(L.drvOut)}`, 'd2')}
        {wire(`M${bus},${cy(L.monOut)} L${right(L.monOut) + 2},${cy(L.monOut)}`, 'm2')}
        {/* sequencer to driver */}
        {inActive && wire(`M${right(L.sequencer)},${cy(L.sequencer)} L${L.driver[0] - 2},${cy(L.driver)}`, 's1')}
        {outActive && wire(`M${right(L.seqOut)},${cy(L.seqOut)} L${L.drvOut[0] - 2},${cy(L.drvOut)}`, 's2')}
        {inActive && wire(L.seqArrow, 'seqs', true)}

        {/* analysis ports: monitors to scoreboard and coverage (wide layout only) */}
        {!narrow && (
          <g>
            {wire(`M${L.monIn[0]},${cy(L.monIn) + 8} L${right(L.score) + 2},${cy(L.monIn) + 8}`, 'a1', true, ui.blue)}
            {wire(`M${L.monOut[0]},${cy(L.monOut)} L${right(L.cov) + 2},${cy(L.monOut)}`, 'a2', true, ui.blue)}
            {wire(`M238,${cy(L.monOut)} L238,${L.score[1] + L.score[3] - 14} L${right(L.score) + 2},${L.score[1] + L.score[3] - 14}`, 'a3', true, ui.blue)}
            {wire(`M240,${cy(L.monIn) + 8} L240,${L.cov[1] + 16} L${right(L.cov) + 2},${L.cov[1] + 16}`, 'a4', true, ui.blue)}
            <text x={L.score[0]} y={L.score[1] - 6} fontSize={fs - 2} fill={ui.blue} fontWeight="700">dashed blue: analysis ports</text>
          </g>
        )}

        <Box r={L.seqs} title="Sequences" selected={sel === 'seqs'} onSelect={() => setSel('seqs')} fs={fs} dashed dim={!inActive} />
        {comp('sequencer', L.sequencer, 'Sequencer', 'sequencer', !inActive)}
        {comp('driver', L.driver, 'Driver', 'driver', !inActive)}
        {comp('monIn', L.monIn, 'Monitor', 'monitor', false)}
        {comp('seqOut', L.seqOut, 'Sequencer', 'sequencer', !outActive)}
        {comp('drvOut', L.drvOut, 'Driver', 'driver', !outActive)}
        {comp('monOut', L.monOut, 'Monitor', 'monitor', false)}
        <Pill x={L.pillIn[0]} y={L.pillIn[1] + 6} w={L.pillIn[2]} fs={fs - 1.5} on={false} onToggle={() => setInActive((v) => !v)} text={inActive ? 'mode: active' : 'mode: passive'} label={`Input agent is ${inActive ? 'active' : 'passive'}; switch`} />
        <Pill x={L.pillOut[0]} y={L.pillOut[1] + 6} w={L.pillOut[2]} fs={fs - 1.5} on={false} onToggle={() => setOutActive((v) => !v)} text={outActive ? 'mode: active' : 'mode: passive'} label={`Output agent is ${outActive ? 'active' : 'passive'}; switch`} />
        <Box r={L.score} title="Scoreboard" sub={narrow ? 'model + compare' : 'reference model + compare'} selected={sel === 'score'} onSelect={() => setSel('score')} fs={fs} />
        <Box r={L.cov} title="Coverage" sub={narrow ? 'from monitors' : 'counts what happened'} selected={sel === 'cov'} onSelect={() => setSel('cov')} fs={fs} />
        <Box r={L.dut} title="DUT" sub="the design" selected={sel === 'dut'} onSelect={() => setSel('dut')} fs={fs + 1} strong fill="#fff3df" />
      </svg>
      <div className="fk-panel" aria-live="polite">
        <p className="fk-panel__title">{part.name}</p>
        <p>{part.what}</p>
      </div>
    </FigureFrame>
  );
}

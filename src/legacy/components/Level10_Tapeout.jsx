import React, { useState } from 'react';
import { CheckCircle, ArrowRight, Layers, FileCode, CheckSquare, Factory, PackageCheck } from 'lucide-react';

export default function Level10_Tapeout({ isCompleted, onToggleComplete }) {
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      num: 1,
      title: 'RTL Architecture (Verilog/SystemVerilog)',
      icon: '📐',
      summary: 'You write code describing registers, state machines, and arithmetic datapaths.',
      detail:
        'Instead of software instructions, you describe physical behavior: "On every clock cycle, add Register A and Register B, and save to Register C." Everything runs in true simultaneous hardware parallelism.',
      deliverable: 'Synthesizable .v / .sv source files + Testbenches',
      industryTools: 'VS Code, Verilator, Synopsys VCS, Cadence Xcelium',
      codeExample: `// 1-Clock Cycle Fixed-Point Multiplier
module fp_mult (
  input wire clk,
  input wire [15:0] a,
  input wire [15:0] b,
  output reg [31:0] product
);
  always @(posedge clk) begin
    product <= a * b;
  end
endmodule`,
    },
    {
      num: 2,
      title: 'Logic Synthesis (Gates Mapping)',
      icon: '🧪',
      summary: 'Compiler converts human Verilog code into physical AND/OR/NAND transistor gates.',
      detail:
        'The synthesis tool reads a Standard Cell Library provided by the foundry (TSMC, GlobalFoundries) containing pre-characterized NAND gates, inverters, and flip-flops. It optimizes for your target clock frequency (e.g., 3.2 GHz) while minimizing power consumption.',
      deliverable: 'Gate-level Netlist (.v) + Timing Constraints (.sdc)',
      industryTools: 'Synopsys Design Compiler, Cadence Genus, Yosys (Open Source)',
      codeExample: `// Synthesized Gate-Level Netlist (automatically generated)
TSMC_NAND2_X1 U1 (.A(a[0]), .B(b[0]), .Y(n1));
TSMC_INV_X2   U2 (.A(n1), .Y(product[0]));
TSMC_DFF_X1   U3 (.CLK(clk), .D(product[0]), .Q(reg_out));`,
    },
    {
      num: 3,
      title: 'Floorplanning & Place & Route (P&R)',
      icon: '📏',
      summary: 'Physical layout engine positions millions of cells and draws copper wires.',
      detail:
        'The engine decides the physical (X, Y) coordinate of every logic gate on the silicon rectangle. Then, a routing router traces nanometer-wide copper wires across metal layers M1 through M15 to connect them without short circuits.',
      deliverable: 'DEF (Design Exchange Format) + Parasitic RC Extraction (.spef)',
      industryTools: 'Cadence Innovus, Synopsys IC Compiler II, OpenROAD',
      codeExample: `# Place & Route TCL Command Script
initialize_floorplan -core_utilization 0.70 -aspect_ratio 1.0
create_power_straps -nets {VDD VSS} -layer M4 -width 1.2
place_opt -effort high
route_global_and_detail -max_routing_layer M6`,
    },
    {
      num: 4,
      title: 'Signoff Verification (Timing & DRC/LVS)',
      icon: '✅',
      summary: 'Zero tolerance for bugs. Verify every picosecond of delay and every atom of spacing.',
      detail:
        'Static Timing Analysis (STA) verifies setup and hold times across all corners (hot junction, slow voltage, fast process). Design Rule Checking (DRC) ensures wire spacing respects fab photolithography limits. Layout-Versus-Schematic (LVS) ensures the layout matches the logic.',
      deliverable: 'Clean Timing Slack Reports + DRC/LVS Clean Badges',
      industryTools: 'Synopsys PrimeTime, Siemens Calibre, KLayout',
      codeExample: `# Static Timing Report (PrimeTime)
Path: reg_a/CLK -> reg_b/D
Required Time: 312.5 ps (for 3.2 GHz clock)
Arrival Time:  294.1 ps
--------------------------------------
Slack (MET):    +18.4 ps (Timing Closed!)`,
    },
    {
      num: 5,
      title: 'Tape-out (Ship GDSII / OASIS)',
      icon: '📦',
      summary: 'Export the final geometric blueprint file and transfer it to the foundry.',
      detail:
        'Historically called "tape-out" because engineers shipped magnetic reel-to-reel tapes to the foundry. Today, secure multi-gigabyte GDSII/OASIS files are transmitted to TSMC, Samsung, or Intel Foundry.',
      deliverable: 'Final GDSII / OASIS binary stream file',
      industryTools: 'OASIS Exporter, PPA Audit Reports',
      codeExample: `# GDSII Mask Layer Output
GDS_LAYER 32 (Poly Silicon Gate)
GDS_LAYER 45 (Contact Vias)
GDS_LAYER 64 (Metal 1 Interconnect)
GDS_LAYER 128 (Pad Openings)`,
    },
    {
      num: 6,
      title: 'Foundry Fabrication & Packaging',
      icon: '🏭',
      summary: 'The fab prints circuits on silicon wafers using Extreme Ultraviolet (EUV) light.',
      detail:
        'Inside an ISO Class 1 cleanroom, $300M ASML EUV lithography machines project 13.5nm light through optical photomasks to expose silicon wafers. After hundreds of chemical etching, ion doping, and copper plating steps, the wafer is diced into individual dies and packaged with solder balls.',
      deliverable: 'Packaged microchips in anti-static trays ready for laptops/servers',
      industryTools: 'ASML EUV Steppers, Applied Materials Etchers, KLA Metrology',
      codeExample: `// Foundry Physical Output:
// Wafer Diameter: 300mm (12 inches)
// Dies per Wafer: ~450 good dies (88% yield)
// Final Test: Automated Test Equipment (ATE) validation`,
    },
  ];

  return (
    <section id="level-10" className="py-14 border-b border-[var(--border)] bg-[var(--bg-1)]/30">
      <div className="max-w-5xl mx-auto px-4 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-purple-600 text-white flex items-center justify-center font-black text-lg shrink-0">
              10
            </div>
            <div>
              <div className="mono text-xs font-bold text-rose-400 uppercase tracking-wider">
                Level 10 · The Finish Line
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--fg)] mt-0.5">
                Silicon Tape-out: From Verilog Code to Physical Chip
              </h2>
              <p className="text-sm text-[var(--fg-2)] mt-1 max-w-2xl">
                How does software code become physical hardware? 
                Follow the complete 6-stage industry tape-out flow that takes an AI chip architecture from Verilog RTL to TSMC silicon.
              </p>
            </div>
          </div>

          <button
            onClick={() => onToggleComplete(10)}
            className={`px-4 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-2 transition-all self-start sm:self-auto ${
              isCompleted
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                : 'bg-[var(--bg-2)] hover:bg-[var(--bg-3)] text-[var(--fg-2)] border border-[var(--border)]'
            }`}
          >
            <CheckCircle className={`w-4 h-4 ${isCompleted ? 'text-emerald-400' : 'text-[var(--fg-3)]'}`} />
            <span>{isCompleted ? 'Completed' : 'Mark Level Done'}</span>
          </button>
        </div>

        {/* 6-Step Interactive Stage Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          {steps.map((s, idx) => (
            <button
              key={s.num}
              onClick={() => setActiveStep(idx)}
              className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center justify-between gap-1.5 ${
                activeStep === idx
                  ? 'bg-cyan-500 text-black border-cyan-400 shadow-md scale-[1.02]'
                  : 'bg-[var(--bg-1)] border-[var(--border)] text-[var(--fg)] hover:bg-[var(--bg-2)]'
              }`}
            >
              <span className="text-xl">{s.icon}</span>
              <div>
                <div className="font-mono text-[10px] font-bold opacity-75">Step {s.num}</div>
                <div className="text-xs font-bold leading-tight line-clamp-1">{s.title.split(' ')[0]}</div>
              </div>
            </button>
          ))}
        </div>

        {/* Active Step Deep-Dive */}
        <div className="p-6 rounded-2xl bg-[var(--bg-1)] border border-[var(--border)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div className="flex items-center gap-3">
              <span className="text-3xl p-2 rounded-xl bg-[var(--bg-2)] border border-[var(--border)]">
                {steps[activeStep].icon}
              </span>
              <div>
                <div className="font-mono text-xs font-bold text-cyan-400">Step {steps[activeStep].num} of 6</div>
                <h3 className="font-extrabold text-lg sm:text-xl text-[var(--fg)]">
                  {steps[activeStep].title}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono px-3 py-1 rounded-full bg-[var(--bg-2)] border border-[var(--border)] text-[var(--fg-2)]">
                Deliverable: <strong className="text-[var(--fg)]">{steps[activeStep].deliverable.split(' ')[0]}</strong>
              </span>
            </div>
          </div>

          <p className="text-sm text-[var(--fg-2)] leading-relaxed">{steps[activeStep].detail}</p>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Industry Tooling */}
            <div className="lg:col-span-5 p-4 rounded-xl bg-[var(--bg-2)] border border-[var(--border)] space-y-2">
              <div className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-wider">
                🛠️ Standard Industry EDA Tools
              </div>
              <p className="text-xs font-mono text-[var(--fg-2)]">{steps[activeStep].industryTools}</p>
              <div className="text-[11px] text-[var(--fg-3)] pt-2">
                <strong>What gets created:</strong> {steps[activeStep].deliverable}
              </div>
            </div>

            {/* Code / Artifact Preview */}
            <div className="lg:col-span-7 p-4 rounded-xl bg-[var(--stage)] border border-[var(--border-2)] space-y-2">
              <div className="text-xs font-mono text-[var(--fg-3)]">File Artifact Snippet:</div>
              <pre className="text-xs font-mono text-cyan-300 overflow-x-auto p-2 bg-[var(--bg-0)] rounded-lg">
                <code>{steps[activeStep].codeExample}</code>
              </pre>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}

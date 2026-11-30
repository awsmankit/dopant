// Compiles every Verilog / SystemVerilog code block in the chapters with real tools.
//
//   npm run check:verilog            (needs iverilog, verilator and yosys on the PATH)
//
// For each ```verilog or ```systemverilog block in src/content/*.md:
//   - a block with no `module` is a fragment (a line or two shown for teaching) and is only listed;
//   - every block with modules is compiled with Icarus Verilog (-g2012) and linted with Verilator;
//   - design modules (no `initial`, `$display`, `#` delays) are also read and checked by Yosys,
//     which proves they can become hardware.
// A module that uses another module from the same chapter is compiled together with it.
// Gate-level netlists that use SkyWater (sky130_fd_sc_*) library cells are excerpts: listed, not compiled.
// If Icarus and Verilator accept a block but Yosys's built-in reader cannot parse it (it lacks some
// SystemVerilog, such as array ports), that is reported as a warning, not a failure.
// Exits 1 if any block fails, so it can gate CI.

import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const CONTENT = new URL('../src/content/', import.meta.url).pathname;
const has = (cmd) => spawnSync('which', [cmd]).status === 0;
const tools = ['iverilog', 'verilator', 'yosys'].filter(has);
if (tools.length < 3) {
  console.log(`check:verilog skipped: missing ${['iverilog', 'verilator', 'yosys'].filter((t) => !tools.includes(t)).join(', ')}`);
  process.exit(process.env.CI ? 1 : 0);
}

const dir = mkdtempSync(join(tmpdir(), 'dopant-verilog-'));
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', cwd: dir });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};
const isTestbench = (code) => /\binitial\b|\$display|\$finish|\$dumpfile|#\s*\d/.test(code);
// Each `module ... endmodule` in a block, so design modules can be separated from testbenches.
const splitModules = (code) => [...code.matchAll(/^\s*module\s+\w+[\s\S]*?^\s*endmodule\b/gm)].map((m) => m[0]);
// A testbench module has no ports or uses simulation-only code; `initial` alone is fine in design code
// (FPGA tools use it to set starting values, as the course's register file does).
const isTestbenchModule = (m) => /\$display|\$finish|\$dumpfile|#\s*\d/.test(m) || /^\s*module\s+\w+\s*(\(\s*\))?\s*;/m.test(m);
const designOnly = (code) => splitModules(code).filter((m) => !isTestbenchModule(m)).join('\n');
const moduleNames = (code) => [...code.matchAll(/^\s*module\s+(\w+)/gm)].map((m) => m[1]);

// Every module the course defines, by name, so a testbench in one chapter can use a design from another.
const LIBRARY = new Map();
for (const file of readdirSync(CONTENT).filter((f) => f.endsWith('.md'))) {
  for (const m of readFileSync(join(CONTENT, file), 'utf8').matchAll(/^```(?:verilog|systemverilog)\s*\n([\s\S]*?)^```/gm)) {
    for (const name of moduleNames(m[1])) if (!LIBRARY.has(name) && !/sky130_fd_sc_/.test(m[1])) LIBRARY.set(name, m[1]);
  }
}

let failures = 0;
let checked = 0;
let fragments = 0;

for (const file of readdirSync(CONTENT).filter((f) => f.endsWith('.md')).sort()) {
  const text = readFileSync(join(CONTENT, file), 'utf8');
  const blocks = [...text.matchAll(/^```(verilog|systemverilog)\s*\n([\s\S]*?)^```/gm)].map((m, i) => ({
    lang: m[1],
    code: m[2],
    n: i + 1,
    line: text.slice(0, m.index).split('\n').length,
  }));
  if (!blocks.length) continue;
  const isNetlist = (b) => /\bsky130_fd_sc_\w+/.test(b.code);
  const withModules = blocks.filter((b) => moduleNames(b.code).length && !isNetlist(b));
  for (const b of blocks.filter(isNetlist)) console.log(`note ${file.replace(/\.md$/, '')}#${b.n}  gate-level netlist excerpt (needs the SkyWater cell library), not compiled`);
  fragments += blocks.length - withModules.length;
  const chapterLib = withModules.map((b) => b.code).join('\n');

  for (const b of withModules) {
    checked++;
    const name = `${file.replace(/\.md$/, '')}#${b.n}`;
    const own = join(dir, `${name.replace(/\W/g, '_')}.sv`);
    writeFileSync(own, b.code);
    // Compile the block alone; if it uses a module defined elsewhere in the chapter, add the others.
    let src = own;
    let synthSrc = own; // what Yosys reads: design code only, never a testbench
    let ivl = run('iverilog', ['-g2012', '-o', '/dev/null', own]);
    if (!ivl.ok && /Unknown module type/.test(ivl.out)) {
      // Add the other modules from this chapter, then any module the course defines elsewhere.
      const missing = [...ivl.out.matchAll(/Unknown module type: (\w+)/g)].map((m) => m[1]);
      const fromElsewhere = missing.filter((m) => !withModules.some((o) => moduleNames(o.code).includes(m))).map((m) => LIBRARY.get(m)).filter(Boolean);
      const others = [...withModules.filter((o) => o !== b).map((o) => o.code), ...fromElsewhere].join('\n');
      const lib = join(dir, `${name.replace(/\W/g, '_')}_lib.sv`);
      writeFileSync(lib, `${b.code}\n${others}`);
      src = lib;
      ivl = run('iverilog', ['-g2012', '-o', '/dev/null', lib]);
      const designOthers = [...withModules.filter((o) => o !== b).map((o) => o.code), ...fromElsewhere].map(designOnly).join('\n');
      synthSrc = join(dir, `${name.replace(/\W/g, '_')}_synth.sv`);
      writeFileSync(synthSrc, `${b.code}\n${designOthers}`);
    }
    const tops = moduleNames(b.code);
    const lint = run('verilator', ['--lint-only', '-Wno-DECLFILENAME', '-Wno-MULTITOP', '-Wno-TIMESCALEMOD', '--timing', src]);
    const problems = [];
    const warnings = [];
    if (!ivl.ok) problems.push(`iverilog:\n${ivl.out}`);
    if (!lint.ok) problems.push(`verilator:\n${lint.out}`);
    if (!isTestbench(b.code)) {
      for (const top of tops) {
        const yosys = () => run('yosys', ['-q', '-p', `read_verilog -sv ${synthSrc}; hierarchy -check -top ${top}; proc; check -assert`]);
        let ys = yosys();
        // A ROM loaded with $readmemh needs its file to exist; give it one NOP (addi x0, x0, 0) and retry.
        const hex = ys.out.match(/Can not open file `([\w.-]+)` for \\?\$readmem/);
        if (!ys.ok && hex) {
          writeFileSync(join(dir, hex[1]), '00000013\n');
          ys = yosys();
        }
        if (ys.ok) continue;
        const parseOnly = /syntax error/.test(ys.out) && ivl.ok && lint.ok;
        (parseOnly ? warnings : problems).push(`yosys (${top}):\n${ys.out.split('\n')[0]}`);
      }
    }
    if (warnings.length && !problems.length) {
      console.log(`warn ${name}  ${tops.join(', ')}: Icarus and Verilator accept it; Yosys's built-in reader cannot parse it (use sv2v or the yosys-slang plugin for open-source synthesis)`);
      continue;
    }
    if (problems.length) {
      failures++;
      console.log(`FAIL ${name}  (line ${b.line}, modules: ${tops.join(', ')})\n${problems.join('\n').replace(/^/gm, '    ')}\n`);
    } else {
      console.log(`ok   ${name}  ${tops.join(', ')}${isTestbench(b.code) ? '  (testbench: compiled and linted)' : ''}`);
    }
  }
  void chapterLib;
}

rmSync(dir, { recursive: true, force: true });
console.log(`\n${checked} blocks with modules checked, ${failures} failed; ${fragments} fragments listed only.`);
process.exit(failures ? 1 : 0);

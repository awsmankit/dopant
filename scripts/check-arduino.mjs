// Compiles every Arduino sketch and complete C program in the chapters with real tools.
//
//   npm run check:arduino            (needs arduino-cli with the arduino:avr and esp32:esp32 cores)
//
// For each ```cpp or ```c block in src/content/*.md:
//   - a block with both setup() and loop() is an Arduino sketch. It is compiled for the ESP32
//     (esp32:esp32:esp32) when it uses the ESP32's Wi-Fi, Bluetooth or sleep functions, and for the
//     Arduino Uno (arduino:avr:uno) otherwise;
//   - a block with main() is a C program, compiled with the system C compiler;
//   - anything else is a fragment (a few lines shown for teaching) and is only listed.
// A block whose first line is a comment naming a header, such as `// secrets.h - ...`, is written next
// to every sketch of its chapter under that name, so `#include "secrets.h"` works as it would for a reader.
// Setup once: arduino-cli core install arduino:avr esp32:esp32@4.0.0 (with Espressif's board URL),
// then arduino-cli lib install Servo ArduinoMqttClient.
// Exits 1 if any block fails. Local only: CI does not have the toolchains.

import { readdirSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const CONTENT = new URL('../src/content/', import.meta.url).pathname;
const has = (cmd) => spawnSync('which', [cmd]).status === 0;
if (!has('arduino-cli') || !has('cc')) {
  console.log('check:arduino skipped: arduino-cli or cc is not on the PATH');
  process.exit(process.env.CI ? 1 : 0);
}

const BOARDS = { uno: 'arduino:avr:uno', esp32: 'esp32:esp32:esp32' };
const isEsp32 = (code) => /#include\s*[<"](WiFi|BLE|WebServer|esp_\w+)\.h[>"]|\besp_(deep_sleep|sleep)_\w+\(/.test(code);
const isSketch = (code) => /\bvoid\s+setup\s*\(/.test(code) && /\bvoid\s+loop\s*\(/.test(code);
const isProgram = (code) => /\bint\s+main\s*\(/.test(code);
const headerName = (code) => code.match(/^\s*\/\/\s*([\w-]+\.h)\b/)?.[1];

const dir = mkdtempSync(join(tmpdir(), 'dopant-arduino-'));
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', cwd: dir });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};
const firstErrors = (out) => out.split('\n').filter((l) => /error|undefined reference/i.test(l)).slice(0, 6).join('\n') || out.split('\n').slice(-8).join('\n');

let failures = 0;
let checked = 0;
let fragments = 0;

for (const file of readdirSync(CONTENT).filter((f) => f.endsWith('.md')).sort()) {
  const slug = file.replace(/\.md$/, '');
  const text = readFileSync(join(CONTENT, file), 'utf8');
  const blocks = [...text.matchAll(/^```(cpp|c)\s*\n([\s\S]*?)^```/gm)].map((m, i) => ({
    lang: m[1],
    code: m[2],
    n: i + 1,
    line: text.slice(0, m.index).split('\n').length,
  }));
  if (!blocks.length) continue;
  const headers = blocks.filter((b) => !isSketch(b.code) && !isProgram(b.code) && headerName(b.code));

  for (const b of blocks) {
    const name = `${slug}#${b.n}`;
    const safe = name.replace(/\W/g, '_');
    if (isSketch(b.code)) {
      checked++;
      const board = isEsp32(b.code) ? 'esp32' : 'uno';
      const sketchDir = join(dir, safe);
      mkdirSync(sketchDir, { recursive: true });
      writeFileSync(join(sketchDir, `${safe}.ino`), b.code);
      for (const h of headers) writeFileSync(join(sketchDir, headerName(h.code)), h.code);
      const r = run('arduino-cli', ['compile', '--fqbn', BOARDS[board], '--warnings', 'default', sketchDir]);
      if (r.ok) {
        const size = r.out.match(/Sketch uses (\d+) bytes/)?.[1];
        console.log(`ok   ${name}  ${board}${size ? `, ${Number(size).toLocaleString('en')} bytes` : ''}`);
      } else {
        failures++;
        console.log(`FAIL ${name}  (line ${b.line}, ${board})\n${firstErrors(r.out).replace(/^/gm, '    ')}\n`);
      }
    } else if (isProgram(b.code)) {
      checked++;
      const src = join(dir, `${safe}.${b.lang === 'c' ? 'c' : 'cpp'}`);
      writeFileSync(src, b.code);
      const args = b.lang === 'c' ? ['-std=gnu11', '-Wall', '-c', '-o', '/dev/null', src] : ['-x', 'c++', '-std=gnu++17', '-Wall', '-c', '-o', '/dev/null', src];
      const r = run('cc', args);
      if (r.ok) console.log(`ok   ${name}  C program${r.out ? ' (warnings)' : ''}`);
      else {
        failures++;
        console.log(`FAIL ${name}  (line ${b.line}, C program)\n${firstErrors(r.out).replace(/^/gm, '    ')}\n`);
      }
    } else {
      fragments++;
    }
  }
}

rmSync(dir, { recursive: true, force: true });
console.log(`\n${checked} sketches and programs checked, ${failures} failed; ${fragments} fragments listed only.`);
process.exit(failures ? 1 : 0);
